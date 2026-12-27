/**
 * lastsheet.test.mjs: ../measure/lastsheet.js on its own, and the two pieces of ../measure/holes.js it draws a
 * picture smaller with (and in one test thinEnds, which finds it the ends of earlier parts): what it reckons, when it does nothing and what it says then, the list of addresses first, the
 * picture after it, the spaces last, and that every way it gives up leaves the page exactly as it was. Then its second step,
 * fewerHoles(): a page that ended with holes, settled afresh from smaller spaces, and its last, listBack(). What they do inside a
 * whole settle, on a page that is really laid out, is lastsheet-settle.test.mjs, lastsheet-lots.test.mjs and spaces-holes.test.mjs.
 *
 * HOW IT WORKS
 *   stage({ ends, ... }) is a small page whose layouts are made up: `ends({ factor, tall, tight })` says how the
 *   page ends when it is laid out with its spaces at `factor`, its picture `tall` px high and its closing lines
 *   `tight` or not. A first settle has changed the page in every way a ledger knows (firstSettle), with the
 *   logbook on. stage.run() calls lastSheet() with stand-ins for the settle's steps, which write in stage.said
 *   when they were asked and how the page stood; stage.page() is the page as one text. told.mjs watches that no
 *   change goes past the ledger. waysOut() is every way there is out of lastSheet(), for what must hold on each
 *   of them. `failsFrom` is the first measure that fails, with all after it, as in a settle; `failsOn` one that fails alone, for who asks on after it.
 *   THE CLOSING LINES. Every try, the picture's and the spaces', is made with them tight, and is asked for what is
 *   wanted less what they give so (TIGHT, 14.67 px). A stage's first settle leaves them loose, as a real one does
 *   on every last sheet that holds so little (breaks.js > spareTight), so a layout made up for a picture has to
 *   know of `tight` (pictureFrom). stage({ tight: true }) is a page whose first settle left them tight: they have
 *   nothing to give, and the picture is asked for all that is wanted. The tests of what is WANTED stand on such a
 *   page (wantedOf), so that nothing but the picture answers for it.
 *   THE LIST OF ADDRESSES. stage({ list: { may, columns, high } }) has the edition's own list before the closing lines, made by
 *   the piece that makes it (furniture/references.js > endSection): `may` is the number of columns it says it may stand in,
 *   `columns` how many it stands in already, `high` its px in one column, or a box each as [sheet, px]. Those boxes answer
 *   for nothing but the list's own height: what the last sheet holds is still what `ends` says. `ends` is told how many `columns` the
 *   list stands in now, and a line of `said` ends with 'list in 2' where a try has set it so, that of a settle afresh as well. more() with a list of
 *   runs gives one at each asking: the list's try, then the picture's.
 *   THE SPACES WITH THE LIST IN COLUMNS. moving({ over, gives, list }) makes layouts whose end moves as a page's does: `gives` px at the least factor and evenly
 *   down to it, `list` px where the list stands in more columns than one, and what the closing lines give where they are tight; so what is reckoned from
 *   them can be reckoned by hand. together(at) saves the sheet from the factor `at` down with the list in columns and never without; BESIDE is a list too low to
 *   be tried by itself beside it. standing({ ... }) is a stage whose list an asking before has set in columns already, as settle.js asks again.
 *   AN EARLIER PART'S END. twoParts(held, { ends, ... }) is a page of two parts whose own last sheet `ends` tells, the first of them ending `held` px down a sheet of
 *   its own; inParts() (at the end of the file) one that stands on its last sheet's own break. run() twice on such a stage is what settle.js does where `parts` was told.
 *   SETTLED AFRESH ALL THE SAME. A look that saves nothing is followed by two settles, at 0.92 and 0.85, unless a settle of the page is too dear for that: run({ measures }) says how many measures one took,
 *   nothing where it is not known (both are made then), ONE so many that one is bought, DEAR so many that none is. What must hold of a page whose look saves nothing is asked both ways: TIMES has what run() is given,
 *   what `said` has more (DARK) and what the step says of it; past() puts two good runs before those of the settles that are asked about. A settle writes on the page whose it is (madeBy()), so `ends` can tell
 *   the page as it stands from one settled afresh.
 *   WHERE HOLES ARE LEFT. run({ wait: true }) hands lastSheet() a function to say that something waits (the spaces with the list in columns, and nothing else), which writes so in `said`; run({ late: true }) asks as settle.js does after the tries against holes.
 *   WHICH PAGE IS BETTER. chapters({ stands, look, settled }) is a page of any number of parts, each as [its sheets, how far down the last of them it ends]: as the first settle left it, as it is laid out at a factor, and as each settle afresh
 *   leaves it. What such a page is held to cost can be worked out by hand: its sheets, and twice how short each end is, the square of (300 - px) / 250 between 50 px and 300. FOUR is such a page of eleven sheets and what can come of it, with the
 *   price behind each, TWO what two settles can leave and which of them has to stand, wentTo() what stands, asked to the letter. onEdge() has pages whose prices are a quarter of a sheet apart to the last figure.
 *   WHAT A LOOK VOUCHES FOR. seenAt({ 0.85: 'nine', 0.98: 'none' }) is FOUR's page with the looks named one by one: a look at a factor that is not named there fails the test, so what is looked at is held to the letter; looksAndSettles()
 *   tells the factors looked at and those settled at. weighing(s, HEAVIEST) buys two looks for it, and on long() pages one.
 *   MILDER, NOT TIGHTER. lineWith(held) is what a look shows that saves a sheet for no better page, by an end of a line, with the factor that is reckoned from it told by `held`. fourLooks() are the looks of a page that has four of them, each a better
 *   page, so that all that is held against a page that is kept can be asked of it; heldAgainst() what stands of it and where it was settled. everywhere(page) is one page for a settle at any factor.
 *   NO NEW BARE END. elevenWith(held) and left(px) are such a page and what is left of it, an end of `held` px come to `px`: cheaper by the price whatever that end is, so that the bare end alone decides. chapters({ tried }) says what the list in columns or a picture
 *   drawn smaller leaves by itself. bareOf() and nearOf() count the ends that are bare and those as good as bare; tryOf() is the same of a try against holes.
 *   IN RESERVE. SECTIONS is a page of twelve sheets whose four parts each end 150 px down a sheet, ended(...) what is left of it, an end a part; reserved(stands, page) says whether such a page is taken from the reserve, and what is told of the sheet asked about. SPARED has pages that two settles
 *   can leave of SECTIONS, SPARES what a look can show of it (seenOf() names the looks by factor, as seenAt() does of FOUR's page), each with its price. triedAfter() asks the tries against holes after such an asking, on the same stage.
 *   NOTHING SETTLED TWICE. writtenDown(s) is what an asking wrote down of the pages it settled afresh, run({ known }) the list it writes in; written(factor, sheets, holes) one such row, and ask({ known }) hands rows to fewerHoles().
 *   THE WHOLE ASKING. byTheHeader(page) says what must come of an asking about a page of drawnParts(seed), look by look and settle by settle, worked out apart from the module; its `did` counts what had a say, so that a lot that no longer reaches a sentence is seen. Where the header changes it is
 *   changed first, by the header's words; NOT_KEPT names what the module does otherwise, as the tests kept as `todo` have it: where one of them is put right, its name there is false and the `todo` goes. triesByTheHeader(page) is the same of the tries against holes, on a page of drawnHoles(seed).
 *   HOLES THAT NOTHING CLOSED. holed({ 1: [3, 0.4], 0.92: [3], 0.85: [3] }) is a stage whose page stands on three
 *   sheets with a hole of 0.4 of a sheet, and comes to three sheets without one when it is settled afresh with its
 *   spaces at 0.92 or 0.85. Its ask() calls fewerHoles(); every settle changes the page in a way of its own, so the
 *   test sees whose page stands in the end. waysOfHoles() is every way there is out of fewerHoles().
 *   gave([3], 90, 80) in the place of [3] is such a page where a picture above a block gave for the hole that was there, and whose pictures
 *   stand at 90 and 80 hundredths of their size; drawnTo([3], 90) one whose picture was the hole's own. A page of the first kind is asked with
 *   no hole left, and a settle that may not ask such pictures is 'settle at 0.92, none borrowed' in `said`.
 *   How many factors it tries is reckoned from the page's weight: ask({ measures }) says how many measures the settle
 *   took, weighing(s, elements) how many elements the text is said to have, its sheets are the stage's.
 *   holed({ ..., one: { 0.92: [3], 0.85: [3] } }, { set: 2 }) has a list that an asking has set in two columns, and comes to the pages of `one` with it back in one column; triesOf() tells the tries in words.
 *   THE LIST BACK IN ONE COLUMN. askedBack({ was, now, first, next }) is listBack() for a page that ends as `was` says with its list in columns and as `now` with it in one.
 *   A PAGE WHOSE SPACES HAVE GIVEN. run({ spaces: false }) asks lastSheet() as settle.js asks it of a page that
 *   fewerHoles() kept: spaced(factor, { ... }) is a stage that stands with its spaces at that factor, and waysOfPicture()
 *   is every way there is out of lastSheet() for it. The list or a picture alone may give there, so nothing is settled: run() then
 *   hands no settle over, as settle.js does, and a step that asked for one would throw.
 *   A promise of the comments that the code is found not to keep gets a test marked `todo`, with what happens instead.
 *
 * HOW TO CHANGE IT
 *   A layout with other boxes than the picture, the foot and the closing lines: `boxes` of stage(); on sheets of
 *   another height than 1000 px: its `sheet`; spaces above and below a block: its `styles`; noteOver() is a page with both, a note that goes on over an edge. What is reckoned from THIN and SAVED is worked out at savedFrom(); nothing is
 *   free before THIN's last sheet, so the numbers do not hang on how the room there is weighed. A page whose spaces
 *   give evenly, for what must hold at every factor: evenly(). A new way out of lastSheet() is a line of waysOut(),
 *   one out of fewerHoles() a line of waysOfHoles(), one for a page whose spaces have given a line of waysOfPicture().
 *   A new rule for the page that is kept is a line of TWO (and a page of FOUR, with its price worked out beside it). Where a number of the price is changed (SHORT_FROM, SHORT_FULL, SHORT_WEIGHS, WORTH), FOUR, TWO, SPARED and onEdge() are worked out anew; where RESERVE_ENDS is, the tests of IN RESERVE and the two lots (`little(stands) - 2`, inReserve()).
 *   How low a picture is drawn: what is wanted (held, less the room, plus the space above), less TIGHT where the
 *   closing lines stand loose, and 4 px; its scale is rounded down to three decimals, its height to whole px.
 *   How high a list has to be to be tried in n columns: what is wanted, less TIGHT in the same way, over 1.2 times (1 - 1/n)
 *   (lastsheet.js > LIST_SPARE): 0.6 of it for two columns, 0.8 for three. Where that number is changed on purpose, the px of the
 *   three tests that ask for it and the last column of OPENED are worked out anew so.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { endSection } from '../furniture/references.js';
import { drawSmaller, tailPicture, thinEnds } from '../measure/holes.js';
import { UNIT } from '../measure/landscape.js';
import { AFRESH_FACTORS, FACTOR_LEAST, HOLE_FACTORS, HOLE_TIME, LAST_FILL, LAST_TIME, LEADING, LOOKS_TIME, SPACES, TYPE, afreshFor, factorsFor, fewerHoles, lastSheet, listBack, looksFor, reckon, settleCost, shortness, typeFactor, weighs } from '../measure/lastsheet.js';
import { assertSame, h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { amount, boxOn, drawn, tokensOf, wholePage } from './t3-paper.mjs';
import { toldGuard } from './told.mjs';

/** The made-up sheets: their height, the way from one to the next, and how far down the page the body starts. */
const H = 1000;
const PITCH = 1200;
const TOP = 37;

/** What the closing lines give once they are tight (breaks.js > TIGHT_GIVE_PT: 11pt), px. */
const TIGHT = 44 / 3;

/** Every token that gives, in the order they are written. */
const GIVING = [...SPACES, ...TYPE, ...LEADING];

/** A settle's run that ended firm, with these shares of a sheet left empty by holes. */
const runOf = (...empty) => ({ turned: [], holes: { before: empty.length, closed: [], left: empty.map((share) => ({ empty: share })) }, numbered: { firm: true } });

/** The edition's list of addresses at a page's end (see the header): its section, six addresses in it. */
function addressesOf(doc, { may = 2, columns = 1 }) {
	const section = endSection(doc, 'The addresses', Array.from({ length: 6 }, (_, at) => h(doc, 'li', {}, `The address ${at + 1}.`)), { whole: false, columns, may });
	// (what the edition itself never writes: a mark that names no columns, or one on a list that stands in columns)
	const list = section.querySelector('ol');
	if (may !== null && !list.hasAttribute('data-pe-end-may')) list.setAttribute('data-pe-end-may', String(may));
	return section;
}

/**
 * A page whose layouts are made up (see the header). `styles(node, parts)`: what a node's computed style reads besides
 * the plain values; `tight`: the settle that stands left the closing lines tight; `list`: the page has a list of addresses.
 * `failsFrom`: the measures fail from this one on, as settle.js's do once one has; `failsOn`: this one alone does.
 * `blocks(doc)`: blocks of the text more, before the picture and the foot. `sheet`: how high a sheet is, px.
 */
function stage({ ends, picture = 0, width = 400, frame = null, tokens = tokensOf(), boxes = null, styles = null, logbook = true, tight = false, list = null, failsFrom = Infinity, failsOn = null, blocks = null, sheet = H } = {}) {
	const view = fakeView();
	const { doc, html, log, text, win } = view;
	for (const node of [...text.childNodes]) text.removeChild(node);
	const ctx = view.contextFor();
	const { ledger } = ctx;
	const add = (...parts) => text.appendChild(h(doc, ...parts));
	const heading = add('h2', { id: 'part', class: 'anchor old', title: 'A title' }, 'A part');
	const words = add('p', {}, 'Words with ', h(doc, 'a', { href: '/x' }, 'a link'), '.');
	const aside = add('aside', {}, 'An aside.');
	if (blocks) for (const block of blocks(doc)) text.appendChild(block);
	const pic = picture ? h(doc, 'img', { src: 'picture.png' }) : null;
	const holder = pic ? add(frame ? 'div' : 'p', frame ? { 'data-pe-frame': '--pe-doc-h', style: `--pe-doc-h: ${picture}px;` } : {}, pic) : null;
	const foot = add('p', {}, 'The foot of the sheet before.');
	const addresses = list ? text.appendChild(addressesOf(doc, list)).querySelector('ol') : null;
	const end = add('div', { class: 'pe-colophon', 'data-pe-gen': '' }, 'Printed from the site.');

	/** The factor the page's spaces are drawn at now, how high its picture is drawn, and in how many columns its list stands. */
	const factorNow = () => Number((/\* ([\d.]+)\)$/.exec(html.style.getPropertyValue('--pe-gap')) || [])[1] || 1);
	const tallNow = () => amount((frame ? holder.style.getPropertyValue('--pe-doc-h') : pic && pic.style.getPropertyValue('height')) || '') ?? picture;
	const columnsNow = () => Number(addresses && addresses.getAttribute('data-pe-end-cols')) || 1;
	const stoodIn = columnsNow();
	/** What a try has made of the picture and of the list, as the lines of `said` tell it. */
	const changedNow = () => `${tallNow() === picture ? '' : `, picture ${tallNow()}`}${columnsNow() === stoodIn ? '' : `, list in ${columnsNow()}`}`;

	let now = null; // the layout that is up, as { sheets, held, room }
	const placed = (node) => {
		assert.ok(now, 'a box is read only inside a layout');
		if (node === doc.body) return [boxOn(PITCH, 0, TOP, sheet)];
		const own = boxes ? boxes(now, { doc, text, pic, foot, end }).get(node) : undefined;
		if (own) return own;
		if (node === end || node === end.childNodes[0]) return now.held > 0 ? [boxOn(PITCH, now.sheets - 1, TOP, now.held)] : [];
		if (node === addresses) {
			const { high = 200 } = list;
			return (Array.isArray(high) ? high : [[now.sheets, high]]).map(([on, px]) => boxOn(PITCH, on - 1, TOP, px));
		}
		if (now.sheets < 2) return [];
		if (node === foot || node === foot.childNodes[0]) return [boxOn(PITCH, now.sheets - 2, TOP + sheet - now.room - 20, 20)];
		if (node === pic) return [boxOn(PITCH, now.sheets - 2, TOP + 100, tallNow(), Math.round((width * tallNow()) / picture))];
		return [];
	};
	drawn(view, {
		rectsOf: placed,
		styleOf: (node) => (styles && styles(node, { heading, words, aside, pic, holder, foot, end })) || {},
		customOf: (node, name) => (node === html ? tokens.get(name) || '' : (node === holder && frame && frame[name]) || ''),
	});

	const said = [];
	const guard = toldGuard(ctx);
	let measures = 0;
	/** settle.js's measure: null from the one that fails on (or for that one alone). */
	const measureOnce = (why, read) => {
		guard.measured(why);
		measures += 1;
		said.push(`${why} at ${factorNow()}${changedNow()}`);
		if (measures >= failsFrom || measures === failsOn) return null;
		now = ends({ factor: factorNow(), tall: tallNow(), tight: end.hasAttribute('data-pe-tight'), columns: columnsNow() });
		const api = { W: 663, H: sheet, pitch: PITCH, originX: 0, sheets: now.sheets, cut: false, colOfX: (x) => Math.floor(x / PITCH) };
		try {
			return { sheets: now.sheets, ms: 0, answer: read ? read(api) : undefined };
		} finally {
			now = null;
		}
	};

	/** The settle that stands: every kind of change a ledger knows, each noted by the logbook when it is on. */
	const page = () => `${wholePage(doc)}\nscrolled ${words.scrollTop}`;
	words.scrollTop = 0;
	const fresh = page();
	const mark = ledger.mark();
	const firstSettle = () => {
		ledger.attr(heading, 'data-pe-top', '');
		ledger.attr(heading, 'title', null);
		ledger.cls(heading, ['pe-new'], ['old']);
		ledger.style(words, 'margin-top', '3px', 'important');
		ledger.prop(words, 'scrollTop', 5);
		ledger.text(words.childNodes[0], 'Other words with ');
		ledger.remove(words.childNodes[1]);
		ledger.move(aside, text, heading);
		ledger.insert(h(doc, 'span', { class: 'pe-made' }, 'Made.'), text, words);
		if (tight) ledger.attr(end, 'data-pe-tight', '');
	};
	if (logbook) ledger.logbook(true);
	firstSettle();

	/**
	 * lastSheet() with stand-ins: `more` and `next` are the run of each step (null: it failed; undefined for `more`: not
	 * given); as a list: one run for each time the holes are asked again, the page is settled afresh. `tightens`: that settle leaves the
	 * closing lines tight, as the real one does wherever that saves the sheet (breaks.js > tightenEnd). `spaces: false`: asked
	 * as of a page whose spaces have given, without a settle to call (settle.js hands none over). `measures`: the measures the settle's
	 * steps took, not known unless given; `wait: true`: a hole is left, and `said` tells where the asking says that something waits; `late`: asked
	 * after the tries against holes. What the caller keeps of a settle beside the page is a word here, as with asker(): stood() says which
	 * settle's it is, `restored` is what restore() was given; `keeps: false`: a caller that keeps nothing. `known`: the list that what was settled is written in (lastsheet.js, NOTHING SETTLED TWICE). A settle writes on the page whose it is.
	 */
	const run = ({ turned = [], more, next = runOf(), first = runOf(), ledger: other = null, throws = null, tightens = false, spaces, measures, wait = false, late, keeps = true, known } = {}) => {
		if (other) ctx.ledger = other;
		const [askings, runs] = [more, next].map((given) => (Array.isArray(given) ? [...given] : null));
		let whose = 'the settle that stood';
		const answer = lastSheet(ctx, measureOnce, {
			mark, turned, first,
			...(spaces === undefined ? {} : { spaces }),
			...(measures === undefined ? {} : { measures }),
			...(wait ? { wait: () => said.push('something waits') } : {}),
			...(late === undefined ? {} : { late }),
			...(known === undefined ? {} : { known }),
			...(keeps ? { stood: () => whose, restore: (kept) => restored.push(kept) } : {}),
			settle: spaces === false ? null : () => {
				whose = `at ${factorNow()}${changedNow()}`;
				said.push(`settle ${whose}`);
				held.atSettle.push({ page: page(), tokens: html.style.cssText });
				if (throws === 'settle') throw new Error('the settle broke');
				ledger.attr(foot, 'data-pe-second', whose);
				ledger.insert(h(doc, 'span', {}, 'Made by the second settle.'), text, foot);
				if (tightens) ledger.attr(end, 'data-pe-tight', '');
				held.after.push(page());
				return runs ? runs.shift() : next;
			},
			more: more === undefined ? null : () => {
				said.push(`more${changedNow() || `, picture ${tallNow()}`}`);
				held.atMore.push(page());
				if (throws === 'more') throw new Error('the holes broke');
				ledger.attr(foot, 'data-pe-more', '');
				return askings ? askings.shift() : more;
			},
		});
		guard.done();
		return answer;
	};
	const [held, restored] = [{ atSettle: [], after: [], atMore: [] }, []];
	/** Whose page stands: which settle afresh made it, as it is written on it ('at 0.92, list in 2'); null for the page as the first settle left it. */
	const madeBy = () => foot.getAttribute('data-pe-second');
	/** Reads `read(api)` in a layout of the page as it stands. */
	const inside = (read) => measureOnce('look', read).answer;
	const steps = () => log.read().steps.filter((step) => step.name === 'last-sheet').map((step) => step.data);
	return { view, ctx, doc, win, html, text, log, ledger, mark, fresh, page, run, said, steps, inside, held, restored, madeBy, pic, holder, foot, end, list: addresses, elements: () => text.querySelectorAll('*').length, measureOnce, guard, factorNow, changedNow, firstSettle };
}

/** The page's end a made-up layout gives: as it stands, and with the last sheet saved. */
const THIN = Object.freeze({ sheets: 3, held: 150, room: 0 });
const SAVED = Object.freeze({ sheets: 2, held: 807, room: 0 });

/**
 * Layouts where the spaces save the third sheet from the factor `at` down. The last sheet holds 150 px and nothing
 * is free before it: 160 px are wanted (10 of them to spare), the least factor gives 1000 + 150 - 807 = 343, and
 * 1 - 0.15 * 160 / 343 is 0.93. (The tries are made with the colophon tight, and the 14.67 px that gives are
 * taken off both: 145.33 of 328.33 is 0.93 too. `ends` is told of it as `tight`.)
 */
const savedFrom = (at) => ({ factor }) => (factor <= at ? SAVED : THIN);

/**
 * SETTLED AFRESH ALL THE SAME: where the look at the least factor saves nothing, the page is settled afresh all the same, at both factors, unless a settle of it is too dear. DEAR: so many measures of a settle that the time buys
 * none (at 3.3 ms and more each they are over 3300 ms, LAST_TIME is 800); dear(s) is what the step says of that. DARK: what follows such a look where the time buys both and neither saves the sheet, a settle and a look for each;
 * inTheDark(set) the same with the list as `set` says it stands meanwhile; AFRESH what the step says of them. TIMES: both, as [what run() is given, what `said` has after the look, what the step says of it on the page `s`].
 */
const DEAR = 1000;
const dear = (s, sheets = 3) => ({ untried: [0.92, 0.85], cost: Math.round(settleCost(DEAR, s.elements(), sheets)) });
const inTheDark = (set = '') => ['settle at 0.92', 'last at 0.92', 'settle at 0.85', 'last at 0.85'].map((what) => `${what}${set}`);
const DARK = Object.freeze(inTheDark());
const AFRESH = Object.freeze({ afresh: { at: [0.92, 0.85], why: 'settled afresh it saves no sheet' } });
const TIMES = Object.freeze([[{ measures: DEAR }, [], dear], [{}, DARK, () => AFRESH]]);
/** The runs of the settles afresh, `next` being those of the settles a look vouches for: the ones in the dark before them, where there are any, leave what the first settle left. */
const past = (dark, next) => [...(dark.length ? [runOf(), runOf()] : []), ...(Array.isArray(next) ? next : Array.from({ length: 4 }, () => next))];

/** The page and its ledger are as the settle that stands left them, and could be made again from its notes. */
function assertUntouched(s, before, message) {
	assert.equal(s.page(), before.page, `${message || 'the page is as it was'}`);
	assert.equal(s.ledger.size, before.size, 'nothing is left in the ledger');
}
const asItStands = (s) => ({ page: s.page(), size: s.ledger.size });

// ---------------------------------------------------------------- what is reckoned

test('the type gives a fifth of what the spaces give: nothing at 1, 3% at the least factor', () => {
	assert.equal(typeFactor(1), 1);
	assert.equal(Math.round(typeFactor(FACTOR_LEAST) * 1000) / 1000, 0.97);
	for (let factor = 0.85; factor < 1; factor += 0.01) assert.ok(Math.abs((1 - typeFactor(factor)) * 5 - (1 - factor)) < 1e-9, String(factor));
});

test('a page of 40000 elements is light enough to be tried, one of 40001 is not', () => {
	assert.equal(weighs(0), true);
	assert.equal(weighs(40000), true);
	assert.equal(weighs(40001), false);
});

test('a reckoned factor lies between the least one and 0.99, in half percents, and never gives less than what is wanted', () => {
	for (let gain = 5; gain <= 1200; gain += 13) {
		for (let need = 1; need <= 400; need += 7) {
			const factor = reckon(gain, need);
			const about = `${need} px wanted of a gain of ${gain}: ${factor}`;
			assert.ok(factor >= FACTOR_LEAST && factor <= 0.99, about);
			assert.ok(Math.abs(factor * 200 - Math.round(factor * 200)) < 1e-9, about);
			if (factor > FACTOR_LEAST) assert.ok((gain * (1 - factor)) / (1 - FACTOR_LEAST) >= need - 1e-9, about);
			// (and hardly more than what is wanted: half a percent, except at the 0.99 no factor goes above)
			if (factor > FACTOR_LEAST && factor < 0.99) assert.ok((gain * (1 - factor - 0.005)) / (1 - FACTOR_LEAST) < need + 1e-9, about);
			if (need >= gain) assert.equal(factor, FACTOR_LEAST, about);
		}
	}
});

test('a reckoning that is no better than the least factor, or cannot be made, is the least factor', () => {
	for (const [gain, need] of [[0, 100], [-40, 100], [100, 0], [100, -5], [Number.NaN, 100], [100, Number.NaN], [undefined, 100], [100, 100], [100, 250]]) assert.equal(reckon(gain, need), FACTOR_LEAST, `${gain}, ${need}`);
	// a hundredth above the least factor is not worth a layout, three hundredths are
	assert.equal(reckon(1000, 1000 * (0.14 / 0.15)), FACTOR_LEAST, '0.86');
	assert.equal(reckon(1000, 1000 * (0.119 / 0.15)), 0.88, '0.881');
	assert.equal(reckon(1e6, 1), 0.99, 'a last sheet missed by nothing');
});

// ---------------------------------------------------------------- the tokens that give

test('every token that gives is set by the stylesheet, in every text size and density, as one length (a leading: one number)', () => {
	for (const size of ['s', 'm', 'l']) {
		for (const density of ['regular', 'compact']) {
			const tokens = tokensOf({ size, density });
			for (const name of [...SPACES, ...TYPE]) assert.match(tokens.get(name) || 'none', /^\d*\.?\d+(pt|px|in|em|rem)$/, `${name} at ${size}, ${density}`);
			for (const name of LEADING) assert.match(tokens.get(name) || 'none', /^\d*\.?\d+$/, `${name} at ${size}, ${density}`);
		}
	}
});

test('a listing keeps its type and its leading, a picture its size, the sheet its margins: none of them is among what gives', () => {
	const kept = [...tokensOf().keys()].filter((name) => /^--pe-(margin|code-(size|min|wrap|leading)|figure|frame|title|h\d-size|card)/.test(name));
	assert.ok(kept.includes('--pe-code-size') && kept.includes('--pe-code-leading') && kept.includes('--pe-figure-cap') && kept.some((name) => name.includes('margin')), kept.join(' '));
	assert.deepEqual(GIVING.filter((name) => kept.includes(name)), []);
});

test('no token gives twice, and nobody can change the lists', () => {
	assert.equal(new Set(GIVING).size, GIVING.length);
	for (const list of [SPACES, TYPE, LEADING]) assert.throws(() => list.push('--pe-other'), TypeError);
});

// ---------------------------------------------------------------- when it does nothing

test('not asked, nothing measured, nothing said: an estimate for a count, something on a landscape sheet, no text, a ledger that cannot make a logbook again', () => {
	const cases = {
		'an estimate': (s) => (s.ctx.caps = { ...s.ctx.caps, exactCount: false }),
		'no text': (s) => (s.ctx.text = null),
		'a ledger without redo': (s) => (s.ctx.ledger = Object.create(s.ledger, { redo: { value: undefined } })),
		'a ledger without since': (s) => (s.ctx.ledger = Object.create(s.ledger, { since: { value: undefined } })),
	};
	// (nor is a page whose spaces have given: `spaces: false`)
	for (const spaces of [undefined, false]) {
		for (const [name, change] of Object.entries(cases)) {
			const s = stage({ ends: savedFrom(0.99), picture: 500 });
			const before = asItStands(s);
			change(s);
			assert.equal(s.run({ more: runOf(), spaces }), null, name);
			assert.deepEqual([s.said, s.steps()], [[], []], name);
			assertUntouched(s, before, name);
		}
		for (const turned of [['#part/table[1]'], ['a', 'b'], true, 1]) {
			const s = stage({ ends: savedFrom(0.99), picture: 500 });
			assert.equal(s.run({ turned, more: runOf(), spaces }), null, JSON.stringify(turned));
			assert.deepEqual([s.said, s.steps()], [[], []]);
		}
	}
});

test('`turned` is a list: an empty one means nothing was turned, and the page is asked', () => {
	for (const turned of [[], undefined, false, 0]) {
		const s = stage({ ends: savedFrom(0.93) });
		assert.equal(s.run({ turned }).to, 2, JSON.stringify(turned));
	}
});

test('one look and nothing said where the page has one sheet, where its last sheet is more than a quarter full, and where that sheet is empty', () => {
	for (const end of [{ sheets: 1, held: 100, room: 0 }, { sheets: 3, held: H / 4 + 0.5, room: 0 }, { sheets: 3, held: 999, room: 0 }, { sheets: 3, held: 0, room: 0 }]) {
		const s = stage({ ends: ({ factor }) => (factor < 1 ? SAVED : end), picture: 500 });
		const before = asItStands(s);
		assert.equal(s.run({ more: runOf() }), null);
		assert.deepEqual([s.said, s.steps()], [['last at 1'], []], JSON.stringify(end));
		assertUntouched(s, before);
	}
});

test('a last sheet exactly a quarter full is still asked', () => {
	const s = stage({ ends: ({ factor }) => (factor < 1 ? SAVED : { sheets: 3, held: H / 4, room: 100 }) });
	assert.equal(s.run().to, 2);
});

test('what the last sheet holds is read from the last thing of the text that is drawn, down to its last box', () => {
	// what draws nothing stands after the closing lines
	const hidden = stage({ ends: savedFrom(0.93) });
	hidden.text.appendChild(h(hidden.doc, 'p', {}, 'Hidden.'));
	assert.equal(hidden.run().to, 2);
	assert.equal(hidden.steps()[0].held, 150);
	// the last thing begins on the sheet before
	const over = stage({ ends: savedFrom(0.93), boxes: (now, { end }) => new Map([[end, [boxOn(PITCH, now.sheets - 2, TOP + 960, 40), boxOn(PITCH, now.sheets - 1, TOP, now.held)]]]) });
	assert.equal(over.run().to, 2);
	assert.equal(over.steps()[0].held, 150);
	// it ends on the sheet before: what stands on the last sheet is something else, and nobody knows what
	const apart = stage({ ends: savedFrom(0.93), boxes: (now, { end }) => new Map([[end, [boxOn(PITCH, now.sheets - 2, TOP, 150)]]]) });
	assert.equal(apart.run(), null);
	assert.deepEqual([apart.said, apart.steps()], [['last at 1'], []]);
});

test('where the room at the foot of the sheet before cannot be read it counts as none: more is wanted, never less', () => {
	// 50 px are free, but no text stands on that sheet, or the document has no ranges
	const ends = ({ factor }) => (factor <= 0.91 ? { sheets: 2, held: 857, room: 0 } : { sheets: 3, held: 200, room: 50 });
	const none = stage({ ends, boxes: (now, { foot }) => new Map([[foot.childNodes[0], []]]) });
	const unread = stage({ ends });
	delete unread.doc.createRange;
	for (const s of [none, unread]) {
		// 210 px wanted of a gain of 343 (195.33 of 328.33 beside the tight colophon): with the 50 px read, 0.935 would be tried
		assert.equal(s.run().factor, 0.91);
		assert.equal(s.steps()[0].room, 0);
	}
	// and a text that reaches below the sheet's foot leaves none, not less than none
	const below = stage({ ends: ({ factor }) => (factor < 1 ? SAVED : { sheets: 3, held: 150, room: -15 }) });
	below.run();
	assert.equal(below.steps()[0].room, 0);
});

test('where more reads as free on the sheet before than the last one holds, a little smaller is asked for, not the most', () => {
	// 100 px held, 300 free: whatever is smaller at all saves the sheet
	const end = { sheets: 3, held: 100, room: 300 };
	const saved = { sheets: 2, held: 700, room: 0 };
	const spaces = stage({ ends: ({ factor }) => (factor < 1 ? saved : end) }).run();
	assert.ok(spaces.factor >= 0.95, String(spaces.factor));
	const drawn = stage({ ends: ({ tall }) => (tall < 500 ? saved : end), picture: 500 }).run({ more: runOf() });
	assert.ok(drawn.picture >= 0.95, String(drawn.picture));
});

test('a page too heavy to be tried is said so with its elements, before anything of it is changed', () => {
	const s = stage({ ends: ({ factor }) => (factor < 1 ? SAVED : { sheets: 3, held: 149.6, room: 20.4 }), picture: 500 });
	const before = asItStands(s);
	const count = s.elements();
	const { querySelectorAll } = s.text;
	s.text.querySelectorAll = (selector) => (selector === '*' ? { length: 40001 } : querySelectorAll.call(s.text, selector));
	assert.equal(s.run({ more: runOf() }), null);
	delete s.text.querySelectorAll;
	assert.deepEqual(s.said, ['last at 1']);
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 20, saved: false, why: 'too heavy', elements: 40001 }], 'in whole px');
	assert.equal(s.elements(), count);
	assertUntouched(s, before);
});

test('a last sheet that holds more than the sheets before could give is not tried: 130 px a sheet, 10 of them to spare, for what the closing lines do not give', () => {
	// three sheets: 260 px, so 250 over what is free. Closing lines that can still be made tight give their 11pt
	// (14.67 px) whatever the spaces do: the spaces have to give the rest, and that is what is held to 130 px a sheet.
	const give = (over, sheets, tight) => stage({ tight, ends: ({ factor }) => (factor < 1 ? { sheets: sheets - 1, held: 900, room: 0 } : { sheets, held: 240, room: 240 - over }) });
	for (const [over, sheets, tight] of [[120, 2, true], [134, 2, false], [240, 3, true], [240, 3, false], [240, 9, false]]) {
		const s = give(over, sheets, tight);
		assert.equal(s.run().to, sheets - 1, `${over} px over ${sheets - 1} sheets${tight ? ', the closing lines tight already' : ''}`);
	}
	for (const [over, tight] of [[121, true], [135, false]]) {
		const s = give(over, 2, tight);
		const before = asItStands(s);
		assert.equal(s.run(), null);
		assert.deepEqual(s.said, ['last at 1'], 'no layout is spent on it');
		assert.deepEqual(s.steps(), [{ sheets: 2, held: 240, room: 240 - over, saved: false, why: 'more than the sheets before could give', need: over + 10 }]);
		assertUntouched(s, before);
	}
});

test('without a logbook of the settle that stands nothing is tried: it was off, or one change of it cannot be made again', () => {
	const off = stage({ ends: savedFrom(0.99), logbook: false });
	const undone = stage({ ends: savedFrom(0.99) });
	undone.ledger.undo(() => {});
	for (const s of [off, undone]) {
		const before = asItStands(s);
		assert.equal(s.run(), null);
		assert.deepEqual(s.said, ['last at 1']);
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: false, why: 'no logbook of the settle that stands' }]);
		assertUntouched(s, before);
	}
});

test('a page without the stylesheet\'s tokens is left alone, and so is one whose styles cannot be read', () => {
	const none = stage({ ends: savedFrom(0.99), tokens: new Map() });
	// (of two sheets, so that no earlier part can end on one of them: the page of three is the next test's)
	const unread = stage({ ends: ({ factor }) => (factor < 1 ? { ...SAVED, sheets: 1 } : { sheets: 2, held: 100, room: 0 }) });
	delete unread.win.getComputedStyle;
	for (const [s, sheets, held] of [[none, 3, 150], [unread, 2, 100]]) {
		const before = asItStands(s);
		assert.equal(s.run(), null);
		assert.deepEqual(s.said, ['last at 1']);
		assert.deepEqual(s.steps(), [{ sheets, held, room: 0, saved: false, why: 'no tokens' }]);
		assertUntouched(s, before);
	}
});

test('and so is a page of three sheets or more whose styles cannot be read: the ends of its earlier parts are read all the same', () => {
	// holes.js > takesNoRoom: "a window that tells no styles: every box is taken to stand in the flow, as the other readers here take it"
	const s = stage({ ends: savedFrom(0.99) });
	delete s.win.getComputedStyle;
	const before = asItStands(s);
	assert.equal(s.run(), null);
	assert.deepEqual([s.said, s.steps()], [['last at 1'], [{ sheets: 3, held: 150, room: 0, saved: false, why: 'no tokens' }]]);
	assertUntouched(s, before);
	// (a break is read off the styles, but for the one before a landscape sheet, and nothing of a page that has one is asked here: so what "every box is taken to stand in the flow" says is asked of thinEnds itself.
	// The first of two parts ends 120 px down the second sheet, and a landscape sheet is the third)
	const ends = ['with its styles', 'without'].map((how) => {
		const parts = twoParts(120, { ends: () => ({ sheets: 3, held: 500, room: 20 }) });
		const opener = parts.text.querySelector('#next');
		const last = opener.previousElementSibling;
		opener.classList.add(UNIT);
		if (how === 'without') delete parts.win.getComputedStyle;
		let read = null;
		parts.measureOnce('parts', (api) => { read = thinEnds(parts.ctx, api, TOP, 300); });
		return read.map((end) => [end.col, end.from, end.held, end.last === last, end.opener === opener]);
	});
	assert.deepEqual(ends, [[[1, 0, 120, true, true]], [[1, 0, 120, true, true]]]);
});

test('a token that is not one length, or for a leading not one number, is left alone; the others give', () => {
	const values = {
		'--pe-gap': '9pt', '--pe-item-gap': '2pt 3pt', '--pe-item-p-gap': 'auto', '--pe-rule-gap': '0', '--pe-h2-above': ' 1.5em ', '--pe-h2-pad': 'calc(4pt + 2px)',
		'--pe-h2-below': '-.5rem', '--pe-table-gap': 'min(4pt, 1em)', '--pe-box-pad': '12', '--pe-base': '10', '--pe-leading': '1.5', '--pe-leading-quote': 'calc(1.5 * 0.98)', '--pe-table-leading': '1.4em',
	};
	const s = stage({ ends: savedFrom(0.93), tokens: new Map(Object.entries(values)) });
	assert.equal(s.run().factor, 0.93);
	assert.equal(s.held.atSettle[0].tokens, [
		'--pe-gap: calc(9pt * 0.93);', '--pe-h2-above: calc(1.5em * 0.93);', '--pe-h2-pad: calc(calc(4pt + 2px) * 0.93);', '--pe-h2-below: calc(-.5rem * 0.93);', '--pe-leading: calc(1.5 * 0.986);',
		'--pe-leading-quote: calc(calc(1.5 * 0.98) * 0.986);',
	].join(' '));
	assert.equal(s.steps()[0].tokens, 6);
});

// ---------------------------------------------------------------- what is wanted

/**
 * How many px lower the page's picture of 500 px was drawn for the last sheet. A picture is drawn in whole px, and every
 * one of 500 is a scale of three decimals: asked for whole px it gives just those, else the next whole one.
 */
function loweredBy(s, how = {}) {
	s.run({ more: runOf(), ...how });
	const tall = /^more, picture (\d+)$/.exec(s.said[1] || '');
	assert.ok(tall, `the picture was drawn smaller: ${s.said.join('; ')}`);
	return 500 - Number(tall[1]);
}

/**
 * What was reckoned as wanted (px), read off what was asked of the picture, the 4 px for the rounding taken off: on a page
 * whose closing lines the first settle left tight (stage's `tight`), where nothing but the picture is asked for it.
 */
function wantedOf(s) {
	assert.ok(s.end.hasAttribute('data-pe-tight'), 'the closing lines have nothing to give');
	return loweredBy(s) - 4;
}

/** 120 px on the last sheet and 20 free before it, whatever is tried; `make` gives the block that opens the last sheet (null: the closing lines do), `styles` are the page's. */
function openedBy(make, styles, { tight = true, ...own } = {}) {
	let opener = null;
	const s = stage({
		ends: () => ({ sheets: 3, held: 120, room: 20 }), picture: 500, tight, ...own,
		styles: (node, parts) => styles({ node, opener, ...parts }),
		boxes: (now) => new Map((opener ? [opener, ...opener.querySelectorAll('p')] : []).map((el) => [el, [boxOn(PITCH, now.sheets - 1, TOP, 40)]])),
	});
	if (make) opener = s.text.insertBefore(make(s.doc), s.end);
	return s;
}

/** The styles of a page whose last sheet's first block has `own` px above it, under a foot of the sheet before with `below` px below it. */
const under = (own, below) => ({ node, opener, foot, end }) => (node === foot ? { marginBottom: `${below}px` } : node === (opener || end) ? { marginTop: `${own}px` } : null);

/** The styles of a page whose last sheet a grid opens, with `below` px below the block in it. */
const inGrid = (below) => ({ node, opener }) => (node === opener ? { display: 'grid' } : opener && node.parentNode === opener ? { marginBottom: `${below}px` } : null);

/**
 * What opens the last sheet: [its name, the block (null: the closing lines), the page's styles, the space it comes back
 * under, how many px lower a picture is drawn where the closing lines stand loose, and how high a list of addresses has to be there to
 * be tried in two columns]. The last two are worked out by hand: 100 px
 * and that space are wanted; the closing lines give 14.67 of it, or 34 - 12 = 22 where a space of 34 px below the block
 * above them goes with their own, and 24 more where a grid keeps as much in below its last block (breaks.js > tightOf);
 * for the picture 4 px on top, for the list the rest over 0.6 (lastsheet.js > LIST_SPARE), and up to the next whole px.
 */
const OPENED = [
	['a text, 12 px under the foot of the sheet before', (doc) => h(doc, 'p', {}, 'A text.'), under(0, 12), 12, 102, 163], // 101.33; 97.33 / 0.6 = 162.22
	['a section, 27 px above it', (doc) => h(doc, 'h2', { id: 'next' }, 'A section'), under(27, 12), 27, 117, 188], // 116.33; 187.22
	['a picture, 16 px above it', (doc) => h(doc, 'p', {}, h(doc, 'img', { src: 'next.png' })), under(16, 12), 16, 106, 169], // 105.33; 168.89
	['a text with less above it than there is below the one before', (doc) => h(doc, 'p', {}, 'A text.'), under(11, 12), 12, 102, 163],
	['and with a px more', (doc) => h(doc, 'p', {}, 'A text.'), under(13, 12), 13, 103, 164], // 102.33; 163.89
	['nothing but the closing lines', null, under(27, 12), 27, 117, 188],
	['the closing lines under a larger space', null, under(27, 34), 34, 116, 187], // 134 - 22 + 4; 186.67
	['a text without a space', (doc) => h(doc, 'p', {}, 'A text.'), under(0, 0), 0, 90, 143], // 89.33; 142.22
	['a grid with 24 px below its last block', (doc) => h(doc, 'div', {}, h(doc, 'p', {}, 'A text.')), inGrid(24), 0, 66, 103], // 100 - 38.67 + 4; 102.22
];

test('what is wanted counts the space that what opens the last sheet stands under once it is back: a text\'s, a section\'s, a picture\'s, the closing lines\' own', () => {
	// lastsheet.js, WHAT IS WANTED: "plus the space that what opens the last sheet stands under once it is back: at a
	// sheet's head that space takes no room, behind another block it does". Of two spaces that meet the larger counts.
	for (const [name, make, styles, above] of OPENED) {
		const s = openedBy(make, styles);
		assert.equal(wantedOf(s), 100 + above, name);
		const [step] = s.steps();
		assert.deepEqual([step.held, step.room, step.above], [120, 20, above || undefined], `${name}: and the step says it`);
	}
});

test('a text that goes on over the edge has no space to come back to: only what opens the last sheet has', () => {
	// holes.js > footBefore: "the space that what opens `col` would stand under, were it back on the sheet before
	// (spaceAbove; 0 where a text runs on over the edge)". 120 px held, 20 free: 100, whatever the margins.
	const s = stage({
		ends: () => ({ sheets: 3, held: 120, room: 20 }), picture: 500, tight: true,
		styles: (node, { foot, end }) => (node === foot || node === end ? { marginTop: '27px', marginBottom: '12px' } : null),
		boxes: (now, { foot }) => {
			const over = [boxOn(PITCH, now.sheets - 2, TOP + H - 60, 40), boxOn(PITCH, now.sheets - 1, TOP, 40)];
			return new Map([[foot, over], [foot.childNodes[0], over]]);
		},
	});
	assert.equal(wantedOf(s), 100);
	assert.equal('above' in s.steps()[0], false);
});

test('a picture is asked for exactly what is wanted, less what the tight closing lines give, and 4 px for the rounding: a page that needs that much of the two is saved, one that needs a px more is not', () => {
	// lastsheet.js, WHAT IS WANTED: "(... a picture asked for the rest without it missed by exactly those)"; A PICTURE FIRST:
	// "It is asked for what is wanted less what a tight colophon gives, and drawn with the colophon tight"
	const page = (needs, tight) => stage({
		ends: pictureFrom(500 - needs, tight ? 0 : TIGHT), picture: 500, tight,
		styles: (node, { foot, end }) => (node === foot ? { marginBottom: '12px' } : node === end ? { marginTop: '27px' } : null),
	});
	// 120 px held, 20 free, 27 above the closing lines: 127 px wanted. Where the closing lines stand loose the picture is
	// asked for 127 - 14.67 + 4 = 116.33 of its 500 px, 0.767, and gives 117 in whole px: 131.67 with theirs
	const saved = page(117 + TIGHT, false).run({ more: runOf() });
	assert.deepEqual([saved.picture, saved.factor, saved.to], [0.767, 1, 2]);
	assert.equal(page(118 + TIGHT, false).run({ more: runOf() }), null);
	// where they stand tight already it is asked for the 127 and the 4, all of it
	const alone = page(131, true).run({ more: runOf() });
	assert.deepEqual([alone.picture, alone.factor, alone.to], [0.738, 1, 2]);
	assert.equal(page(132, true).run({ more: runOf() }), null);
});

test('the room before the last sheet lies under the ink and under the floor of the box that ends there, whichever is lower, by a px either way', () => {
	// lastsheet.js > readEnd: "what is free at the foot of the sheet before, under its lowest ink and under the floor of the box that ends there"
	for (const [ink, floor, room] of [[40, 60, 40], [40, 41, 40], [40, 40, 40], [40, 39, 39], [40, 1, 1], [40, 0, 0], [40, -3, 0], [0, 12, 0], [300, 200, 200]]) {
		const s = stage({
			ends: () => ({ sheets: 3, held: 120, room: 0 }), picture: 500, tight: true,
			boxes: (now, { foot }) => new Map([
				[foot, [boxOn(PITCH, now.sheets - 2, TOP + H - floor - 30, 30)]],
				[foot.childNodes[0], [boxOn(PITCH, now.sheets - 2, TOP + H - ink - 20, 20)]],
			]),
		});
		assert.equal(wantedOf(s), Math.max(0, 120 - room), `${ink} px under the ink, ${floor} under the box`);
		assert.equal(s.steps()[0].room, room);
	}
});

test('never less than nothing is wanted: with more free than the last sheet holds a picture gives its 4 px, and the spaces are asked for their 10', () => {
	// lastsheet.js > wanted: "What the page must give for its last sheet to come back". 120 px held, 27 above the
	// closing lines; the least factor brings them back and gives 60 px more, 14.67 of them by the tight closing lines.
	const styles = (node, { end }) => (node === end ? { marginTop: '27px' } : null);
	const page = (room, more = {}) => stage({ ends: ({ factor }) => (factor < 1 ? { sheets: 2, held: H - room + 147 - 60, room: 0 } : { sheets: 3, held: 120, room }), styles, ...more });
	for (const [room, wanted, factor] of [[137, 10, 0.98], [146, 1, 0.99], [147, 0, 0.99], [148, 0, 0.99], [500, 0, 0.99]]) {
		assert.equal(wantedOf(page(room, { picture: 500, tight: true, ends: () => ({ sheets: 3, held: 120, room }) })), wanted, `${room} px free`);
		assert.equal(page(room).run().factor, factor, `${room} px free`);
	}
});

// ---------------------------------------------------------------- the list of addresses first

/**
 * Layouts where the list of addresses saves the third sheet: set in columns, with the closing lines tight. 120 px are held,
 * 20 free, as of pictureFrom(): 100 wanted, 85.33 of them of the list where the closing lines have theirs to give.
 */
const listSaves = ({ columns, tight }) => (columns > 1 && tight ? { sheets: 2, held: 990, room: 0 } : { sheets: 3, held: 120, room: 20 });

/** A list of 200 px that goes on over the last edge: its last 40 px stand on the third sheet. In two columns it can give 115 px. */
const LIST = Object.freeze({ may: 2, high: Object.freeze([[2, 160], [3, 40]]) });

/** A run whose numbers did not come to rest, and one of steps in which a measure failed (settle.js > numberSheets, closeHoles). */
const UNSETTLED = Object.freeze({ ...runOf(), numbered: { firm: false } });
const UNMEASURED = Object.freeze({ turned: [], holes: null, numbered: null });

/** Whether the list of a page is tried: whether the holes were asked with it in columns. */
function listTried(s, how = {}) {
	s.run({ more: runOf(), ...how });
	return s.said.some((what) => what.startsWith('more, list in '));
}

test('the list of addresses gives first: set in as many columns as it says, with the closing lines tight, the holes and the numbers asked once more, one look; nothing else on the page changes', () => {
	// lastsheet.js, THE LIST OF ADDRESSES BEFORE EITHER: "it is set so and nothing else changes: no change is smaller"
	for (const may of [2, 3]) {
		const s = stage({ ends: listSaves, list: { ...LIST, may } });
		const before = asItStands(s);
		const next = runOf();
		const answer = s.run({ more: next });
		assert.deepEqual(s.said, ['last at 1', `more, list in ${may}`, `last at 1, list in ${may}`], 'set, then the holes and the numbers asked once more, then one look: no spaces, no settle');
		assertSame(answer.run, next, 'the run the holes and the numbers brought up to date');
		assert.deepEqual({ ...answer, run: null }, { run: null, factor: 1, list: may, from: 3, to: 2 });
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 120, room: 20, saved: true, list: may, to: 2 }]);
		// the page but for the list's columns, the mark of the closing lines and what the holes wrote is the page as it stood
		const page = s.page();
		const parts = [` data-pe-end-cols="${may}"`, ' data-pe-tight=""', ' data-pe-more=""'];
		for (const part of parts) assert.equal(page.split(part).length, 2, `once: ${part}`);
		assert.equal(parts.reduce((text, part) => text.replace(part, ''), page), before.page);
		assert.equal(s.list.getAttribute('data-pe-end-cols'), String(may), 'the list itself, and not what it stands in');
		assert.equal(s.ledger.size, before.size + 3, 'a change for each of them');
		// it can be made again from its notes, for the next count; and what the try wrote can be taken back alone
		const notes = s.ledger.since(s.mark);
		s.ledger.rollback(before.size);
		assertUntouched(s, before);
		s.ledger.rollback(s.mark);
		assert.equal(s.page(), s.fresh);
		assert.equal(s.ledger.redo(notes), true);
		assert.equal(s.page(), page);
	}
});

test('the list is tried with the closing lines tight: so the page stands when the holes and the numbers are asked and when it is looked at; and the space of the block above them goes with theirs', () => {
	// lastsheet.js, THE LIST OF ADDRESSES BEFORE EITHER: "It is tried as a picture is, with the colophon tight"
	const wide = (node, { foot }) => (node === foot ? { marginBottom: '40px' } : null);
	for (const [name, own, tight, space, changes] of [
		['the closing lines loose', {}, false, null, 3],
		['a space of 40 px above them', { styles: wide }, false, 'margin-bottom: 0 !important;', 4],
		['tight since the settle that stands: the list is the one change, beside what the holes write', { tight: true }, true, null, 2],
	]) {
		const seen = [];
		const s = stage({ list: LIST, ...own, ends: (now) => {
			seen.push([now.columns, now.tight, s.foot.getAttribute('style')]);
			return listSaves(now);
		} });
		const before = asItStands(s);
		assert.equal(s.run({ more: runOf() }).list, 2, name);
		assert.deepEqual(seen, [[1, tight, null], [2, true, space]], name);
		const [asked] = s.held.atMore;
		assert.equal(s.held.atMore.length, 1, name);
		assert.ok(asked.includes(' data-pe-tight=""') && asked.includes(' data-pe-end-cols="2"') && (space === null || asked.includes(space)), `${name}: written before the holes are asked`);
		assert.equal(s.ledger.size, before.size + changes, name);
	}
});

test('the list that is tried says it may stand in more columns than one, and stands in one: not one that says nothing of it, or no number over 1, nor one in columns already', () => {
	// (which list says so: links.js > mayFor. Asked where 100 px are wanted and where nothing is, which any list could give: there the mark alone decides)
	const lists = [
		[{ may: 2 }, 2], [{ may: 3 }, 3], [{ may: 4 }, 4],
		[{ may: null }], [{ may: '' }], [{ may: 0 }], [{ may: 1 }], [{ may: -2 }], [{ may: 'two' }],
		[{ may: null, columns: 2 }], [{ may: 2, columns: 2 }], [{ may: 3, columns: 2 }], [{ may: 2, columns: 3 }],
	];
	for (const room of [20, 120]) {
		for (const [list, columns = null] of lists) {
			for (const [how, dark] of TIMES) {
				const about = `${JSON.stringify(list)}, ${120 - room} px wanted, ${dark.length ? 'settled afresh all the same' : 'too dear to be'}`;
				const s = stage({ ends: () => ({ sheets: 3, held: 120, room }), list: { high: 600, ...list } });
				const before = asItStands(s);
				assert.equal(s.run({ more: runOf(), ...how }), null, about);
				// (by itself first, and after the spaces by themselves once more with them: lastsheet.js, THE LIST AND THE SPACES TOGETHER. The settles that no look vouches for are bought "for all the ways
				// of an asking together", and the spaces by themselves have had them)
				assert.deepEqual(s.said, ['last at 1', ...(columns ? [`more, list in ${columns}`, `last at 1, list in ${columns}`] : []), 'last at 0.85', ...dark, ...(columns ? [`last at 0.85, list in ${columns}`] : [])], about);
				assert.deepEqual(s.steps()[0].tried, columns ? { list: columns } : undefined, about);
				assert.equal('both' in s.steps()[0], Boolean(columns), about);
				assertUntouched(s, before, about);
			}
		}
	}
	// the author's own lists and the edition's list of works say nothing of columns: they are passed over, and stay as they are
	const s = stage({ ends: listSaves, list: LIST });
	const own = s.text.insertBefore(h(s.doc, 'ol', {}, h(s.doc, 'li', {}, 'A step.')), s.foot);
	const works = s.text.insertBefore(endSection(s.doc, 'The works', [h(s.doc, 'li', {}, 'A work.')]), s.list.parentNode).querySelector('ol');
	assert.equal(s.run({ more: runOf() }).list, 2);
	assert.deepEqual([own, works, s.list].map((list) => list.getAttribute('data-pe-end-cols')), [null, null, '2']);
});

test('the list is asked for the page\'s own last sheet alone, where that is a quarter full at the most and no break the page asks for opens it', () => {
	const list = { high: 600 };
	const page = (held) => stage({ ends: ({ columns }) => (columns > 1 ? SAVED : { sheets: 3, held, room: 100 }), list });
	assert.equal(page(H / 4).run({ more: runOf() }).list, 2, 'a quarter');
	const full = page(H / 4 + 0.5);
	const fixed = stage({ ends: ({ columns }) => (columns > 1 ? SAVED : THIN), list, styles: (node, { end }) => (node === end ? { breakBefore: 'page' } : null) });
	for (const [name, s, says] of [['fuller', full, []], ['behind a break', fixed, [{ sheets: 3, held: 150, room: 0, saved: false, why: 'a break the page asks for opens it' }]]]) {
		const before = asItStands(s);
		assert.equal(s.run({ more: runOf() }), null, name);
		assert.deepEqual([s.said, s.steps()], [['last at 1'], says], name);
		assertUntouched(s, before, name);
	}
	// lastsheet.js, THE END OF A PART: "It has no picture drawn smaller and no colophon to tighten: the spaces alone." The list stands behind the
	// break that ends the part, on a last sheet that is full or that nothing brings back: whatever it gives, the part has nothing of it
	for (const last of [900, 100]) {
		const s = inParts(60, last, { list });
		const answer = s.run({ more: runOf() });
		assert.deepEqual([answer.to, answer.factor < 1, answer.list, s.steps()[0].part, s.steps()[0].tried], [3, true, undefined, 3, undefined], `the last sheet holds ${last} px`);
		assert.deepEqual([s.said.some((what) => what.startsWith('more')), s.list.hasAttribute('data-pe-end-cols')], [false, false]);
	}
});

test('a list is tried from the height on at which its columns could make the room, to a hundredth of a px: 1.2 times what so many columns leave of it, against what is wanted less what the closing lines give', () => {
	// lastsheet.js > LIST_SPARE: "In n columns a list is lower by (1 - 1/n) of its height at the most, and by this much more: its rows stand closer
	// there (...). A list that could not make the room so is not tried by itself". 120 px held and 20 free: 100 wanted. Worked out by hand:
	const wide = (node, { foot }) => (node === foot ? { marginBottom: '40px' } : null);
	const cases = [
		['two columns, the closing lines tight already', { tight: true }, 2, 166.67], // 100 / (0.5 * 1.2) = 166.667
		['two, and the closing lines give 14.67', {}, 2, 142.23], // 85.333 / 0.6 = 142.222
		['three, the closing lines tight already', { tight: true }, 3, 125], // 100 / (0.6667 * 1.2) = 125
		['three, and the closing lines give', {}, 3, 106.67], // 85.333 / 0.8 = 106.667
		['four', { tight: true }, 4, 111.12], // 100 / (0.75 * 1.2) = 111.111
		['a space of 40 px above the closing lines, 28 of which go with theirs', { styles: wide }, 2, 186.67], // (100 + 40 - 28) / 0.6 = 186.667
	];
	for (const [name, own, may, least] of cases) {
		const at = (high) => listTried(stage({ ...own, ends: () => ({ sheets: 3, held: 120, room: 20 }), list: { may, high } }));
		assert.deepEqual([at(least), at(least - 0.01)], [true, false], name);
	}
	// and what comes to just what is wanted does: 240 px in two columns are 120 lower, and 1.2 times that is 144
	const just = (high) => listTried(stage({ tight: true, ends: () => ({ sheets: 3, held: 144, room: 0 }), list: { high } }));
	assert.deepEqual([just(240), just(239.99)], [true, false]);
});

test('whatever opens the last sheet, a list is asked for what is wanted less what the closing lines give once they are tight, and no px more for a rounding', () => {
	for (const [name, make, styles, above, , least] of OPENED) {
		for (const high of [least, least - 1]) {
			const s = openedBy(make, styles, { tight: false, list: { high } });
			assert.equal(listTried(s), high === least, `${name}: ${high} px`);
			// (a list tried or not, the step tells what was held, free and above, not what the closing lines gave)
			const [step] = s.steps();
			assert.deepEqual([step.held, step.room, step.above], [120, 20, above || undefined], name);
		}
	}
});

test('a list over several sheets is as high as its boxes on all of them together; one that draws no box gives nothing', () => {
	// 100 px wanted, the closing lines tight already: 166.67 px of list. (/docs/dp, 22 addresses: two of them were on the last sheet)
	const tried = (...high) => listTried(stage({ tight: true, ends: () => ({ sheets: 3, held: 120, room: 20 }), list: { high } }));
	assert.equal(tried([1, 60], [2, 60], [3, 46.7]), true);
	assert.equal(tried([1, 60], [2, 60], [3, 46.6]), false);
	assert.equal(tried([2, 147], [3, 20]), true, 'on two sheets, the most of it on the sheet before');
	assert.equal(tried([2, 20], [3, 147]), true, 'and on the last');
	assert.deepEqual([tried([2, 166.7]), tried([2, 166.6])], [true, false], 'all of it on the sheet before: the closing lines alone went over the edge');
	assert.equal(tried(), false, 'no box');
});

test('a list that draws no box is not tried where nothing is left for it to give either', () => {
	// 120 px held and 110 free: the closing lines give the 10 that are wanted, and more
	const s = stage({ ends: ({ tight }) => (tight ? SAVED : { sheets: 3, held: 120, room: 110 }), list: { high: [] } });
	assert.equal(listTried(s), false);
	assert.deepEqual([s.list.hasAttribute('data-pe-end-cols'), s.steps()[0].list], [false, undefined]);
});

test('a long list may save more than one sheet, and the answer and the step say on how many the page then ends', () => {
	const s = stage({ ends: ({ columns }) => (columns > 1 ? { sheets: 4, held: 700, room: 0 } : { sheets: 6, held: 120, room: 20 }), list: { high: [[3, 200], [4, 1000], [5, 980], [6, 40]] } });
	const { from, to, list } = s.run({ more: runOf() });
	assert.deepEqual([from, to, list, s.steps()[0].sheets, s.steps()[0].to], [6, 4, 2, 6, 4]);
});

test('a list that saves no sheet, costs a hole, or in whose try the numbers do not come to rest or a measure fails is taken back whole: its columns, the mark of the closing lines, the space above them, what the holes wrote', () => {
	// lastsheet.js, THE LIST OF ADDRESSES BEFORE EITHER: "and taken back where it saves no sheet or costs a hole; a picture and the spaces are then
	// asked as of any page". 150 px held and 40 below the block above the closing lines, 28 of which go with theirs: 162 of the list, 240 of
	// whose 400 px two columns could give. THE LIST AND THE SPACES TOGETHER: "the spaces are asked once more with the list in columns ...
	// Not after a measure that failed while the list or a picture was tried".
	const [looked, unread] = [['more, list in 2', 'last at 1, list in 2'], ['more, list in 2']];
	const [alone, both] = [[], ['last at 0.85, list in 2']];
	const vain = { why: 'the least factor saves no sheet', factor: 0.85, still: 150 };
	const cases = [
		['no sheet fewer', () => THIN, runOf(), looked, both, { both: vain }],
		['a sheet more', ({ columns }) => (columns > 1 ? { ...THIN, sheets: 4 } : THIN), runOf(), looked, both, { both: vain }],
		// (in columns the list saves the sheet at the price the try was turned down for, so not with smaller spaces either in these layouts:
		// what it does with them is the next test's)
		['a hole where there was none', ({ columns, factor }) => (columns > 1 && factor === 1 ? SAVED : THIN), runOf(0.3), looked, both, { both: vain }],
		['numbers that do not come to rest', ({ columns, factor }) => (columns > 1 && factor === 1 ? SAVED : THIN), UNSETTLED, unread, both, { both: vain }],
		['a measure that fails while the holes are asked', ({ columns }) => (columns > 1 ? SAVED : THIN), UNMEASURED, unread, alone, {}],
		['no run at all', ({ columns }) => (columns > 1 ? SAVED : THIN), null, unread, alone, {}],
	];
	for (const [name, ends, more, tried, beside, { both: told }] of cases) {
		// (the spaces by themselves, and where the time buys it the page settled afresh from them all the same; then the spaces with the list)
		for (const [how, dark, says] of TIMES) {
			const own = tokensOf();
			const read = [];
			const s = stage({
				ends, list: { high: 400 }, styles: (node, { foot }) => (node === foot ? { marginBottom: '40px' } : null),
				tokens: { get: (token) => {
					read.push(s.page());
					return own.get(token);
				} },
			});
			const before = asItStands(s);
			assert.equal(s.run({ more, ...how }), null, name);
			assert.deepEqual(s.said, ['last at 1', ...tried, 'last at 0.85', ...dark, ...beside], `${name}: ${tried.length === 1 ? 'not even looked at' : 'one look'}, and then the spaces`);
			assert.deepEqual([read.length, read.every((page) => page === before.page)], [GIVING.length, true], `${name}: the page the spaces are read from is the one the settle left`);
			// (too dear is said of each way; the settles all the same are told of the one that had them)
			assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, above: 40, tried: { list: 2 }, saved: false, ...vain, ...says(s), ...(told ? { both: { ...told, ...(dark.length ? {} : says(s)) } } : {}) }], name);
			assertUntouched(s, before, name);
		}
	}
	// the look at the page with the list in columns fails, and so does the measure after it: nothing more is known, and the page is as it was
	const s = stage({ ends: listSaves, list: LIST, failsFrom: 2 });
	const before = asItStands(s);
	assert.equal(s.run({ more: runOf() }), null);
	assert.deepEqual(s.said, ['last at 1', 'more, list in 2', 'last at 1, list in 2', 'last at 0.85']);
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 120, room: 20, tried: { list: 2 }, saved: false, why: 'a layout failed', factor: 0.85 }]);
	assertUntouched(s, before);
});

test('a sheet saved by the list is not worth a hole: more left empty than before by over 0.05 of a sheet and the list stands in one column again', () => {
	// lastsheet.js > HOLES_SLACK
	const run = (first, more) => {
		const s = stage({ ends: listSaves, list: LIST });
		const before = asItStands(s);
		const answer = s.run({ first, more });
		if (!answer) assertUntouched(s, before);
		return answer && answer.list;
	};
	assert.equal(run(runOf(0.3), runOf(0.3)), 2, 'the same hole as before');
	assert.equal(run(runOf(0.3), runOf(0.35)), 2, 'a little more');
	assert.equal(run(runOf(0.3), runOf(0.36)), null);
	assert.equal(run(runOf(0.3, 0.4), runOf(0.35, 0.39)), 2, 'the holes of a page are summed');
	assert.equal(run(runOf(0.4), runOf(0.2, 0.2)), 2, 'and not counted: one more, and no emptier');
	assert.equal(run(runOf(0.4), runOf()), 2, 'a hole that closes is none that is left');
	assert.equal(run(runOf(), runOf(0.26)), null, 'a hole where there was none');
	assert.equal(run(null, runOf(0.05)), 2, 'a first run that says nothing of holes left none');
});

test('after a list tried in vain the picture is asked as on any page: drawn smaller by as much, with the list in one column', () => {
	const cases = [
		['no sheet fewer', pictureFrom(400), [runOf(), runOf()], ['more, list in 2', 'last at 1, list in 2']],
		['a hole for the sheet', (now) => (now.columns > 1 ? SAVED : pictureFrom(400)(now)), [runOf(0.3), runOf()], ['more, list in 2', 'last at 1, list in 2']],
		// (lastsheet.js: "steps that numbered nothing, or a look that failed: a measure failed, which is not the try saving nothing". Numbers that do not
		// come to rest are no measure that failed)
		['numbers that do not come to rest', (now) => (now.columns > 1 ? SAVED : pictureFrom(400)(now)), [UNSETTLED, runOf()], ['more, list in 2']],
	];
	for (const [name, ends, more, said] of cases) {
		const alone = stage({ ends, picture: 500, list: { ...LIST, may: null } });
		assert.equal(alone.run({ more: more[1] }).picture, 0.821, 'a page whose list says nothing of columns');
		const s = stage({ ends, picture: 500, list: LIST });
		const before = asItStands(s);
		const answer = s.run({ more });
		assert.deepEqual(s.said, ['last at 1', ...said, 'more, picture 410', 'last at 1, picture 410'], name);
		assertSame(answer.run, more[1], `${name}: the run of the second asking`);
		assert.deepEqual({ ...answer, run: null }, { run: null, factor: 1, picture: 0.821, from: 3, to: 2 }, name);
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 120, room: 20, tried: { list: 2 }, saved: true, picture: s.log.el(s.pic), scale: 0.821, to: 2 }], name);
		// the page is the one the picture alone makes of it, but for what the list says of itself
		assert.equal(s.page().replace(' data-pe-end-may="2"', ''), alone.page(), name);
		assert.equal(s.ledger.size, before.size + 7, name);
	}
});

test('once a measure has failed in the list\'s try no picture is drawn smaller: no layout tells what it would save', () => {
	// lastsheet.js > lastSheet: `lost`, "a measure failed while the list or the picture was tried"
	for (const [name, more, failsFrom, said] of [
		['while the holes are asked', UNMEASURED, Infinity, []],
		['no run at all', null, Infinity, []],
		['in the look after them', runOf(), 2, ['last at 1, list in 2']],
	]) {
		for (const [how, dark] of TIMES) {
			const s = stage({ ends: (now) => (now.columns > 1 ? SAVED : pictureFrom(400)(now)), picture: 500, list: LIST, failsFrom });
			const before = asItStands(s);
			assert.equal(s.run({ more, ...how }), null, name);
			// (the measures of a settle all fail after one that did, and the look at the least factor with them: nothing is settled then)
			assert.deepEqual(s.said, ['last at 1', 'more, list in 2', ...said, 'last at 0.85', ...(failsFrom === 2 ? [] : dark)], name);
			assert.deepEqual(s.steps()[0].tried, { list: 2 }, `${name}: and none is told`);
			assertUntouched(s, before, name);
		}
	}
});

test('after the list and the picture the spaces are asked: the page settled afresh has the list in one column and the picture at its own size', () => {
	const s = stage({ ends: savedFrom(0.93), picture: 700, list: { high: 400 } });
	const answer = s.run({ more: runOf() });
	assert.deepEqual(s.said, [
		'last at 1', 'more, list in 2', 'last at 1, list in 2', 'more, picture 560', 'last at 1, picture 560',
		'last at 0.85', 'last at 0.93', 'settle at 0.93', 'last at 0.93',
	]);
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: 0.93, from: 3, to: 2 });
	assert.deepEqual([s.list.hasAttribute('data-pe-end-cols'), s.pic.hasAttribute('data-pe-fitted'), s.foot.hasAttribute('data-pe-more')], [false, false, false]);
	assert.equal(s.ledger.size, s.mark + GIVING.length + 2, 'the tokens, and what the settle wrote');
});

test('the smallest change that saves the sheet is taken, and nothing after it is touched: the list before the picture, the picture before the spaces', () => {
	// lastsheet.js: "no change is smaller" than the list's; "a figure a tenth smaller is the smaller change than a whole page's spaces"
	const page = (by) => stage({ ends: (now) => (by.some((one) => ({ list: now.columns > 1, picture: now.tall < 500, spaces: now.factor < 1 })[one]) ? SAVED : { sheets: 3, held: 120, room: 20 }), picture: 500, list: LIST });
	const cases = [
		[['list', 'picture', 'spaces'], 'list'], [['list', 'picture'], 'list'], [['list', 'spaces'], 'list'], [['list'], 'list'],
		[['picture', 'spaces'], 'picture'], [['picture'], 'picture'], [['spaces'], 'spaces'], [[], null],
	];
	for (const [by, given] of cases) {
		const s = page(by);
		const answer = s.run({ more: runOf() });
		const about = by.join(' or ') || 'nothing';
		assert.equal(answer && (answer.list ? 'list' : answer.picture ? 'picture' : 'spaces'), given, about);
		const touched = [s.list.hasAttribute('data-pe-end-cols'), s.pic.hasAttribute('style') || s.pic.hasAttribute('data-pe-fitted'), s.html.style.cssText !== ''];
		assert.deepEqual(touched, ['list', 'picture', 'spaces'].map((one) => one === given), `${about}: the one that gave, and no other`);
		if (given === 'list') assert.equal(s.said.some((what) => /picture|at 0|settle/.test(what)), false, `${about}: neither of the others is tried`);
	}
});

test('without the step that asks the holes and the numbers again no list is set in columns: the spaces are asked at once', () => {
	const make = () => stage({ ends: ({ columns, factor }) => (columns > 1 || factor <= 0.93 ? SAVED : THIN), list: { high: 400 } });
	assert.equal(make().run({ more: runOf() }).list, 2, 'with it, it is');
	const s = make();
	assert.equal(s.run({ more: undefined }).factor, 0.93);
	assert.deepEqual(s.said, ['last at 1', 'last at 0.85', 'last at 0.93', 'settle at 0.93', 'last at 0.93']);
	assert.deepEqual([s.list.hasAttribute('data-pe-end-cols'), 'tried' in s.steps()[0]], [false, false]);
});

test('no list is tried without a logbook, on a page too heavy, with something on a landscape sheet, for an estimate, without a text, or with a ledger that cannot go back: the page stays as it is', () => {
	// lastsheet.js, THE CONTRACT: "Without a logbook nothing is tried, the list and a picture neither."
	const LOOKED = ['last at 1'];
	const thin = { sheets: 3, held: 120, room: 20 };
	const cases = {
		'no logbook': [{ logbook: false }, (s) => s, {}, LOOKED, [{ ...thin, saved: false, why: 'no logbook of the settle that stands' }]],
		'a change that cannot be made again': [{}, (s) => {
			s.ledger.undo(() => {});
			return s;
		}, {}, LOOKED, [{ ...thin, saved: false, why: 'no logbook of the settle that stands' }]],
		'too heavy': [{}, (s) => weighing(s, 40001), {}, LOOKED, [{ ...thin, saved: false, why: 'too heavy', elements: 40001 }]],
		'a piece on a landscape sheet': [{}, (s) => s, { turned: ['#part/table[1]'] }, [], []],
		'an estimate for a count': [{}, (s) => {
			s.ctx.caps = { ...s.ctx.caps, exactCount: false };
			return s;
		}, {}, [], []],
		'no text': [{}, (s) => {
			s.ctx.text = null;
			return s;
		}, {}, [], []],
		'a ledger without redo': [{}, (s) => {
			s.ctx.ledger = Object.create(s.ledger, { redo: { value: undefined } });
			return s;
		}, {}, [], []],
	};
	for (const [name, [own, change, how, said, steps]] of Object.entries(cases)) {
		assert.equal(stage({ ends: listSaves, list: LIST, ...own, logbook: true }).run({ more: runOf() }).list, 2, `${name}: the list would`);
		const s = change(stage({ ends: listSaves, list: LIST, ...own }));
		const before = asItStands(s);
		assert.equal(s.run({ more: runOf(), ...how }), null, name);
		assert.deepEqual([s.said, s.steps()], [said, steps], name);
		assertUntouched(s, before, name);
	}
	// (one element fewer and it is light enough)
	assert.equal(weighing(stage({ ends: listSaves, list: LIST }), 40000).run({ more: runOf() }).list, 2);
});

test('what throws while the list stands in columns goes through to the settle, which takes the page back to its mark', () => {
	for (const spaces of [undefined, false]) {
		const s = stage({ ends: listSaves, list: LIST });
		assert.throws(() => s.run({ more: runOf(), throws: 'more', spaces }), /broke/);
		assert.equal(s.list.getAttribute('data-pe-end-cols'), '2', 'thrown inside the list\'s try');
		s.ledger.rollback(s.mark);
		assert.equal(s.page(), s.fresh);
	}
});

// ---------------------------------------------------------------- a picture first

/**
 * Layouts where a picture of 500 px saves the third sheet once it is drawn `from` px high or less, or higher by what the
 * closing lines give where they are tight (`gives` px; 0 for a page on which they were tight when it was first looked at:
 * what they give is out of what its last sheet holds already). 120 px are held, 20 free.
 */
const pictureFrom = (from, gives = TIGHT) => ({ tall, tight }) => (tall - (tight ? gives : 0) <= from + 1e-9 ? { sheets: 2, held: 990, room: 0 } : { sheets: 3, held: 120, room: 20 });

test('a picture on the sheet before gives what is wanted, 100 px, less the 14.67 of the closing lines, which are made tight, and the 4 for the rounding; nothing else on the page changes', () => {
	// 89.33 px are asked of the picture: 0.821 of 500 px, 410 in whole px. It gives 90, and 104.67 with the closing lines'
	const s = stage({ ends: pictureFrom(400), picture: 500, width: 400 });
	const before = asItStands(s);
	const next = runOf();
	const answer = s.run({ more: next });
	assert.deepEqual(s.said, ['last at 1', 'more, picture 410', 'last at 1, picture 410'], 'drawn, then the holes and the numbers asked once more, then one look');
	assertSame(answer.run, next, 'the run the holes and the numbers brought up to date');
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: 1, picture: 0.821, from: 3, to: 2 });
	assert.equal(s.pic.style.cssText, 'width: 328px !important; height: 410px !important; max-width: none !important; max-height: none !important;');
	assert.equal(s.pic.getAttribute('data-pe-fitted'), '82');
	assert.equal(s.end.getAttribute('data-pe-tight'), '', 'the closing lines stay tight: without theirs the picture\'s 90 px save nothing');
	assert.deepEqual([s.html.style.cssText, s.foot.getAttribute('style')], ['', null], 'no other space of the page is touched');
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 120, room: 20, saved: true, picture: s.log.el(s.pic), scale: 0.821, to: 2 }]);
	// the picture (its two sizes, their two limits, its mark), the mark of the closing lines, and what the holes wrote
	assert.equal(s.ledger.size, before.size + 7);
	// taken back, the page is as the settle left it
	s.ledger.rollback(before.size);
	assertUntouched(s, before);
});

test('whatever opens the last sheet, a picture is asked for what is wanted less what the closing lines give once they are tight, 14.67 px or the larger space that goes with theirs, and 4 px', () => {
	// lastsheet.js, A PICTURE FIRST: "It is asked for what is wanted less what a tight colophon gives"
	for (const [name, make, styles, above, lower] of OPENED) {
		const s = openedBy(make, styles, { tight: false });
		assert.equal(loweredBy(s), lower, name);
		// (the step tells what was held, free and above, not what the closing lines gave)
		assert.deepEqual([s.steps()[0].held, s.steps()[0].room, s.steps()[0].above], [120, 20, above || undefined], name);
	}
});

test('a picture is tried with the closing lines tight: so the page stands when the holes and the numbers are asked and when it is looked at, and the step tells the scale', () => {
	// lastsheet.js, A PICTURE FIRST: "and drawn with the colophon tight, as the spaces are tried"
	const seen = [];
	const s = stage({ ends: (now) => {
		seen.push([now.tall, now.tight]);
		return pictureFrom(400)(now);
	}, picture: 500 });
	assert.equal(s.run({ more: runOf() }).to, 2);
	// the page as it stands, and with the picture 90 px lower: 14.67 too high for this page but for the closing lines
	assert.deepEqual(seen, [[500, false], [410, true]]);
	const [asked] = s.held.atMore;
	assert.equal(s.held.atMore.length, 1);
	assert.ok(asked.includes(' data-pe-tight=""') && asked.includes('height: 410px'), 'both are written before the holes are asked');
	assert.deepEqual(s.steps().map(({ saved, scale }) => [saved, scale]), [[true, 0.821]]);
	assert.equal(stage({ ends: ({ tall }) => pictureFrom(400)({ tall, tight: false }), picture: 500 }).run({ more: runOf() }), null, 'on a page whose closing lines gave nothing after all it would save no sheet');
});

test('closing lines that are tight already have nothing to give: a picture is asked for all that is wanted, 100 px, and the 4 for the rounding, and is the one change', () => {
	// breaks.js > readTight: "null where there is nothing to tighten: (...) one that is tight already"
	const seen = [];
	const page = (from) => stage({ ends: (now) => {
		seen.push(now.tight);
		return pictureFrom(from, 0)(now);
	}, picture: 500, width: 400, tight: true });
	const s = page(396);
	const before = asItStands(s);
	const answer = s.run({ more: runOf() });
	assert.deepEqual(s.said, ['last at 1', 'more, picture 396', 'last at 1, picture 396']);
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: 1, picture: 0.792, from: 3, to: 2 });
	assert.equal(s.pic.style.cssText, 'width: 316px !important; height: 396px !important; max-width: none !important; max-height: none !important;');
	assert.equal(s.pic.getAttribute('data-pe-fitted'), '79');
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 120, room: 20, saved: true, picture: s.log.el(s.pic), scale: 0.792, to: 2 }]);
	assert.equal(s.ledger.size, before.size + 6, 'the picture, and what the holes wrote');
	assert.deepEqual([seen, s.end.hasAttribute('data-pe-tight')], [[true, true], true], 'tight before, in the try and after it');
	s.ledger.rollback(before.size);
	assertUntouched(s, before);
	assert.equal(page(395).run({ more: runOf() }), null, 'and a page that needs a px more is not saved');
});

test('where the tight closing lines give all that is wanted, or more, a picture is asked for its 4 px alone', () => {
	// lastsheet.js > lastSheet: never less than nothing is asked for, and PICTURE_SLACK on top. 120 px held, 14.67 px are
	// theirs: of 15 wanted the picture is asked for 0.33 and the 4, 5 in whole px; of 16 for 5.33, of 30 for 19.33
	for (const [wanted, lower] of [[0, 4], [1, 4], [14, 4], [14.5, 4], [15, 5], [16, 6], [30, 20]]) {
		const page = (tight) => stage({ ends: () => ({ sheets: 3, held: 120, room: 120 - wanted }), picture: 500, tight });
		assert.equal(loweredBy(page(false)), lower, `${wanted} px wanted`);
		// (tight already, it gives them itself: 4 px where nothing is wanted, else every one and the 4)
		assert.equal(loweredBy(page(true)), Math.ceil(wanted) + 4, `${wanted} px wanted, the closing lines tight already`);
	}
});

test('closing lines that are not there, draw nothing, or do not begin on the last sheet have nothing to give it: a picture is asked for all that is wanted, and they are left as they are', () => {
	// breaks.js > readTight: "null where there is nothing to tighten: no colophon, (...) or one that does not stand on the
	// last sheet". 120 px held, 20 free: 100 wanted, 104 asked for, 396 of 500 px
	const at = (sheet, top, height) => [boxOn(PITCH, sheet, TOP + top, height)];
	const before = (now) => now.sheets - 2;
	const cases = {
		'a page without closing lines': { change: (s) => s.text.removeChild(s.end), end: () => [], after: true },
		'closing lines that draw nothing': { end: () => [], after: true },
		'closing lines on the sheet before, and a text after them': { end: (now) => at(before(now), H - 60, 40), after: true },
		'closing lines that begin on the sheet before and go on over the edge': { end: (now) => [...at(before(now), H - 60, 40), ...at(now.sheets - 1, 0, 120)], after: false },
	};
	for (const [name, { change = () => {}, end: placed, after }] of Object.entries(cases)) {
		for (const [how, dark] of TIMES) {
			const seen = [];
			let last = null;
			const s = stage({
				ends: ({ tight }) => {
					seen.push(tight);
					return { sheets: 3, held: 120, room: 20 };
				},
				picture: 500,
				boxes: (now, { end }) => new Map([
					[end, placed(now)], [end.childNodes[0], placed(now)],
					...(last ? [last, last.childNodes[0]].map((node) => [node, at(now.sheets - 1, 0, 120)]) : []),
				]),
			});
			change(s);
			if (after) last = s.text.appendChild(h(s.doc, 'p', {}, 'The last text.'));
			const standing = asItStands(s);
			assert.equal(loweredBy(s, how), 104, name);
			// (nothing saves this page: the picture and the spaces were tried, the page settled afresh from both factors where the time buys that, and the closing lines were loose in every layout)
			assert.deepEqual(seen, [false, false, false, ...(dark.length ? [false, false] : [])], name);
			assertUntouched(s, standing, name);
		}
	}
});

test('a picture in a frame is drawn smaller through the frame, down to the least the frame says', () => {
	// (100 px wanted, 89.33 asked of the picture beside the closing lines, as above)
	const s = stage({ ends: pictureFrom(400), picture: 500, frame: { '--pe-fit-min': '0.51' } });
	assert.equal(s.run({ more: runOf() }).picture, 0.821);
	assert.equal(s.holder.style.getPropertyValue('--pe-doc-h'), '410px');
	assert.equal(s.holder.getAttribute('data-pe-fitted'), '82');
	assert.equal(s.pic.getAttribute('style'), null, 'the picture itself takes its size from the frame');
	const far = (least) => stage({ ends: ({ tall }) => (tall < 500 ? SAVED : { sheets: 3, held: 240, room: 0 }), picture: 500, frame: { '--pe-fit-min': least } });
	// 240 px wanted, 229.33 of 500 asked for: 0.541
	assert.equal(far('0.54').run({ more: runOf() }).picture, 0.541);
	assert.equal(far('0.55').run({ more: runOf() }), null);
	assert.equal(far('nothing').run({ more: runOf() }), null, 'a frame that says no share has the least of any picture');
});

test('a picture is never drawn under 0.72 of its size: one that would have to be is left as it is, and the spaces are tried', () => {
	const asks = (held, tight) => stage({ ends: ({ tall, factor }) => (tall < 500 ? SAVED : factor < 1 ? { sheets: 3, held: 240, room: 0 } : { sheets: 3, held, room: 0 }), picture: 500, tight });
	// (all that is held is wanted: 150.6 less the 14.67 of the closing lines and with the 4 px is 139.93, a tenth more 140.03)
	for (const [most, more, tight] of [[150.6, 150.7, false], [136, 136.1, true]]) {
		const just = asks(most, tight);
		assert.equal(just.run({ more: runOf() }).picture, 0.72, '140 px of 500 is the most it may give');
		for (const [how, dark] of TIMES) {
			const over = asks(more, tight);
			const before = asItStands(over);
			assert.equal(over.run({ more: runOf(), ...how }), null);
			assert.deepEqual(over.said, ['last at 1', 'last at 0.85', ...dark], 'the picture was not drawn, the spaces were');
			assertUntouched(over, before);
		}
	}
});

test('a picture that saves no sheet is drawn at its own size again before the spaces are tried', () => {
	// (100 px wanted: 89.33 asked of the picture beside the tight colophon; and with the 10 to spare 110 of the spaces' 163,
	// 95.33 of 148.33 beside it)
	const s = stage({ ends: ({ factor }) => (factor <= 0.93 ? { sheets: 2, held: 937, room: 0 } : { sheets: 3, held: 100, room: 0 }), picture: 500 });
	const answer = s.run({ more: runOf() });
	assert.deepEqual(s.said, ['last at 1', 'more, picture 410', 'last at 1, picture 410', 'last at 0.85', 'last at 0.9', 'settle at 0.9', 'last at 0.9'], 'the picture is 500 px in every layout after the one that saved nothing');
	assert.deepEqual([answer.factor, answer.picture], [0.9, undefined]);
	assert.equal(s.pic.getAttribute('data-pe-fitted'), null);
	assert.equal(s.foot.hasAttribute('data-pe-more'), false, 'what the holes wrote for the smaller picture is gone too');
	assert.equal(s.steps().length, 1);
});

test('a picture tried in vain leaves nothing behind when the spaces are tried: not its size, not the mark of the closing lines, not the space given up below the block above them', () => {
	// lastsheet.js: the try is rolled back whole. 40 px stand below that block, and go with the closing lines' own (breaks.js
	// > writeTight): 28 px given. 150 held and 40 above: 190 wanted, 166 of 700 px asked for, 0.762, 533 in whole px.
	// (and what a look at the least factor writes is gone before a page is settled afresh: its closing lines are loose, and the space above them stands)
	for (const [how, dark] of TIMES) {
		const own = tokensOf();
		const read = [];
		const seen = [];
		const s = stage({
			ends: ({ factor, tall, tight }) => {
				seen.push([factor, tall, tight, s.foot.getAttribute('style')]);
				return THIN;
			},
			picture: 700,
			styles: (node, { foot }) => (node === foot ? { marginBottom: '40px' } : null),
			// (the tokens are read once, between the picture taken back and the first try of the spaces: the page as it then stands)
			tokens: { get: (name) => {
				read.push(s.page());
				return own.get(name);
			} },
		});
		const before = asItStands(s);
		assert.equal(s.run({ more: runOf(), ...how }), null);
		assert.deepEqual(seen, [
			[1, 700, false, null], [1, 533, true, 'margin-bottom: 0 !important;'], [FACTOR_LEAST, 700, true, 'margin-bottom: 0 !important;'],
			...(dark.length ? [[0.92, 700, false, null], [FACTOR_LEAST, 700, false, null]] : []),
		]);
		assert.deepEqual([read.length, read.every((page) => page === before.page)], [GIVING.length, true], 'the page the spaces are read from is the one the settle left');
		assertUntouched(s, before);
	}
});

test('a smaller picture is not taken where the numbering then ends unfirm or fails: the page is as it was', () => {
	for (const more of [{ ...runOf(), numbered: { firm: false } }, { ...runOf(), numbered: null }, null]) {
		for (const [how, dark] of TIMES) {
			const s = stage({ ends: ({ tall }) => (tall < 500 ? SAVED : { sheets: 3, held: 120, room: 20 }), picture: 500 });
			const before = asItStands(s);
			assert.equal(s.run({ more, ...how }), null);
			assert.deepEqual(s.said, ['last at 1', 'more, picture 410', 'last at 0.85', ...dark], 'not even looked at');
			assertUntouched(s, before);
		}
	}
});

test('a sheet saved by a picture is not worth a hole: more left empty than before by over 0.05 of a sheet and the picture is let be', () => {
	const run = (first, more) => {
		const s = stage({ ends: ({ tall }) => (tall < 500 ? SAVED : { sheets: 3, held: 120, room: 20 }), picture: 500 });
		const before = asItStands(s);
		const answer = s.run({ first, more });
		if (!answer) assertUntouched(s, before);
		return answer;
	};
	assert.equal(run(runOf(0.3), runOf(0.3)).to, 2, 'the same hole as before');
	assert.equal(run(runOf(0.3), runOf(0.35)).to, 2, 'a little more');
	assert.equal(run(runOf(0.3), runOf(0.36)), null);
	assert.equal(run(runOf(0.3, 0.4), runOf(0.35, 0.39)).to, 2, 'the holes of a page are summed');
	assert.equal(run(runOf(), runOf(0.26)), null, 'a hole where there was none');
	assert.equal(run(null, runOf(0.05)).to, 2, 'a first run that says nothing of holes left none');
	assert.equal(run(runOf(), { ...runOf(), holes: null }).to, 2, 'nor did one that did not look for them');
});

test('without the step that asks the holes and the numbers again, no picture is drawn smaller', () => {
	// (150 px wanted, 139.33 of 600 asked for)
	const make = () => stage({ ends: ({ tall, factor }) => (tall < 600 || factor < 1 ? SAVED : THIN), picture: 600 });
	assert.equal(make().run({ more: runOf() }).picture, 0.767, 'with it, one is');
	const s = make();
	assert.equal(s.run({ more: undefined }).factor, 0.93);
	assert.equal(s.pic.getAttribute('data-pe-fitted'), null);
});

// ---------------------------------------------------------------- the spaces

test('the spaces: the least factor on the page as it stands, the largest that should do tried once, the page then settled afresh with it', () => {
	const s = stage({ ends: savedFrom(0.93) });
	const next = runOf();
	const answer = s.run({ next });
	assert.deepEqual(s.said, ['last at 1', 'last at 0.85', 'last at 0.93', 'settle at 0.93', 'last at 0.93']);
	assertSame(answer.run, next, 'the run of the page settled afresh');
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: 0.93, from: 3, to: 2 });
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: true, factor: 0.93, type: 0.986, to: 2, tokens: 38 }]);
});

test('where the least factor saves two sheets it gave both of them: the reckoned factor is the milder for it', () => {
	// 160 px wanted of 2000 + 150 - 850 = 1300
	const s = stage({ ends: ({ factor }) => (factor < 0.9 ? { sheets: 7, held: 850, room: 0 } : factor < 1 ? { sheets: 8, held: 990, room: 0 } : { sheets: 9, held: 150, room: 0 }) });
	const { factor, from, to } = s.run();
	assert.deepEqual([factor, from, to], [0.98, 9, 8]);
});

test('where the reckoned factor saves nothing, the middle between it and the mildest factor that holds is tried: three tries in all', () => {
	// 0.93 is reckoned and does not hold; 0.89, half way to the least factor, does; 0.91, half way back, does too
	const s = stage({ ends: savedFrom(0.92) });
	assert.equal(s.run().factor, 0.91);
	assert.deepEqual(s.said, ['last at 1', 'last at 0.85', 'last at 0.93', 'last at 0.89', 'last at 0.91', 'settle at 0.91', 'last at 0.91']);
	assert.deepEqual([s.steps()[0].factor, s.steps()[0].type], [0.91, 0.982]);
	// (a middle that does not hold either: the next one lies between the least factor and it)
	const lower = stage({ ends: savedFrom(0.9) });
	assert.equal(lower.run().factor, 0.89);
	assert.deepEqual(lower.said, ['last at 1', 'last at 0.85', 'last at 0.93', 'last at 0.89', 'last at 0.91', 'settle at 0.89', 'last at 0.89']);
});

test('where no middle holds the least factor is used, and a middle two hundredths from it is the last worth a layout', () => {
	const s = stage({ ends: savedFrom(0.86) });
	assert.equal(s.run().factor, FACTOR_LEAST);
	assert.deepEqual(s.said, ['last at 1', 'last at 0.85', 'last at 0.93', 'last at 0.89', 'last at 0.87', 'settle at 0.85', 'last at 0.85']);
	assert.deepEqual([s.steps()[0].factor, s.steps()[0].type], [0.85, 0.97]);
	// (160 px wanted of 1000 + 150 - 960 = 190 given, 145.33 of 175.33 beside the tight colophon: 0.875 is
	// reckoned and does not hold, and no middle lies two hundredths above the least factor)
	const near = stage({ ends: ({ factor }) => (factor <= 0.865 ? { sheets: 2, held: 960, room: 0 } : THIN) });
	assert.equal(near.run().factor, FACTOR_LEAST);
	assert.deepEqual(near.said, ['last at 1', 'last at 0.85', 'last at 0.875', 'settle at 0.85', 'last at 0.85']);
});

test('each try is made with the colophon tight, as the settle that follows would leave it; the page settled afresh starts without the mark', () => {
	const seen = [];
	const s = stage({ ends: (now) => {
		seen.push(now.tight);
		return savedFrom(0.93)(now);
	} });
	assert.equal(s.run().factor, 0.93);
	// the page as it stands, the least factor, the reckoned one, and the look at the page the stand-in settled
	assert.deepEqual(seen, [false, true, true, false]);
	assert.equal(s.held.atSettle[0].page.includes('data-pe-tight'), false);
	// and where no sheet is saved the mark goes with the factor
	const kept = stage({ ends: () => THIN });
	const before = asItStands(kept);
	assert.equal(kept.run(), null);
	assertUntouched(kept, before);
	assert.equal(kept.end.hasAttribute('data-pe-tight'), false);
});

test('what the tight colophon gives is given at any factor: it counts against the need, and the factor is the milder for it', () => {
	// 30 px wanted of 1000 + 20 - 807 = 213 given: 0.975 by the spaces alone. 14.67 of both are the colophon's:
	// 15.33 of 198.33 is 0.985.
	const ends = ({ factor }) => (factor < 1 ? SAVED : { sheets: 3, held: 20, room: 0 });
	assert.equal(stage({ ends }).run().factor, 0.985);
	// (a colophon that is tight already has nothing more to give, and no try touches it)
	const tight = stage({ ends });
	tight.end.setAttribute('data-pe-tight', '');
	assert.equal(tight.run().factor, 0.975);
	assert.equal(tight.end.hasAttribute('data-pe-tight'), true);
	// (what it gives is wanted of it alone where that is all that is wanted: the mildest factor there is, then)
	const little = stage({ ends: ({ factor }) => (factor < 1 ? SAVED : { sheets: 3, held: 4, room: 0 }) });
	assert.equal(little.run().factor, 0.99);
});

test('where the reckoning is no better than the least factor the middle between it and the mildest there is is tried all the same, and stands where it holds; where it does not, the middle between the two is, once', () => {
	// lastsheet.js, THE CONTRACT: "(the middle between the least and the mildest where the reckoning says no more than the least)"; > lastSheet: "And where the reckoning says the least all the same, the middle between it and
	// the mildest factor is tried: the reckoning is a guess". 250 px wanted, 260 given: 0.856, and without the 10 to spare 240 and 0.8615, which is no better. In half percents 170 and 198: 184, which is 0.92; and between
	// 170 and it 177, which is 0.885; the next, 173, is no two hundredths over the least one
	const from = (at) => stage({ ends: ({ factor }) => (factor <= at ? { sheets: 2, held: 980, room: 0 } : { sheets: 3, held: 240, room: 0 }) });
	const cases = [
		[0.99, [0.92], 0.92],
		[0.92, [0.92], 0.92],
		[0.915, [0.92, 0.885], 0.885], // (180, 0.9, is no two hundredths over 177: not tried)
		[0.885, [0.92, 0.885], 0.885],
		[0.88, [0.92, 0.885], 0.85],
		[0.85, [0.92, 0.885], 0.85],
	];
	for (const [at, tried, factor] of cases) {
		const s = from(at);
		const answer = s.run();
		assert.deepEqual({ ...answer, run: null }, { run: null, factor, from: 3, to: 2 }, `saved from ${at} down`);
		assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...tried.map((one) => `last at ${one}`), `settle at ${factor}`, `last at ${factor}`], `saved from ${at} down`);
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 240, room: 0, saved: true, factor, type: Math.round(typeFactor(factor) * 1000) / 1000, to: 2, tokens: GIVING.length }], `saved from ${at} down`);
	}
	// (where the reckoning has a factor of its own to say, that one is tried first, not the middle: 160 px of 343)
	const reckoned = stage({ ends: savedFrom(0.99) });
	assert.deepEqual([reckoned.run().factor, triedOn(reckoned)], [0.93, [0.93]]);
});

/**
 * Layouts that move as a page does: `over` px stand on the last of its `sheets` sheets, nothing is free before it, and the page's
 * end comes up by all that gives. That is the spaces, evenly: `gives` px at the least factor and their share of it at a milder one; the
 * list of addresses, `list` px once it stands in columns; and the closing lines, TIGHT once they are tight.
 */
function moving({ over, gives, list = 0, sheets = 3 }) {
	return ({ factor, tight, columns }) => {
		const length = (sheets - 1) * H + over - (tight ? TIGHT : 0) - (columns > 1 ? list : 0) - (gives * (1 - factor)) / (1 - FACTOR_LEAST);
		const now = Math.ceil(length / H - 1e-9);
		return { sheets: now, held: length - (now - 1) * H, room: 0 };
	};
}

/** Such layouts where as much stands on the third sheet as goes at the factor `at` exactly, with the list in its columns where there is one. */
const evenly = (at, gives, list = 0) => moving({ over: (gives * (1 - at)) / (1 - FACTOR_LEAST) + TIGHT + list, gives, list });

/** Every factor from the least one to 0.99 in half percents. */
const THRESHOLDS = Array.from({ length: 29 }, (_, k) => (170 + k) / 200);

/** The factors tried on the page as it stands beside the least one, in order. `set`: how the lines of `said` end where the list stands in columns meanwhile. */
function triedOn(s, set = '') {
	const until = s.said.findIndex((what) => what.startsWith('settle'));
	return s.said.slice(0, until < 0 ? undefined : until).map((what) => new RegExp(`^last at (0[.\\d]+)${set}$`).exec(what)).filter(Boolean).map(([, factor]) => Number(factor)).slice(1);
}

/** Holds an answer to what the search owes: a factor seen to hold, none tried twice, three tries at the most. */
function assertFound(s, answer, holds, about, set = '') {
	const tried = triedOn(s, set);
	assert.ok(tried.length <= 3, `${about}: ${tried.length} tries beside the least factor`);
	assert.equal(new Set([FACTOR_LEAST, ...tried]).size, tried.length + 1, `${about}: no factor is laid out twice: ${tried.join(' ')}`);
	assert.equal(answer.factor, Math.max(FACTOR_LEAST, ...tried.filter(holds)), `${about}: the mildest that was seen to hold, of ${tried.join(' ')}`);
	assert.ok(holds(answer.factor), about);
}

test('whatever factor the last sheet needs, the answer saves it, is at most three hundredths stronger, or the least one', () => {
	// lastsheet.js, THE CONTRACT: "the largest factor that still saves the sheet is reckoned from what FACTOR_LEAST gave
	// and tried (...); where it does not hold, the middle between it and the mildest factor known to hold is, TRIES tries in all"
	for (const gives of [60, 100, 200, 235]) {
		for (const at of THRESHOLDS) {
			const s = stage({ ends: evenly(at, gives) });
			const about = `${gives} px given, saved from ${at} down`;
			const answer = s.run({ tightens: true });
			assert.ok(answer, `${about}: ${JSON.stringify(s.steps())}`);
			assertFound(s, answer, (factor) => factor <= at + 1e-9, about);
			assert.ok(answer.factor === FACTOR_LEAST || answer.factor >= at - 0.03 - 1e-9, `${about}: ${answer.factor}`);
			assert.deepEqual([answer.to, s.steps()[0].factor], [2, answer.factor], about);
		}
	}
	// and where the page gives in one step, not evenly: 0.93 is reckoned whatever the page needs
	for (const at of THRESHOLDS.filter((one) => one <= 0.96)) {
		const s = stage({ ends: savedFrom(at) });
		const answer = s.run();
		assertFound(s, answer, (factor) => factor <= at, `saved from ${at} down`);
		assert.ok(answer.factor === FACTOR_LEAST || answer.factor >= at - 0.03 - 1e-9, `saved from ${at} down: ${answer.factor}`);
	}
});

/** Whole numbers drawn by lot, the same at every run: next(most) gives one from 0 to most - 1. */
function lot(seed) {
	let at = seed * 7919;
	return (most) => {
		at = (at * 16807) % 2147483647;
		return at % most;
	};
}

test('a page that holds at one factor and not at a stronger one is never answered a factor it was not seen to hold at', () => {
	// (what gives by lines and by whole px of a table's row need not give more for being smaller: a line kept with the next)
	// (no search tries nothing beside the least factor: where the reckoning says no more than that one, the middle is tried)
	const seen = new Set();
	for (let seed = 1; seed <= 320; seed += 1) {
		const next = lot(seed);
		const saves = new Map(THRESHOLDS.map((factor) => [factor, factor === FACTOR_LEAST || next(2) === 1]));
		const [held, least] = [20 + next(230), 300 + next(690)];
		const s = stage({ ends: ({ factor }) => (saves.get(factor) ? { sheets: 2, held: least, room: 0 } : { sheets: 3, held, room: 0 }) });
		const answer = s.run();
		assertFound(s, answer, (factor) => saves.get(factor), `page ${seed}`);
		assert.equal(s.said[triedOn(s).length + 2], `settle at ${answer.factor}`, 'and it is the one the page is settled with');
		seen.add(triedOn(s).length);
	}
	assert.deepEqual([...seen].sort(), [1, 2, 3], 'searches of every length there is');
});

test('what the tight closing lines give is counted once, a larger space below the block above them with it', () => {
	// breaks.js > tightOf: "the colophon's 11pt, or more where a larger space is shared with it". 150 px held; a space of
	// 40 px stands above the closing lines and comes back with them, all of it but the tight one of 12 goes with the
	// mark: 28 px. 200 wanted, 172 beside those, of the 355 the spaces gave: 0.927. Not counted it would be 0.92,
	// counted twice 0.93.
	const s = stage({ ends: savedFrom(0.99), styles: (node, { foot }) => (node === foot ? { marginBottom: '40px' } : null) });
	const asItIs = asItStands(s);
	assert.equal(s.run().factor, 0.925);
	assert.equal(s.steps()[0].above, 40);
	assert.equal(asItIs.page.includes('margin-bottom'), false);
	// a space of 12 px below that block is no more than the tight one: 172 wanted of 355, 14.67 of both the mark's
	// (0.93; not counted it would be 0.925)
	const small = stage({ ends: savedFrom(0.99), styles: (node, { foot }) => (node === foot ? { marginBottom: '12px' } : null) });
	assert.equal(small.run().factor, 0.93);
});

test('a reckoning is a factor there is, whatever it is given', () => {
	// lastsheet.js > reckon: "Between FACTOR_LEAST and FACTOR_MOST; FACTOR_LEAST where the reckoning is no better"
	const odd = [0, -0, 1, -1, 1e-9, 1e9, Infinity, -Infinity, Number.NaN, undefined, null];
	for (const gain of odd) for (const need of odd) assert.ok(THRESHOLDS.includes(reckon(gain, need)), `${gain}, ${need}: ${reckon(gain, need)}`);
	assert.equal(reckon(Infinity, 100), 0.99, 'spaces that give without end');
	assert.equal(reckon(100, Infinity), FACTOR_LEAST);
});

test('the page is settled afresh from where the first settle started: nothing of that settle is left on it, only the tokens', () => {
	const s = stage({ ends: savedFrom(0.93) });
	s.run();
	const { page, tokens } = s.held.atSettle[0];
	assert.equal(s.held.atSettle.length, 1, 'settled once');
	assert.equal(page.replace(/ style="--pe-gap: [^"]*"/, ''), s.fresh);
	// every token as its own value times the factor, the type and the leadings times a fifth of it
	const own = tokensOf();
	assert.deepEqual(tokens.split('; ').map((entry) => entry.replace(/;$/, '')), GIVING.map((name) => `${name}: calc(${own.get(name)} * ${SPACES.includes(name) ? 0.93 : 0.986})`));
});

test('the factor is a change like any other: the mark takes it back with the rest, and leaving gives the page back to the letter', () => {
	const s = stage({ ends: savedFrom(0.93) });
	s.run();
	assert.equal(s.ledger.size, s.mark + GIVING.length + 2, 'the tokens and what the second settle wrote');
	assert.ok(Array.isArray(s.ledger.since(s.mark)), 'and all of it can be made again for the next count');
	s.ledger.rollback(s.mark);
	assert.equal(s.page(), s.fresh);
	assert.equal(s.html.getAttribute('style'), null);
});

test('a space the page itself sets on its root is what is multiplied, and comes back', () => {
	const s = stage({ ends: savedFrom(0.93) });
	s.html.style.setProperty('--pe-gap', '12px');
	const text = s.html.getAttribute('style');
	s.run();
	assert.match(s.held.atSettle[0].tokens, /--pe-gap: calc\(12px \* 0\.93\);/);
	s.ledger.restore();
	assert.equal(s.html.getAttribute('style'), text);
});

test('where the least factor saves no sheet and the page is not settled afresh all the same, for it is too dear or has a hole left, it is put back at once, and what was tried is said', () => {
	// lastsheet.js, THE CONTRACT: "No better page at FACTOR_LEAST (WHICH PAGE IS BETTER) and the page is settled afresh all the same where the time buys that (SETTLED AFRESH ALL THE SAME); where it buys none the page is put back"; WHERE HOLES
	// ARE LEFT: "What takes the spaces down on no more than a guess is left to the tries against the holes (fewerHoles), which settle the page at those very factors ...: no settle is made in the dark while a hole is left". Nothing is said to
	// wait then: nothing is asked again for them, and nothing is `untried` for want of time
	const cases = [
		['too dear', { measures: DEAR }, [], dear],
		['with a hole left', { wait: true }, [], () => ({})],
		['too dear, and with a hole left', { measures: DEAR, wait: true }, [], dear],
	];
	for (const [name, how, said, says] of cases) {
		for (const end of [THIN, { sheets: 3, held: 5, room: 0 }, { sheets: 4, held: 5, room: 0 }]) {
			const s = stage({ ends: ({ factor }) => (factor < 1 ? end : THIN) });
			const before = asItStands(s);
			assert.equal(s.run(how), null, name);
			assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...said], `${name}: one layout`);
			// (`still`: what the last sheet holds at the least factor, so that a report says by how much the page misses)
			assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: end.held, ...says(s) }], name);
			assertUntouched(s, before, name);
			assert.ok(Array.isArray(s.ledger.since(s.mark)), 'the settle that stands can still be made again');
		}
	}
});

// ---------------------------------------------------------------- settled afresh, and given up

/** Layouts where the page as it stands is saved by the least factor and the page settled afresh is not: `settled()` says which it is. */
function notAfresh(end = THIN) {
	const s = stage({ ends: ({ factor }) => (factor < 1 && !s.held.atSettle.length ? SAVED : factor < 1 ? end : THIN) });
	return s;
}

test('settled afresh and no sheet fewer: the first settle is made again change for change, and the page is as it was', () => {
	for (const end of [THIN, { sheets: 4, held: 20, room: 0 }]) {
		const s = notAfresh(end);
		const before = asItStands(s);
		const notes = s.ledger.since(s.mark).length;
		assert.equal(s.run(), null);
		// (the page is settled once more from the least factor before it is given up: its holes may fall otherwise there)
		assert.deepEqual(s.said, ['last at 1', 'last at 0.85', 'last at 0.93', 'settle at 0.93', 'last at 0.93', 'settle at 0.85', 'last at 0.85'], 'and nothing is measured to put it back');
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: false, why: 'settled afresh it saves no sheet', factor: 0.85 }]);
		assertUntouched(s, before);
		assert.equal(s.ledger.since(s.mark).length, notes, 'its notes stand for the next count');
		s.ledger.rollback(s.mark);
		assert.equal(s.page(), s.fresh);
	}
});

test('settled afresh and not firm: the page is as it was, without a look at an end that does not stand', () => {
	for (const next of [{ ...runOf(), numbered: { firm: false } }, { ...runOf(), numbered: null }, null, undefined]) {
		const s = stage({ ends: savedFrom(0.93) });
		const before = asItStands(s);
		// (undefined would be the stand-in's own run)
		assert.equal(s.run(next === undefined ? { next: {} } : { next }), null);
		// (rounds that ran out may not run out from the least factor, which is tried; steps that numbered
		// nothing failed at a measure, and nothing is tried after that: lastsheet.js > lastSheet, "a measure failed, which is told as that and not as a page that does not end firm, and so does every one after it")
		const numbered = Boolean(next && next.numbered);
		assert.deepEqual(s.said, ['last at 1', 'last at 0.85', 'last at 0.93', 'settle at 0.93', ...(numbered ? ['settle at 0.85'] : [])]);
		assert.deepEqual([s.steps()[0].why, s.steps()[0].factor], numbered ? ['settled afresh it does not end firm', 0.85] : ['a layout failed', 0.93]);
		assertUntouched(s, before);
	}
});

test('settled afresh with a hole for the sheet: over 0.05 of a sheet more left empty and the page is as it was', () => {
	const run = (first, next) => {
		const s = stage({ ends: savedFrom(0.93) });
		const before = asItStands(s);
		const answer = s.run({ first, next });
		if (!answer) assertUntouched(s, before);
		return answer ? answer.to : s.steps();
	};
	const refused = [{ sheets: 3, held: 150, room: 0, saved: false, why: 'it saves a sheet and leaves a hole', factor: 0.85 }];
	assert.equal(run(runOf(0.3), runOf(0.35)), 2);
	assert.deepEqual(run(runOf(0.3), runOf(0.36)), refused);
	assert.deepEqual(run(runOf(), runOf(0.5)), refused, 'half of a sheet empty before a figure');
	assert.equal(run(runOf(0.5, 0.3), runOf(0.5)), 2, 'one hole fewer');
	assert.deepEqual(run(runOf(), runOf(-1, 0.5)), refused, 'a share under nothing hides no hole');
});

/** The factors the page was settled afresh with, in order (1: without one). */
const settledWith = (s) => s.said.filter((what) => what.startsWith('settle at ')).map((what) => Number.parseFloat(what.slice(10)));

test('the page is settled afresh again only where the first factor was milder than the least one and no measure failed: at the least one, and after a hole half way to 1 before it', () => {
	// lastsheet.js, THE CONTRACT: "it is settled once more, at the mildest factor whose look had that sheet back or at FACTOR_LEAST (...), and half way to 1 after a first settle that left a hole (A HOLE AT THE
	// FIRST FACTOR)"; and > lastSheet: "steps that numbered nothing, or a look that failed: a measure failed, which is told as that and not as a page that does not end firm, and so does every one after it"
	// (Half way from 0.93 to 1 is 0.965: 186 half percents of 200, and 193.)
	const unfirm = { ...runOf(), numbered: { firm: false } };
	const failed = { turned: [], holes: null, numbered: null };
	const cases = [
		['no sheet fewer', notAfresh(), {}, [0.93, 0.85]],
		['a hole for the sheet', stage({ ends: savedFrom(0.93) }), { next: runOf(0.5) }, [0.93, 0.965, 0.85]],
		['not firm', stage({ ends: savedFrom(0.93) }), { next: unfirm }, [0.93, 0.85]],
		['the least factor in vain', stage({ ends: savedFrom(0.86) }), { next: runOf(0.5) }, [0.85]],
		['the least factor, not firm', stage({ ends: savedFrom(0.86) }), { next: unfirm }, [0.85]],
		['steps in which a measure failed', stage({ ends: savedFrom(0.93) }), { next: failed }, [0.93]],
		['the look after them fails', stage({ ends: savedFrom(0.93), failsFrom: 4 }), {}, [0.93]],
		['the second time a measure fails in the steps', stage({ ends: savedFrom(0.93) }), { next: [runOf(0.5), failed] }, [0.93, 0.965]],
		['and the third time', stage({ ends: savedFrom(0.93) }), { next: [runOf(0.5), runOf(), failed] }, [0.93, 0.965, 0.85]],
	];
	for (const [name, s, how, settles] of cases) {
		const before = asItStands(s);
		assert.equal(s.run(how), null, name);
		assert.deepEqual(settledWith(s), settles, name);
		assertUntouched(s, before, name);
	}
});

test('a sheet that only the last settle saves: the answer, the step and the page are the least factor\'s, and nothing of the settles before it is left', () => {
	// lastsheet.js, THE CONTRACT: "the page settled AFRESH with the factor written first (so every break mark, every hole
	// closed and every number is the scaled page's own, none left over from the page before)"
	// (the first leaves a hole; the one half way to 1, at 0.965, saves no sheet)
	const third = runOf();
	const s = stage({ ends: savedFrom(0.93) });
	const answer = s.run({ next: [runOf(0.5), runOf(), third] });
	assert.deepEqual(s.said.slice(3), ['settle at 0.93', 'last at 0.93', 'settle at 0.965', 'last at 0.965', 'settle at 0.85', 'last at 0.85']);
	assertSame(answer.run, third);
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: FACTOR_LEAST, from: 3, to: 2 });
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: true, factor: 0.85, type: 0.97, to: 2, tokens: 38 }]);
	assert.equal(s.ledger.size, s.mark + GIVING.length + 2);
	assert.deepEqual(s.held.atSettle.map(({ page }) => page.replace(/ style="--pe-gap: [^"]*"/, '') === s.fresh), [true, true, true], 'each starts from where the first settle of all did');
	assert.match(s.html.style.cssText, /^--pe-gap: calc\(9pt \* 0\.85\); /);
});

test('the price in holes is reckoned from the settle that stood, the first time and the last alike', () => {
	// lastsheet.js > HOLES_SLACK: "the page that saves it may leave no more of its sheets' feet empty than the page before
	// did (...), but for this much, in hundredths of a sheet": five of them
	const factorOf = (first, once, last = null) => {
		const s = stage({ ends: savedFrom(0.93) });
		const before = asItStands(s);
		// (after a first settle that leaves a hole comes one half way to 1, at 0.965, which saves this page no sheet)
		const answer = s.run({ first, next: [once, runOf(), last] });
		if (!answer) assertUntouched(s, before);
		return answer ? answer.factor : null;
	};
	assert.equal(factorOf(runOf(0.3), runOf(0.35)), 0.93);
	assert.equal(factorOf(runOf(0.3), runOf(0.36), runOf(0.35)), 0.85);
	assert.equal(factorOf(runOf(0.3), runOf(0.36), runOf(0.36)), null, 'not from the settle in between: its hole is no page\'s that stood');
	assert.equal(factorOf(runOf(), runOf(0.3), runOf(0.34)), null);
	assert.equal(factorOf(runOf(0.3, 0.3), runOf(0.7), runOf(0.2, 0.2, 0.2)), 0.85, 'the holes of a page are summed');
});

test('the first settle cannot be made again: the page is settled once more from where the settle started, without the factor', () => {
	const s = notAfresh();
	// a redo that stops halfway: the changes it made stand, and the caller has to take them back (ledger.js)
	const halfway = Object.create(s.ledger, { redo: { value: (notes) => s.ledger.redo(notes.slice(0, 4)) && false } });
	const next = runOf();
	const answer = s.run({ ledger: halfway, next });
	assert.deepEqual(s.said.slice(3), ['settle at 0.93', 'last at 0.93', 'settle at 0.85', 'last at 0.85', 'settle at 1']);
	assert.equal(s.held.atSettle[2].page, s.fresh, 'nothing of the half that was made again, and no token');
	assertSame(answer.run, next);
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: 1, from: 3, to: 3 });
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: false, why: 'settled afresh it saves no sheet, and the first settle could not be made again', factor: 0.85 }]);
});

test('a measure that fails, whichever it is, ends in no sheet saved and the page as it was', () => {
	const said = [];
	for (let failsFrom = 1; failsFrom <= 4; failsFrom += 1) {
		const s = stage({ ends: savedFrom(0.93), failsFrom });
		const before = asItStands(s);
		// (once a measure has failed the settle's steps number nothing either: settle.js)
		assert.equal(s.run({ next: failsFrom <= 3 ? { turned: [], holes: null, numbered: null } : runOf() }), null, `the ${failsFrom}. measure`);
		assertUntouched(s, before);
		said.push(s.said.length);
	}
	// (the third is the reckoned factor's try: no settle follows a layout that failed)
	assert.deepEqual(said, [1, 2, 3, 5], 'all four were reached');
	// the look at a picture drawn smaller, and the least factor after a picture that saved nothing
	for (const [failsFrom, from] of [[2, 400], [3, 0]]) {
		const s = stage({ ends: pictureFrom(from), picture: 500, failsFrom });
		const before = asItStands(s);
		assert.equal(s.run({ more: runOf() }), null, `with a picture, the ${failsFrom}. measure`);
		assert.equal(s.said.length, 4);
		assertUntouched(s, before);
	}
});

test('what throws inside a step goes through to the settle, which takes the page back to its mark', () => {
	for (const throws of ['settle', 'more']) {
		const s = throws === 'more' ? stage({ ends: pictureFrom(400), picture: 500 }) : stage({ ends: savedFrom(0.93) });
		assert.throws(() => s.run({ more: throws === 'more' ? runOf() : undefined, throws }), /broke/);
		s.ledger.rollback(s.mark);
		assert.equal(s.page(), s.fresh);
	}
});

// ---------------------------------------------------------------- the spaces with the list of addresses in columns

/** Layouts where the third sheet is saved from the factor `at` down, and with the list of addresses in columns only. */
const together = (at) => ({ factor, columns }) => (columns > 1 && factor <= at ? SAVED : THIN);

/**
 * A list of 200 px, 100 lower in two columns: less than what THIN wants of it (135.33 px beside the closing lines, and 1.2 times 100 are 120), so it is not
 * tried by itself. The spaces with it have 160 px less 114.67 to give, of the 343 less 114.67 that they gave: 1 - 0.15 * 45.33 / 228.33 is 0.97.
 */
const BESIDE = Object.freeze({ may: 2, high: 200 });

/** A run in which a piece was turned to a landscape sheet. */
const TURNED = Object.freeze({ ...runOf(), turned: ['#part/table[1]'] });

/** A page as the settle's steps are handed it (s.held.atSettle), without the tokens on its root: those are told apart. */
const bare = (page) => page.replace(/ style="--pe-gap: [^"]*"/, '');

/** The page a stage's first settle started from with its list set in `columns` columns, as a settle afresh is handed it but for the tokens. */
const freshIn = (s, columns) => s.fresh.replace(' data-pe-end-may=', ` data-pe-end-cols="${columns}" data-pe-end-may=`);

/** A page without what the stand-in for the settle's steps writes. */
const unsettled = (page) => page.replace(/ data-pe-second="[^"]*"/, '').replace(' data-pe-tight=""', '').replace('<span data-pe-gen="">Made by the second settle.</span>', '');

test('where neither the list nor the spaces save the sheet by themselves the two together do: the spaces are asked for once more with the list in columns, and the page settled afresh with both stands', () => {
	// lastsheet.js, THE LIST AND THE SPACES TOGETHER: "what the columns give, the spaces need not, and a sheet comes back that neither brings back alone ...
	// The list is written again wherever the page is taken back (the tries, the settle afresh), and it is in the answer and in the step"
	// 130 px are over. The closing lines give 14.67 of them, the list in its columns 100 (200 px in two, 150 in three), the spaces 100 at the least: the
	// list by itself leaves 15.33, and so do the spaces. With both 140 are wanted less 114.67, so 25.33 of the 100 the spaces gave: 1 - 0.15 * 0.2533
	// is 0.962, and at 0.96 they give 26.67.
	const sizes = [[2, 200], [3, 150]];
	// (with the time to settle the page from the spaces alone, which leaves 15.33 px as the look says, and without)
	for (const [may, high, [how, dark]] of sizes.flatMap(([may, high]) => TIMES.map((time) => [may, high, time]))) {
		const s = stage({ ends: moving({ over: 130, gives: 100, list: 100 }), list: { may, high } });
		const next = runOf();
		const answer = s.run({ more: runOf(), next, tightens: true, ...how });
		const set = `, list in ${may}`;
		assert.deepEqual(s.said, [
			'last at 1', `more${set}`, `last at 1${set}`, 'last at 0.85', ...dark, `last at 0.85${set}`, `last at 0.96${set}`, `settle at 0.96${set}`, `last at 0.96${set}`,
		], 'the list by itself, the spaces by themselves, then the two');
		assertSame(answer.run, next, 'the run of the settle that stands');
		assert.deepEqual({ ...answer, run: null }, { run: null, factor: 0.96, list: may, from: 3, to: 2 });
		// (the list under `tried` is the try by itself that was taken back, the one beside the factor stands. `afresh` is no word of it: a look had vouched for this one)
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 130, room: 0, tried: { list: may }, saved: true, factor: 0.96, type: 0.992, list: may, to: 2, tokens: 38 }]);
		// the settle is handed the page as the first one was, with the list in columns and the tokens at the factor: nothing of a try, nothing of the settles before
		assert.equal(s.held.atSettle.length, 1 + dark.length / 2, 'settled once with the list so');
		const { page, tokens } = s.held.atSettle.at(-1);
		assert.deepEqual([bare(page), tokens], [freshIn(s, may), tokensAt(0.96)]);
		// what stands is that page with what the settle wrote on it, and a change of the ledger for each of them
		assert.equal(unsettled(s.page()), page);
		assert.deepEqual([s.list.getAttribute('data-pe-end-cols'), s.html.style.cssText], [String(may), tokensAt(0.96)]);
		assert.equal(s.ledger.size, s.mark + GIVING.length + 1 + 3, 'the tokens, the list, and the three things the settle wrote');
		// it can be made again from its notes, for the next count
		const [stands, notes] = [s.page(), s.ledger.since(s.mark)];
		s.ledger.rollback(s.mark);
		assert.equal(s.page(), s.fresh);
		assert.equal(s.ledger.redo(notes), true);
		assert.equal(s.page(), stands);
	}
});

test('what the list\'s columns give is taken off what is wanted and is no gain of the spaces: pages that differ in nothing but their list get each its own factor', () => {
	// lastsheet.js > lastSheet: "what the tight colophon gave, or the list in its columns, is no gain of the spaces either: it is given at any factor,
	// so it counts against the need". 150 px are over, the closing lines give 14.67, the spaces 100 at the least, which leaves 35.33 by themselves.
	// 160 are wanted, the 10 to spare with them: less 14.67 and what the columns give, of the 100. [columns, px in one, the factor]:
	const cases = [
		[2, 120, 0.87], // 60 of the list, 85.33 wanted: 0.872. (Not taken off: the least factor. As a gain of the spaces 0.92, which does not hold, then 0.885)
		[2, 140, 0.885], // 70, 75.33: 0.887
		[2, 160, 0.9], // 80, 65.33: 0.902
		[2, 200, 0.93], // 100, 45.33: 0.932
		[2, 220, 0.945], // 110, 35.33: 0.947
		[3, 150, 0.93], // 100
		[4, 144, 0.94], // 108, 37.33: 0.944
	];
	for (const [may, high, factor, [how, dark]] of cases.flatMap((one) => TIMES.map((time) => [...one, time]))) {
		const s = stage({ ends: moving({ over: 150, gives: 100, list: high * (1 - 1 / may) }), list: { may, high } });
		const { run, ...answer } = s.run({ more: runOf(), tightens: true, ...how });
		const about = `${high} px in ${may} columns`;
		assert.deepEqual(answer, { factor, list: may, from: 3, to: 2 }, about);
		assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...dark, ...['last at 0.85', `last at ${factor}`, `settle at ${factor}`, `last at ${factor}`].map((what) => `${what}, list in ${may}`)], `${about}: the reckoned factor holds at once`);
		assert.equal('tried' in s.steps()[0], false, `${about}: too low to be tried by itself, and so not told as tried`);
	}
});

test('where it is the slack alone that asks for the least factor with the list, the factor reckoned without it is tried, and answered where it holds', () => {
	// lastsheet.js > lastSheet: "Where it is the slack alone that asks for the least factor, the factor reckoned without it is tried: the try says whether it holds."
	// (the page is too dear to be settled afresh from the spaces alone, which save nothing: what is asked of the two together is seen by itself)
	const page = (over, ends = moving({ over, gives: 100, list: 100 })) => stage({ ends, list: BESIDE });
	const asked = { tightens: true, measures: DEAR };
	const set = (...said) => ['last at 1', 'last at 0.85', ...said.map((what) => `${what}, list in 2`)];
	// 200 px over: 210 less 114.67 is 95.33 of 100: 0.857, no better than the least one; without the 10 to spare 85.33: 0.872, and at 0.87 the spaces give 86.67
	const holds = page(200);
	assert.equal(holds.run(asked).factor, 0.87);
	assert.deepEqual(holds.said, set('last at 0.85', 'last at 0.87', 'settle at 0.87', 'last at 0.87'));
	// where it does not hold (a page that gives by lines, not evenly), the least one stays: the middle of the two is not two hundredths from it
	const by = moving({ over: 200, gives: 100, list: 100 });
	const not = page(200, (now) => (now.factor === 0.87 ? THIN : by(now)));
	assert.equal(not.run(asked).factor, 0.85);
	assert.deepEqual(not.said, set('last at 0.85', 'last at 0.87', 'settle at 0.85', 'last at 0.85'));
	// 203 px over: 88.33 without the 10, 0.8675: no better than the least one either. Then the middle between that and the mildest is tried, 0.92, and the one between those two, 0.885; neither holds
	const least = page(203);
	assert.equal(least.run(asked).factor, 0.85);
	assert.deepEqual(least.said, set('last at 0.85', 'last at 0.92', 'last at 0.885', 'settle at 0.85', 'last at 0.85'));
});

test('whatever factor the last sheet needs with the list in its columns, the answer saves it, is at most three hundredths stronger, or the least one', () => {
	// (as for the spaces by themselves: the reckoned factor, then middles, three tries in all. The list gives 115 px, so the spaces never save the sheet without it, and the page is too dear to be settled
	// afresh from them all the same)
	for (const gives of [60, 100, 115]) {
		for (const at of THRESHOLDS) {
			const s = stage({ ends: evenly(at, gives, 115), list: { may: 2, high: 230 } });
			const about = `${gives} px given, saved from ${at} down`;
			const answer = s.run({ tightens: true, measures: DEAR });
			assert.ok(answer, `${about}: ${JSON.stringify(s.steps())}`);
			assertFound(s, answer, (factor) => factor <= at + 1e-9, about, ', list in 2');
			assert.ok(answer.factor === FACTOR_LEAST || answer.factor >= at - 0.03 - 1e-9, `${about}: ${answer.factor}`);
			assert.deepEqual([answer.to, answer.list, s.steps()[0].factor, s.steps()[0].list], [2, 2, answer.factor, 2], about);
			assert.deepEqual(triedOn(s), [], `${about}: by themselves the spaces are tried at the least factor alone`);
		}
	}
	// where the page gives in one step 0.97 is reckoned whatever it needs, and then the middles: worked out in half percents, 170 to 194
	const cases = [
		[0.97, [0.97], 0.97],
		[0.95, [0.97, 0.91, 0.94], 0.94], // 182 holds; between it and 194 is 188
		[0.9, [0.97, 0.91, 0.88], 0.88], // 182 does not; between 170 and it is 176
		[0.86, [0.97, 0.91, 0.88], 0.85],
	];
	for (const [at, tried, factor] of cases) {
		const s = stage({ ends: together(at), list: BESIDE });
		assert.equal(s.run({ measures: DEAR }).factor, factor, `saved from ${at} down`);
		assert.deepEqual(triedOn(s, ', list in 2'), tried, `saved from ${at} down`);
	}
});

test('settled afresh with the list in columns and the sheet not kept, the page is settled once more from the least factor with the list in columns again, and nothing of the settle in between is left', () => {
	const second = runOf();
	const s = stage({ ends: together(0.97), list: BESIDE });
	const answer = s.run({ next: [runOf(0.5), second], measures: DEAR });
	assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...['last at 0.85', 'last at 0.97', 'settle at 0.97', 'last at 0.97', 'settle at 0.85', 'last at 0.85'].map((what) => `${what}, list in 2`)]);
	assertSame(answer.run, second);
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: FACTOR_LEAST, list: 2, from: 3, to: 2 });
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: true, factor: 0.85, type: 0.97, list: 2, to: 2, tokens: 38 }]);
	assert.deepEqual(s.held.atSettle.map(({ page, tokens }) => [bare(page), tokens]), [0.97, 0.85].map((factor) => [freshIn(s, 2), tokensAt(factor)]), 'both start from where the first settle of all did, with the list in columns');
	assert.equal(s.ledger.size, s.mark + GIVING.length + 1 + 2);
});

test('however the spaces with the list end in vain, the page is as it was, nothing is measured after a measure that failed, and the step tells the reason under `both`, beside what came of the spaces by themselves', () => {
	// lastsheet.js, THE CONTRACT: "The `why` is what came of the spaces by themselves; `both: { why, factor, still }` beside it is what came of the spaces with the list in columns"
	const saved = together(0.97);
	/** Saved as it stands, and not once it is settled afresh. */
	const notAfreshIn = (s) => (now) => (s().foot.hasAttribute('data-pe-second') ? THIN : saved(now));
	const [tried, first, look, second, last] = ['last at 0.97', 'settle at 0.97', 'last at 0.97', 'settle at 0.85', 'last at 0.85'];
	const cases = [
		// (`still`: what the last sheet holds at the least factor with the list in columns, not without: by how much the page misses)
		['the least factor saves no sheet', { ends: ({ columns, factor }) => (columns > 1 && factor < 1 ? { ...THIN, held: 70.4 } : THIN) }, {}, [], { why: 'the least factor saves no sheet', factor: 0.85, still: 70 }],
		['nor does it with a sheet more', { ends: ({ columns, factor }) => (columns > 1 && factor < 1 ? { sheets: 4, held: 20, room: 0 } : THIN) }, {}, [], { why: 'the least factor saves no sheet', factor: 0.85, still: 20 }],
		['the least factor\'s layout fails', { ends: saved, failsFrom: 3 }, {}, [], { why: 'a layout failed', factor: 0.85 }],
		// (lastsheet.js > lastSheet: "the factor `why` is said of: the last one settled afresh, or the one of a look that failed")
		['the reckoned factor\'s layout fails', { ends: saved, failsFrom: 4 }, {}, [tried], { why: 'a layout failed', factor: 0.97 }],
		['settled afresh it saves no sheet, from neither factor', { afresh: true }, {}, [tried, first, look, second, last], { why: 'settled afresh it saves no sheet', factor: 0.85 }],
		['it leaves a hole', { ends: saved }, { next: runOf(0.5) }, [tried, first, look, second, last], { why: 'it saves a sheet and leaves a hole', factor: 0.85 }],
		['it turns a piece', { ends: saved }, { next: TURNED }, [tried, first, look, second, last], { why: 'it saves a sheet and turns a piece the page had not turned', factor: 0.85 }],
		['it does not end firm', { ends: saved }, { next: UNSETTLED }, [tried, first, second], { why: 'settled afresh it does not end firm', factor: 0.85 }],
		// (a measure that fails "is told as that and not as a page that does not end firm": lastsheet.js > lastSheet)
		['a measure fails in the settle\'s steps', { ends: saved }, { next: UNMEASURED }, [tried, first], { why: 'a layout failed', factor: 0.97 }],
		['no run at all', { ends: saved }, { next: null }, [tried, first], { why: 'a layout failed', factor: 0.97 }],
		['the look after the settle fails', { ends: saved, failsFrom: 5 }, {}, [tried, first, look], { why: 'a layout failed', factor: 0.97 }],
		['a measure fails in the second settle', { ends: saved }, { next: [runOf(0.5), UNMEASURED] }, [tried, first, look, second], { why: 'a layout failed', factor: 0.85 }],
	];
	for (const [name, { afresh, ...own }, { next = runOf() }, said, both] of cases) {
		// (where the time buys it the page is settled afresh from the spaces alone first, all the same and in vain; the settles with the list are then those a look vouches for, or none)
		for (const [how, dark, says] of TIMES) {
			const s = stage({ ...own, ...(afresh ? { ends: notAfreshIn(() => s) } : {}), ...(own.failsFrom ? { failsFrom: own.failsFrom + dark.length / 2 } : {}), list: BESIDE });
			const before = asItStands(s);
			const notes = s.ledger.since(s.mark).length;
			assert.equal(s.run({ ...how, next: past(dark, next) }), null, name);
			assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...dark, 'last at 0.85, list in 2', ...said.map((what) => `${what}, list in 2`)], name);
			const dearly = !dark.length && both.why === 'the least factor saves no sheet' ? says(s) : {};
			assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 150, ...says(s), both: { ...both, ...dearly } }], name);
			assertUntouched(s, before, name);
			assert.equal(s.ledger.since(s.mark).length, notes, `${name}: its notes stand for the next count`);
		}
	}
});

test('a sheet that turns a piece the page had not turned is not saved, by the spaces alone or with the list: such a page is another one', () => {
	// lastsheet.js > lastSheet: "the page that stood had turned nothing, or it would not be asked: one that turns a piece is another page"
	const why = 'it saves a sheet and turns a piece the page had not turned';
	const both = { why: 'the least factor saves no sheet', factor: 0.85, still: 150, both: { why, factor: 0.85 } };
	const cases = [
		[{ ends: savedFrom(0.93) }, {}, [], () => ({ why, factor: 0.85 })],
		...TIMES.map(([how, dark, says]) => [{ ends: together(0.97), list: BESIDE }, how, dark, (s) => ({ ...both, ...says(s) })]),
	];
	for (const [own, how, dark, says] of cases) {
		// (landscape.js gives a list; a number counts as well)
		for (const turned of [['#part/table[1]'], 1]) {
			const s = stage(own);
			const before = asItStands(s);
			assert.equal(s.run({ ...how, next: past(dark, { ...runOf(), turned }) }), null);
			assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: false, ...says(s) }]);
			assertUntouched(s, before);
			// and where the least factor turns none, that page is the answer
			const second = stage(own).run({ ...how, next: past(dark, [{ ...runOf(), turned }, runOf()]) });
			assert.deepEqual([second.factor, second.to], [0.85, 2]);
		}
		assert.deepEqual([[], 0, false, null].map((turned) => stage(own).run({ ...how, next: past(dark, { ...runOf(), turned }) }).to), [2, 2, 2, 2], 'nothing turned, however it is said');
	}
	// so it is of a page settled afresh in the dark: 0.92 turns a piece, and 0.85, which turns none, stands
	const s = stage({ ends: (now) => (now.factor < 1 && s.held.atSettle.length ? SAVED : THIN) });
	const { run, ...answer } = s.run({ next: [TURNED, runOf()] });
	assert.deepEqual([answer, s.steps()[0].afresh], [{ factor: 0.85, from: 3, to: 2 }, true]);
});

test('the price in holes is reckoned with the list in columns as without it: from the settle that stood, the first and the second time alike', () => {
	// lastsheet.js > HOLES_SLACK: 0.05 of a sheet
	for (const [how, dark] of TIMES) {
		const factorOf = (first, ...next) => {
			const s = stage({ ends: together(0.97), list: BESIDE });
			const before = asItStands(s);
			const answer = s.run({ ...how, first, next: past(dark, next) });
			if (!answer) assertUntouched(s, before);
			return answer ? answer.factor : null;
		};
		assert.equal(factorOf(runOf(0.3), runOf(0.35)), 0.97);
		assert.equal(factorOf(runOf(0.3), runOf(0.36), runOf(0.35)), 0.85);
		assert.equal(factorOf(runOf(0.3), runOf(0.36), runOf(0.36)), null);
		assert.equal(factorOf(runOf(0.5, 0.3), runOf(0.5)), 0.97, 'one hole fewer');
	}
});

test('the first settle cannot be made again after the spaces with the list were settled in vain: the page is settled once more as it was first, the list in one column, and the step says it under `both`', () => {
	const make = () => {
		const s = stage({ ends: ({ factor, columns }) => (s.foot.hasAttribute('data-pe-second') ? THIN : together(0.97)({ factor, columns })), list: BESIDE });
		return s;
	};
	const next = runOf();
	const cannot = 'settled afresh it saves no sheet, and the first settle could not be made again';
	const s = make();
	const cost = dear(s); // (of the page as it was asked: the settle at the end writes an element more)
	const answer = s.run({ ledger: halfRedo(s, 1), next, measures: DEAR });
	assert.deepEqual(s.said.slice(2), [...['last at 0.85', 'last at 0.97', 'settle at 0.97', 'last at 0.97', 'settle at 0.85', 'last at 0.85'].map((what) => `${what}, list in 2`), 'settle at 1']);
	assert.equal(s.held.atSettle[2].page, s.fresh, 'nothing of the half that was made again, no token, and the list in one column');
	assertSame(answer.run, next);
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: 1, from: 3, to: 3 }, 'and no word of a list: none stands in columns');
	const told = { sheets: 3, held: 150, room: 0, saved: false, factor: 0.85 };
	assert.deepEqual(s.steps(), [{ ...told, why: 'the least factor saves no sheet', still: 150, ...cost, both: { why: cannot, factor: 0.85 } }]);
	// where the page is settled afresh from the spaces alone all the same it is they that cannot be taken back from, and the list is not asked: the reason stands in the settle that stood's place
	const dark = make();
	const { run, ...again } = dark.run({ ledger: halfRedo(dark, 1), next });
	assertSame(run, next);
	assert.deepEqual(again, { factor: 1, from: 3, to: 3 });
	assert.deepEqual(dark.said, ['last at 1', 'last at 0.85', ...DARK, 'settle at 1']);
	assert.equal(dark.held.atSettle[2].page, dark.fresh);
	assert.deepEqual(dark.steps(), [{ ...told, why: cannot }]);
});

test('after the spaces by themselves were settled afresh in vain the settle that stood is made again, and the spaces with the list start from it; a settle that cannot be made again is the end of the asking', () => {
	// lastsheet.js > lastSheet: "the page stands as it stood: the next way starts from it"
	const page = () => {
		const seen = [];
		const s = stage({ list: BESIDE, ends: ({ factor, columns }) => {
			seen.push(s.page());
			// saved from 0.93 down as it stands, whatever the list; settled afresh only with the list in columns
			return factor <= 0.93 && (columns > 1 || !s.foot.hasAttribute('data-pe-second')) ? SAVED : THIN;
		} });
		return { s, seen };
	};
	const { s, seen } = page();
	const before = asItStands(s);
	const answer = s.run();
	const alone = ['last at 1', 'last at 0.85', 'last at 0.93', 'settle at 0.93', 'last at 0.93', 'settle at 0.85', 'last at 0.85'];
	// (0.97 is reckoned and does not hold, 0.91 does, 0.94 not)
	assert.deepEqual(s.said, [...alone, ...['last at 0.85', 'last at 0.97', 'last at 0.91', 'last at 0.94', 'settle at 0.91', 'last at 0.91'].map((what) => `${what}, list in 2`)]);
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: 0.91, list: 2, from: 3, to: 2 });
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: true, factor: 0.91, type: 0.982, list: 2, to: 2, tokens: 38 }], 'one step, and it is that of the sheet saved');
	// the sixth layout to the ninth are the tries with the list: each on the page of the settle that stood, but for the tokens, the list and the closing lines
	const tries = seen.slice(5, 9).map((one) => bare(one).replace(' data-pe-end-cols="2"', '').replace(' data-pe-tight=""', ''));
	assert.deepEqual(tries.map((one) => one === before.page), [true, true, true, true]);
	// (in vain both ways: both are told)
	const vain = stage({ list: BESIDE, ends: ({ factor }) => (factor <= 0.93 && !vain.foot.hasAttribute('data-pe-second') ? SAVED : THIN) });
	const asItWas = asItStands(vain);
	assert.equal(vain.run(), null);
	const why = { why: 'settled afresh it saves no sheet', factor: 0.85 };
	assert.deepEqual(vain.steps(), [{ sheets: 3, held: 150, room: 0, saved: false, ...why, both: why }]);
	assert.equal(vain.held.atSettle.length, 4);
	assertUntouched(vain, asItWas);
	// where the settle that stood cannot be made again after the spaces by themselves, the page is settled as it was first and nothing more is asked
	const lost = page().s;
	assert.deepEqual([lost.run({ ledger: halfRedo(lost, 1) }).factor, lost.said], [1, [...alone, 'settle at 1']]);
	assert.deepEqual(lost.steps(), [{ sheets: 3, held: 150, room: 0, saved: false, why: 'settled afresh it saves no sheet, and the first settle could not be made again', factor: 0.85 }]);
});

test('a sheet that the spaces alone save keeps its list in one column, whatever the two together would do at a milder factor', () => {
	// lastsheet.js, THE LIST AND THE SPACES TOGETHER: "It comes last because it changes the most: a page that its spaces alone save keeps its list in one column"
	// 100 px over: 95.33 of the 100 that the spaces give, 0.857; without the 10 to spare 0.872. With 100 px of the list none would be left to give
	const s = stage({ ends: moving({ over: 100, gives: 100, list: 100 }), list: BESIDE });
	const answer = s.run({ tightens: true });
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: 0.87, from: 3, to: 2 });
	assert.deepEqual(s.said, ['last at 1', 'last at 0.85', 'last at 0.87', 'settle at 0.87', 'last at 0.87']);
	assert.equal(s.list.hasAttribute('data-pe-end-cols'), false);
	assert.equal('list' in s.steps()[0], false);
});

test('what the list\'s columns give counts in what the sheets before could give: a sheet that is more than the spaces could save by themselves is asked for with the list alone, and one that is more with it too is not asked for', () => {
	// lastsheet.js > SAVE_MOST: 130 px a sheet, held against what is wanted less what the closing lines give, and the list's columns. One sheet before the last:
	const page = (over, gives, high) => stage({ ends: moving({ over, gives, list: high / 2, sheets: 2 }), list: { may: 2, high } });
	const beyond = { why: 'more than the sheets before could give', need: 210 };
	// 200 px over: 210 less 14.67 are more than 130, and 100 px of the list bring them to 95.33. The spaces give 100: without the 10 to spare 0.87 holds
	const saved = page(200, 100, 200);
	const { run, ...answer } = saved.run({ tightens: true });
	assert.deepEqual(answer, { factor: 0.87, list: 2, from: 2, to: 1 });
	assert.deepEqual(saved.said, ['last at 1', 'last at 0.85, list in 2', 'last at 0.87, list in 2', 'settle at 0.87, list in 2', 'last at 0.87, list in 2'], 'the spaces are not tried by themselves');
	assert.deepEqual(saved.steps(), [{ sheets: 2, held: 200, room: 0, saved: true, factor: 0.87, type: 0.974, list: 2, to: 1, tokens: 38 }]);
	// they give 60: 25.33 are left over, and the step tells both, what is wanted at the top
	for (const [how, dark, says] of TIMES) {
		const vain = page(200, 60, 200);
		const before = asItStands(vain);
		assert.equal(vain.run({ tightens: true, ...how }), null);
		// (the settles all the same are the list's then: the spaces by themselves have had none)
		assert.deepEqual(vain.said, ['last at 1', 'last at 0.85, list in 2', ...(dark.length ? inTheDark(', list in 2') : [])]);
		assert.deepEqual(vain.steps(), [{ sheets: 2, held: 200, room: 0, saved: false, ...beyond, both: { why: 'the least factor saves no sheet', factor: 0.85, still: 25, ...says(vain, 2) } }]);
		assertUntouched(vain, before);
	}
	// a list of 120 px gives 60: 135.33 are more than the sheet could give, and no layout is spent on it
	const more = page(200, 1000, 120);
	assert.equal(more.run({ more: runOf() }), null);
	assert.deepEqual([more.said, more.steps()], [['last at 1'], [{ sheets: 2, held: 200, room: 0, saved: false, ...beyond }]], 'nothing of a second way');
});

test('the gate of the spaces with the list stands at 130 px a sheet to the hundredth: 250 px wanted of one sheet before are asked for with a list of 240 px, not with one a hair lower', () => {
	// (the closing lines are tight already and give nothing; the last sheet holds 240 px. In three columns the same is given by 180 px. The page is too dear to be settled afresh where the look saves nothing: the looks alone are said)
	const asked = (sheets, may, high) => {
		const s = stage({ tight: true, ends: () => ({ sheets, held: 240, room: 0 }), list: { may, high } });
		s.run({ measures: DEAR });
		return s.said.filter((what) => what !== 'last at 1');
	};
	const [alone, both] = ['last at 0.85', 'last at 0.85, list in 2'];
	assert.deepEqual([asked(2, 2, 240), asked(2, 2, 239.98)], [[both], []]);
	assert.deepEqual([asked(2, 3, 180), asked(2, 3, 179.97)], [['last at 0.85, list in 3'], []]);
	assert.deepEqual([asked(2, 2, 600)], [[both]], 'more than is wanted');
	// and by themselves they are asked for 260 px of two sheets before, with a list or without
	assert.deepEqual(asked(3, 2, 1), [alone, both]);
	const wide = (over) => {
		const s = stage({ tight: true, ends: () => ({ sheets: 3, held: 240, room: 0 }), list: { may: 2, high: 20 }, styles: (node, { end }) => (node === end ? { marginTop: `${over - 240}px` } : null) });
		s.run({ measures: DEAR });
		return s.said.filter((what) => what !== 'last at 1');
	};
	// (250 px and 10 to spare are the 260; a px more is the list's, which gives 10; 11 px more are nobody's)
	assert.deepEqual([wide(250), wide(251), wide(260), wide(261)], [[alone, both], [both], [both], []]);
});

test('the spaces are not asked for with a list where there is none to set in columns, where the spaces may not give, or where nothing is tried at all: and then the step has no word of `both`', () => {
	const asked = (s, how = {}) => {
		s.run(how);
		return [s.said.some((what) => /list in/.test(what)), s.steps().some((step) => 'both' in step)];
	};
	const make = (own = {}) => stage({ ends: () => THIN, list: BESIDE, ...own });
	assert.deepEqual(asked(make()), [true, true], 'the page they are asked on');
	const listed = (list) => make({ list: list && { ...BESIDE, ...list } });
	const pages = {
		'no list': listed(null),
		'a list that says nothing of columns': listed({ may: null }),
		'a list that may stand in one column': listed({ may: 1 }),
		'a list that stands in columns, as its maker made it': listed({ may: null, columns: 2 }),
		'a list that says both': listed({ may: 2, columns: 2 }),
		'a list that draws no box': listed({ high: [] }),
		'no tokens': make({ tokens: new Map() }),
		'no logbook': make({ logbook: false }),
		'too heavy': weighing(make(), 40001),
		'a last sheet behind a break': make({ styles: (node, { end }) => (node === end ? { breakBefore: 'page' } : null) }),
		'a last sheet that is full enough': make({ ends: () => ({ ...THIN, held: 251 }) }),
	};
	for (const [name, s] of Object.entries(pages)) assert.deepEqual(asked(s), [false, false], name);
	assert.deepEqual(asked(make(), { turned: ['#part/table[1]'] }), [false, false], 'a piece on a landscape sheet');
	assert.deepEqual(asked(make(), { spaces: false, more: runOf() }), [false, false], 'the spaces have given');
	assert.deepEqual(asked(weighing(make(), 40000)), [true, true], 'an element fewer');
});

test('a measure that failed while the list or a picture was tried by itself, whatever it was, and the spaces are not asked for with the list', () => {
	// lastsheet.js, THE LIST AND THE SPACES TOGETHER: "Not after a measure that failed while the list or a picture was tried". Three of them: no run at all, steps
	// that numbered nothing, a look that failed. (settle.js's measures all fail after one that did; here the ones after it do not, so that it is seen that they are not asked)
	const list = ['more, list in 2', 'last at 1, list in 2'];
	const picture = ['more, picture 560', 'last at 1, picture 560'];
	const pages = [
		['the list', { list: LONG }, list],
		// (a list too low to be tried by itself: the picture's try is the only one)
		['a picture', { list: BESIDE, picture: 700 }, picture],
	];
	for (const [name, own, lines] of pages) {
		const run = (how, more = {}) => {
			const s = stage({ ends: () => THIN, ...own, ...more });
			const before = asItStands(s);
			assert.equal(s.run(how), null);
			assertUntouched(s, before);
			return [s.said, 'both' in s.steps()[0]];
		};
		// (settled afresh all the same, where the time buys it: from the spaces alone)
		for (const [how, dark] of TIMES) {
			assert.deepEqual(run({ more: runOf(), ...how }), [['last at 1', ...lines, 'last at 0.85', ...dark, 'last at 0.85, list in 2'], true], `${name}: with none that failed they are`);
			assert.deepEqual(run({ more: null, ...how }), [['last at 1', lines[0], 'last at 0.85', ...dark], false], `${name}: no run`);
			assert.deepEqual(run({ more: UNMEASURED, ...how }), [['last at 1', lines[0], 'last at 0.85', ...dark], false], `${name}: steps that numbered nothing`);
			assert.deepEqual(run({ more: runOf(), ...how }, { failsOn: 2 }), [['last at 1', ...lines, 'last at 0.85', ...dark], false], `${name}: the look after them`);
		}
	}
	// nor where the spaces by themselves are more than the sheets could give and those with the list are not: the measure that failed is the reason told
	const s = stage({ ends: () => ({ ...THIN, sheets: 2 }), list: BESIDE, picture: 700 });
	assert.equal(s.run({ more: UNMEASURED }), null);
	assert.deepEqual(s.said, ['last at 1', 'more, picture 560']);
	assert.deepEqual(s.steps(), [{ sheets: 2, held: 150, room: 0, tried: { picture: s.log.el(s.pic), scale: 0.8 }, saved: false, why: 'a layout failed', need: 160 }]);
});

test('a measure that fails while the spaces are tried by themselves ends the asking: nothing is measured after it, the list is not set in columns, and the step has no word of `both`', () => {
	// lastsheet.js > lastSheet: "a measure that failed: so does every one after it"; "the next way starts from it. None after a measure that failed."
	// (Here the measures after it would not fail, and the spaces with the list would save the sheet: they are not asked.) Saved from 0.9 down: 0.93, 0.89 and 0.91 are tried.
	// Past a first settle that leaves a hole the next is made half way from 0.89 to 1, at 0.945: 178 half percents of 200, and 189)
	const looks = ['last at 1', 'last at 0.85', 'last at 0.93', 'last at 0.89', 'last at 0.91'];
	const all = [...looks, 'settle at 0.89', 'last at 0.89', 'settle at 0.945', 'last at 0.945', 'settle at 0.85', 'last at 0.85'];
	const cases = [
		['the layout at the least factor', 2, {}, 2],
		['at the reckoned one', 3, {}, 3],
		['at a middle', 4, {}, 4],
		['at the next', 5, {}, 5],
		['a measure in the steps of the first settle', null, { next: UNMEASURED }, 6],
		['the look after it', 6, {}, 7],
		['a measure in the steps of the second', null, { next: [runOf(0.5), UNMEASURED, runOf()] }, 8],
		['the look after that', 7, { next: [runOf(0.5), runOf(), runOf()] }, 9],
		['a measure in the steps of the third', null, { next: [runOf(0.5), runOf(), UNMEASURED] }, 10],
		['the look after that one', 8, { next: [runOf(0.5), runOf(), runOf()] }, 11],
	];
	for (const [name, failsOn, how, until] of cases) {
		const s = stage({ ends: savedFrom(0.9), list: BESIDE, failsOn });
		const before = asItStands(s);
		assert.equal(s.run(how), null, name);
		assert.deepEqual(s.said, all.slice(0, until), name);
		assert.equal('both' in s.steps()[0], false, name);
		assertUntouched(s, before, name);
	}
});

test('without the step that asks the holes and the numbers again no list is tried by itself, and the spaces are asked for with it all the same', () => {
	const make = () => stage({ ends: ({ columns, factor }) => (columns > 1 && factor < 1 ? SAVED : THIN), list: LONG });
	const { run, ...answer } = make().run({ more: runOf() });
	assert.deepEqual(answer, { factor: 0.99, list: 2, from: 3, to: 2 }, 'with it, after a try in vain (200 px of the list are more than is wanted: the mildest factor there is)');
	for (const [how, dark] of TIMES) {
		const s = make();
		assert.deepEqual({ ...s.run(how), run: null }, { run: null, ...answer });
		assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...dark, ...['last at 0.85', 'last at 0.99', 'settle at 0.99', 'last at 0.99'].map((what) => `${what}, list in 2`)]);
		assert.equal('tried' in s.steps()[0], false, 'and nothing is told as tried by itself');
	}
});

test('what throws while the page is settled afresh with the list in columns goes through to the settle, which takes the page back to its mark', () => {
	// (in the second, thrown while it is settled afresh all the same: from the spaces alone, the list in one column)
	for (const [how, columns] of [[{ measures: DEAR }, '2'], [{}, null]]) {
		const s = stage({ ends: together(0.97), list: BESIDE });
		assert.throws(() => s.run({ throws: 'settle', ...how }), /broke/);
		assert.equal(s.list.getAttribute('data-pe-end-cols'), columns);
		assert.equal(s.held.atSettle.length, 1);
		s.ledger.rollback(s.mark);
		assert.equal(s.page(), s.fresh);
	}
});

// ---------------------------------------------------------------- a list that an asking before has set in columns

/** A stage whose list an asking of the same settle has set in the columns it may stand in: after the settle's start, through the ledger, as lastSheet() does. */
function standing(own) {
	const s = stage(own);
	s.ledger.attr(s.list, 'data-pe-end-cols', s.list.getAttribute('data-pe-end-may'));
	return s;
}

test('a list that an asking of this settle set in columns stands so in every settle afresh from smaller spaces, in the page that is kept and in the one made again from its notes', () => {
	// lastsheet.js: "the list stands in columns through that asking as well (listSet)"; > lastSheet: "the list an asking before this one set in columns: it stands so
	// wherever the page is taken back to the settle's start"
	// 200 px over with the list in one column, 100 with it in two or three. The spaces give 140: 110 less 14.67 of them are 0.898, and 0.895 gives 98. A page
	// settled afresh without the list in columns would have 87 px over, and save nothing
	for (const [may, high] of [[2, 200], [3, 150]]) {
		const make = () => standing({ ends: moving({ over: 200, gives: 140, list: 100 }), list: { may, high } });
		const set = (...said) => said.map((what) => `${what}, list in ${may}`);
		const s = make();
		const { run, factor, from, to } = s.run({ more: runOf(), tightens: true });
		assert.deepEqual([factor, from, to], [0.895, 3, 2]);
		assert.deepEqual(s.said, set('last at 1', 'last at 0.85', 'last at 0.895', 'settle at 0.895', 'last at 0.895'), 'it is not tried again: it stands');
		assert.deepEqual(s.held.atSettle.map(({ page, tokens }) => [bare(page), tokens]), [[freshIn(s, may), tokensAt(0.895)]]);
		assert.equal(s.list.getAttribute('data-pe-end-cols'), String(may));
		assert.equal(s.ledger.size, s.mark + GIVING.length + 1 + 3, 'the tokens, the list, and what the settle wrote');
		// kept by the settle from the least factor
		const second = make();
		// (half way from 0.895 to 1 is 0.9475, in half percents 0.945: there it saves no sheet)
		assert.equal(second.run({ next: [runOf(0.5), runOf(), runOf()], tightens: true }).factor, 0.85);
		assert.deepEqual(second.held.atSettle.map(({ page, tokens }) => [bare(page), tokens]), [0.895, 0.945, 0.85].map((one) => [freshIn(second, may), tokensAt(one)]));
		assert.equal(second.list.getAttribute('data-pe-end-cols'), String(may));
		// given up: the settle that stood is made again, the list in its columns with it
		const vain = make();
		const before = asItStands(vain);
		assert.equal(vain.run({ next: runOf(0.5) }), null);
		assert.deepEqual(vain.steps(), [{ sheets: 3, held: 100, room: 0, saved: false, why: 'it saves a sheet and leaves a hole', factor: 0.85 }], 'no second way: a list that stands in columns gives nothing more');
		assertUntouched(vain, before);
		assert.equal(vain.list.getAttribute('data-pe-end-cols'), String(may));
		// and where it cannot be made again nothing stands of what saved the sheet before
		const lost = make();
		assert.equal(lost.run({ next: runOf(0.5), ledger: halfRedo(lost, 1) }).factor, 1);
		assert.deepEqual([lost.said.at(-1), lost.held.atSettle.at(-1).page === lost.fresh, lost.list.hasAttribute('data-pe-end-cols')], ['settle at 1', true, false]);
	}
});

test('a list that its own maker set in columns is never written: it says nothing of what it may stand in, and stands so on every page there is', () => {
	// lastsheet.js > listSet: "Such a list carries LIST_MAY and LIST_COLUMNS; the list's own maker writes one of the two, never both"
	/** The columns lastSheet() writes on the page's list while it runs, in order. */
	const writes = (s, how = {}) => {
		const written = [];
		const { ledger = s.ledger, ...rest } = how;
		s.run({ ...rest, ledger: Object.create(ledger, { attr: { value: (el, name, value) => {
			if (el === s.list && name === 'data-pe-end-cols') written.push(value);
			return s.ledger.attr(el, name, value);
		} } }) });
		return written;
	};
	const cases = [
		['saved by the spaces', savedFrom(0.93), () => ({}), ['2']],
		// (a hole at 0.93, half way to 1 no sheet fewer, and the least factor)
		['by the least factor, the third time', savedFrom(0.93), () => ({ next: [runOf(0.5), runOf(), runOf()] }), ['2', '2', '2']],
		// (the fourth time by the notes of the settle that stood, which is made again)
		['given up after three settles', savedFrom(0.93), () => ({ next: runOf(0.5) }), ['2', '2', '2', '2']],
		['the least factor in vain, and the page too dear', () => THIN, () => ({ measures: DEAR }), []],
		// (settled afresh from both factors all the same, and the settle that stood made again)
		['the least factor in vain, and the settles after it', () => THIN, () => ({}), ['2', '2', '2']],
	];
	for (const [name, ends, how, set] of cases) {
		const made = stage({ ends, list: { may: null, columns: 2 } });
		assert.deepEqual(writes(made, how()), [], name);
		assert.equal(made.list.getAttribute('data-pe-end-cols'), '2', name);
		// (the ground: one that an asking set is, before each settle afresh)
		assert.deepEqual(writes(standing({ ends, list: BESIDE }), how()), set, `${name}: a list set by an asking`);
	}
});

// ---------------------------------------------------------------- an earlier part's end that holds little, beside a sheet that the list or a picture saves

/**
 * A page of four sheets in two parts. The first part ends `held` px down the second sheet, a section opens the third behind a break the page asks for, and the page
 * ends as `ends` says, a sheet further on. `back(now)`: the first part's end is back on the sheet before, which is a sheet fewer. `breaks`, `opens`: what the
 * styles of the section and of the block that ends the first part say of a break before them (behind one of its own that block stands on the second sheet
 * alone). `looks()`: the layouts, counted from 1, that were asked whether the page asks for the break before the section, as the look for the ends of earlier
 * parts does (holes.js > thinEnds) and, on such a page, nothing else.
 */
function twoParts(held, { ends, back = () => false, breaks = 'page', opens = 'auto', ...own }) {
	let blocks = null;
	let layouts = 0;
	const looks = new Set();
	const s = stage({
		...own,
		ends: (now) => {
			layouts += 1;
			return { ...ends(now), back: back(now), sheets: ends(now).sheets + (back(now) ? 0 : 1) };
		},
		styles: (node) => (blocks && blocks.includes(node) ? { breakBefore: node === blocks[1] ? breaks : opens } : null),
		boxes: (now, { foot }) => {
			const over = [boxOn(PITCH, 0, TOP + 900, 100), boxOn(PITCH, 1, TOP, held)];
			const first = opens === 'auto' ? over : over.slice(1);
			// (100 px of it stood on the first sheet; with the rest back it ends 960 px down that sheet, whatever it held)
			const [end, next] = [now.back ? [boxOn(PITCH, 0, TOP + 960 - 100 - held, 100 + held)] : first, now.back ? 1 : 2];
			const [head, last] = [[boxOn(PITCH, next, TOP, 30)], [boxOn(PITCH, next, TOP + H - now.room - 20, 20)]];
			return new Map([[blocks[0], end], [blocks[0].childNodes[0], end], [blocks[1], head], [blocks[1].childNodes[0], head], [foot, last], [foot.childNodes[0], last]]);
		},
	});
	const before = s.holder || s.foot;
	blocks = [h(s.doc, 'p', {}, 'The first part ends here.'), h(s.doc, 'h2', { id: 'next' }, 'The next part')].map((block) => s.text.insertBefore(block, before));
	const styleOf = s.win.getComputedStyle;
	s.win.getComputedStyle = (node) => (node !== blocks[1] ? styleOf(node) : Object.defineProperty(styleOf(node), 'breakBefore', { get: () => {
		looks.add(layouts);
		return breaks;
	} }));
	return { ...s, looks: () => [...looks] };
}

/** What a page of twoParts() is saved by: [what gives, the page, what the answer says of it]. 120 px are held and 20 free: 85.33 are asked of either beside the closing lines. */
const BY = Object.freeze([['list', { ends: listSaves, list: BESIDE }, 2], ['picture', { ends: pictureFrom(400), picture: 500 }, 0.821]]);

test('a sheet that the list or a picture saved is told with `parts: true` where an earlier part of the page ends on a sheet a quarter full at the most, having come over its own edge, and with no word of it on any other page', () => {
	// lastsheet.js, A SHEET SAVED IS THE ANSWER: "What the list or a picture cannot do for the page is an earlier part's end (THE END OF A PART), which only the
	// spaces bring back: the answer says where there is one that holds little (`parts`)"
	for (const [by, own, what] of BY) {
		const answer = (held, more = {}) => {
			const { run, ...rest } = twoParts(held, { ...own, ...more }).run({ more: runOf() });
			return rest;
		};
		const alone = { factor: 1, [by]: what, from: 4, to: 3 };
		const told = { ...alone, parts: true };
		for (const held of [1, 60, H / 4]) assert.deepEqual(answer(held), told, `${by}: ${held} px on the first part's last sheet`);
		for (const held of [H / 4 + 0.5, 500, 990]) assert.deepEqual(answer(held), alone, `${by}: ${held} px`);
		assert.deepEqual(answer(60, { breaks: 'auto' }), alone, `${by}: no break is asked for behind it, and what follows comes along`);
		assert.deepEqual(answer(60, { opens: 'page' }), alone, `${by}: a part that stands on that sheet alone, behind its own break, cannot come back`);
	}
});

test('and so is one on whose page the list or the picture left a last sheet that holds little once more: a quarter of a sheet at the most, on two sheets or more, where the spaces may give', () => {
	// lastsheet.js, A SHEET SAVED IS THE ANSWER: "The same is said where the page that the list or a picture saved ends on a sheet that holds little once more: a list of 90 addresses gives nearly a sheet when it goes into columns, and the page then
	// ended ten addresses into the sheet before"
	const pages = [['list', { list: BESIDE }, ({ columns }) => columns > 1, 2], ['picture', { picture: 500 }, ({ tall, tight }) => tall <= 410 && tight, 0.821]];
	for (const [by, own, saves, what] of pages) {
		// (120 px on the last of `from` sheets and 20 free before them, as in listSaves() and pictureFrom(400), then `held` px on the last of `to`)
		const answer = (from, to, held, how = {}) => {
			const s = stage({ ...own, ends: (now) => (saves(now) ? { sheets: to, held, room: 0 } : { sheets: from, held: 120, room: 20 }) });
			const { run, ...rest } = s.run({ more: runOf(), ...how });
			assert.equal('parts' in s.steps()[0], false, 'the step says nothing of it');
			return rest;
		};
		const alone = { factor: 1, [by]: what, from: 3, to: 2 };
		for (const held of [1, 60, H / 4]) assert.deepEqual(answer(3, 2, held), { ...alone, parts: true }, `${by}: ${held} px on the last sheet`);
		for (const held of [H / 4 + 0.5, 500, 1000]) assert.deepEqual(answer(3, 2, held), alone, `${by}: ${held} px`);
		assert.deepEqual(answer(5, 3, 60), { ...alone, from: 5, to: 3, parts: true }, `${by}: two sheets fewer`);
		assert.deepEqual(answer(2, 1, 60), { ...alone, from: 2, to: 1 }, `${by}: a page of one sheet has none to give back`);
		assert.deepEqual(answer(3, 2, 60, { spaces: false }), alone, `${by}: the spaces have given, and only they could bring it back`);
	}
});

test('asked once more about that sheet the spaces bring it back, with the list in its columns; and a picture that saved the one before is at its own size in the page settled afresh', () => {
	// lastsheet.js, A SHEET SAVED IS THE ANSWER: "settle.js then asks once more, and the list stands in columns through that asking as well (listSet)"
	const more = { more: runOf() };
	// 200 px of the list go with its columns, and the page ends 100 px down its third sheet for a fourth that held 150; from 0.95 down it has two
	const ends = ({ columns, factor }) => (columns === 1 ? { sheets: 4, held: 150, room: 0 } : factor <= 0.95 ? SAVED : { sheets: 3, held: 100, room: 0 });
	const s = stage({ ends, list: { may: 2, high: 400 } });
	const { run, ...first } = s.run(more);
	assert.deepEqual(first, { factor: 1, list: 2, from: 4, to: 3, parts: true });
	const heard = s.said.length;
	// (the closing lines stand tight since the list was set, and give nothing: 110 px wanted of 1000 + 100 - 807 are 0.94)
	const { run: next, ...second } = s.run(more);
	assert.deepEqual(second, { factor: 0.94, from: 3, to: 2 });
	assert.deepEqual(s.said.slice(heard), ['last at 1', 'last at 0.85', 'last at 0.94', 'settle at 0.94', 'last at 0.94'].map((what) => `${what}, list in 2`), 'no list and no picture is tried: it stands in its columns');
	assert.deepEqual(s.steps(), [
		{ sheets: 4, held: 150, room: 0, saved: true, list: 2, to: 3 },
		{ sheets: 3, held: 100, room: 0, saved: true, factor: 0.94, type: 0.988, to: 2, tokens: 38 },
	]);
	assert.equal(s.list.getAttribute('data-pe-end-cols'), '2');
	// a picture of 700 px drawn at 0.8 gives the 139.33 that are wanted of it, and the page ends 100 px down its second sheet; settled afresh at 0.93 it has its own size, and the spaces have both sheets to bring back
	const picture = stage({ picture: 700, ends: ({ tall, factor }) => (factor <= 0.93 ? { sheets: 1, held: 990, room: 0 } : tall < 700 ? { sheets: 2, held: 100, room: 0 } : THIN) });
	const { run: drawnSmaller, ...third } = picture.run(more);
	assert.deepEqual(third, { factor: 1, picture: 0.8, from: 3, to: 2, parts: true });
	// (110 px of 1000 + 100 - 990: 0.85, and without the 10 to spare 100 of 110: 0.8636, no better than the least one: the middle, 0.92, holds)
	const { run: settledAgain, ...fourth } = picture.run(more);
	assert.deepEqual([fourth, picture.pic.hasAttribute('data-pe-fitted')], [{ factor: 0.92, from: 2, to: 1 }, false]);
});

test('`parts` is told of the list\'s sheet and the picture\'s alone: not beside a factor, which has asked the spaces already', () => {
	const pages = {
		'the spaces after a list in vain': [{ ends: savedFrom(0.93), list: LONG }, { factor: 0.93, from: 4, to: 3 }],
		'the spaces after a picture in vain': [{ ends: savedFrom(0.93), picture: 700 }, { factor: 0.93, from: 4, to: 3 }],
		'the spaces with the list': [{ ends: ({ columns, factor }) => (columns > 1 && factor < 1 ? SAVED : THIN), list: LONG }, { factor: 0.99, list: 2, from: 4, to: 3 }],
	};
	for (const [name, [own, says]] of Object.entries(pages)) {
		const s = twoParts(60, own);
		const { run, ...answer } = s.run({ more: runOf() });
		assert.deepEqual(answer, says, name);
		assert.equal(s.looks()[0], 1, `${name}: it was read, for the list or the picture might have been the answer`);
		assert.equal('parts' in s.steps()[0], false, name);
	}
});

test('the ends of the earlier parts are read under the first look, on every page that its spaces may give for, and on none whose spaces have given; at a factor, laid out as it stands or settled afresh, only where the page has a sheet fewer', () => {
	// lastsheet.js > lastSheet: "What the page is held to cost, and the earlier parts that end on a few lines, read here, where the layout is up: one of them is asked about where the page's own end is not, a page that the list or a picture
	// saves is asked about them once more, and a page settled afresh is held against that price. Not where the spaces have given: nothing is settled then"; of a look: "what the page so is held to cost: asked only of one with a sheet fewer, the only one that can be better"
	for (const [by, own] of BY) {
		for (const how of [{ more: runOf() }, {}]) {
			const s = twoParts(60, own);
			s.run(how);
			assert.equal(s.looks()[0], 1, `${by}: read, whatever may be the answer`);
		}
		const given = twoParts(60, own);
		assert.equal(given.run({ more: runOf(), spaces: false }).factor, 1);
		assert.deepEqual(given.looks(), [], `${by}: the spaces have given, and only they could bring it back`);
	}
	// 150 px held and nothing free: a list of 200 px is too low to make the room, and a picture of 490 would have to go under the least it is drawn at. Saved by the spaces, a sheet fewer in every layout but the first, and read in each:
	// the look, 0.85, 0.93 which holds, and the look after the settle
	const s = twoParts(60, { ends: savedFrom(0.93), list: BESIDE, picture: 490 });
	assert.equal(s.run({ more: runOf() }).factor, 0.93);
	assert.deepEqual([s.said.some((what) => what.startsWith('more')), s.said.filter((what) => what.startsWith('last')).length, s.looks()], [false, 4, [1, 2, 3, 4]]);
	// a factor that has no sheet fewer is not asked: 0.93, and 0.91 after 0.89, which holds
	const middle = twoParts(60, { ends: savedFrom(0.9) });
	assert.equal(middle.run().factor, 0.89);
	assert.deepEqual([middle.said.filter((what) => what.startsWith('last')), middle.looks()], [['last at 1', 'last at 0.85', 'last at 0.93', 'last at 0.89', 'last at 0.91', 'last at 0.89'], [1, 2, 4, 6]]);
	// settled afresh as long as it was, from the reckoned factor and from the least: nothing went, and nothing is read again
	const vain = twoParts(60, { ends: (now) => (vain.held.atSettle.length ? THIN : savedFrom(0.93)(now)) });
	assert.equal(vain.run(), null);
	assert.deepEqual([vain.said.filter((what) => what.startsWith('last')).length, vain.looks()], [5, [1, 2, 3]]);
	// and so in the dark: neither the look nor a settle has a sheet fewer
	const dark = twoParts(60, { ends: () => THIN });
	assert.equal(dark.run(), null);
	assert.deepEqual([dark.said, dark.looks()], [['last at 1', 'last at 0.85', ...DARK], [1]]);
	// (and the answer of a page whose spaces have given says nothing of it)
	for (const [by, own] of BY) assert.equal('parts' in twoParts(60, own).run({ more: runOf(), spaces: false }), false, by);
});

test('asked once more, as settle.js asks where `parts` was told: the spaces bring the first part\'s end back, and the list that saved the last sheet stands in columns in every layout and in the page settled afresh', () => {
	// lastsheet.js, A SHEET SAVED IS THE ANSWER: "settle.js then asks once more, and the list stands in columns through that asking as well (listSet)"
	const s = twoParts(62, { ends: listSaves, list: BESIDE, back: ({ factor }) => factor <= 0.93 });
	const { run, ...first } = s.run({ more: runOf() });
	assert.deepEqual(first, { factor: 1, list: 2, from: 4, to: 3, parts: true });
	const until = s.said.length;
	// 62 px stand on the second sheet and nothing is free before them: 72 are wanted of the 100 that the least factor gave (62 to 0, and 960 of 1000
	// px of the sheet before): 1 - 0.15 * 0.72 is 0.892. The closing lines stand tight since the list was set, and are no part of it
	const { run: next, ...second } = s.run({ more: runOf(), tightens: true });
	assert.deepEqual(second, { factor: 0.89, from: 3, to: 2 });
	assert.deepEqual(s.said.slice(until), ['last at 1', 'last at 0.85', 'last at 0.89', 'settle at 0.89', 'last at 0.89'].map((what) => `${what}, list in 2`));
	assert.deepEqual(s.steps(), [
		{ sheets: 4, held: 120, room: 20, saved: true, list: 2, to: 3 },
		{ sheets: 3, part: 2, held: 62, room: 0, saved: true, factor: 0.89, type: 0.978, to: 2, tokens: 38 },
	]);
	assert.equal(s.held.atSettle.length, 1);
	assert.ok(s.held.atSettle[0].page.includes(' data-pe-end-cols="2"'), 'the page the settle\'s steps are handed');
	assert.equal(s.list.getAttribute('data-pe-end-cols'), '2');
	// where the spaces do not bring it back the page is the one the list made, the list in its columns, whether or not it was settled afresh all the same. (`still` is what the part's own sheet holds at the least factor: lastsheet.js,
	// THE CONTRACT: "what the sheet that is asked about holds at that factor, px")
	for (const [how, dark, says] of TIMES) {
		const vain = twoParts(62, { ends: listSaves, list: BESIDE });
		vain.run({ more: runOf() });
		const before = asItStands(vain);
		const heard = vain.said.length;
		assert.equal(vain.run({ more: runOf(), tightens: true, ...how }), null);
		assert.deepEqual(vain.said.slice(heard), ['last at 1, list in 2', 'last at 0.85, list in 2', ...(dark.length ? inTheDark(', list in 2') : [])]);
		assert.deepEqual(vain.steps()[1], { sheets: 3, part: 2, held: 62, room: 0, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 62, ...says(vain) });
		assertUntouched(vain, before);
		assert.equal(vain.list.getAttribute('data-pe-end-cols'), '2');
	}
});

test('asked once more after a picture saved the last sheet: the page settled afresh has the picture at its own size, so the spaces have to bring both ends back, or the page stays as the picture made it', () => {
	// lastsheet.js, THE CONTRACT: "the page settled AFRESH with the factor written first (...), none left over from the page before"
	const both = twoParts(62, { ends: (now) => (now.factor <= 0.93 ? SAVED : pictureFrom(400)(now)), picture: 500, back: ({ factor }) => factor <= 0.93 });
	assert.equal(both.run({ more: runOf() }).parts, true);
	const { run, ...answer } = both.run({ more: runOf(), tightens: true });
	assert.deepEqual([answer, both.pic.hasAttribute('data-pe-fitted')], [{ factor: 0.89, from: 3, to: 2 }, false]);
	// the first part's end alone: three sheets as before, one of them the last with its few lines again
	const one = twoParts(62, { ends: pictureFrom(400), picture: 500, back: ({ factor }) => factor <= 0.93 });
	one.run({ more: runOf() });
	const before = asItStands(one);
	assert.equal(one.run({ more: runOf(), tightens: true }), null);
	assert.deepEqual([one.steps()[1].part, one.steps()[1].why], [2, 'settled afresh it saves no sheet']);
	assertUntouched(one, before);
	assert.equal(one.pic.getAttribute('data-pe-fitted'), '82', 'drawn smaller as before');
});

test('an earlier part\'s end is not asked for with the list in columns, whatever the spaces by themselves come to: the list stands after it', () => {
	// lastsheet.js, THE LIST AND THE SPACES TOGETHER: "and not for a part's end, which stands before the list"
	for (const list of [BESIDE, LONG]) {
		for (const [how, dark, says] of TIMES) {
			const s = inParts(60, 900, { list }, 4);
			const before = asItStands(s);
			assert.equal(s.run({ more: runOf(), ...how }), null);
			assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...dark]);
			assert.deepEqual(s.steps(), [{ sheets: 4, part: 3, held: 60, room: 0, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 60, ...says(s, 4) }]);
			assertUntouched(s, before);
		}
		// (nor does the page say that the list waits for the tries against holes: nothing of it does)
		const s = inParts(60, 900, { list }, 4);
		assert.equal(s.run({ more: runOf(), measures: DEAR, wait: true }), null);
		assert.deepEqual([s.said, 'waits' in s.steps()[0]], [['last at 1', 'last at 0.85'], false]);
	}
});

// ---------------------------------------------------------------- settled afresh all the same

test('how many settles that no look vouches for the time buys: two at a cost of up to 400 ms, one up to 800, none above that, and both where the cost is not known', () => {
	// lastsheet.js, SETTLED AFRESH ALL THE SAME: "they are bought as the tries against holes are: with LAST_TIME at what a settle of the page is reckoned to cost (afreshFor: both factors, the least one alone, or none on a page too heavy)"
	assert.deepEqual([LAST_TIME, AFRESH_FACTORS], [800, [0.92, 0.85]]);
	const bought = (...costs) => costs.map((cost) => afreshFor(cost));
	assert.deepEqual(bought(0.01, 1, 266, 399.99, 400), [2, 2, 2, 2, 2], 'and never more than there are factors');
	assert.deepEqual(bought(400.01, 401, 600, 799.99, 800), [1, 1, 1, 1, 1]);
	assert.deepEqual(bought(800.01, 801, 2400, 1e9, Infinity), [0, 0, 0, 0, 0], 'unlike a try against a hole, of which there is one at least');
	assert.deepEqual(bought(0, undefined, null, Number.NaN, -1), [2, 2, 2, 2, 2]);
});

test('where the look at the least factor saves nothing the page is settled afresh all the same: at 0.92 and then at 0.85 where the time buys two settles of it, at the least alone where it buys one, and at neither where it buys none, which is told with what a settle costs', () => {
	// lastsheet.js, THE CONTRACT: "beside it `afresh: { at, why }` tells the factors the page was settled afresh at all the same and what came of the last of them, or `untried` and `cost` say that the time bought none: the
	// factors left out and what one settle of the page is reckoned to cost, ms". On ten sheets a measure costs 3 + 1 ms, and one more for every 1500 elements
	const cases = [
		// [measures, elements, sheets, the factors]
		[100, 0, 10, [0.92, 0.85]], // 400
		[100, 1, 10, [0.85]], // 400.07
		[100, 0, 11, [0.85]], // 410
		[100, 0, 9, [0.92, 0.85]], // 390
		[101, 0, 10, [0.85]], // 404
		[200, 0, 10, [0.85]], // 800
		[200, 0, 9, [0.85]], // 780
		[200, 1, 10, []], // 800.13
		[200, 0, 11, []], // 820
		[201, 0, 10, []], // 804
		[25, 18000, 10, [0.92, 0.85]], // 16 ms a measure: 400
		[50, 18030, 10, []], // 16.02: 801
		[0, 40000, 10, [0.92, 0.85]],
		[undefined, 40000, 10, [0.92, 0.85]], // "without it both factors are tried"
	];
	for (const [measures, elements, sheets, factors] of cases) {
		const about = `${measures} measures, ${elements} elements, ${sheets} sheets`;
		const s = weighing(stage({ ends: () => ({ ...THIN, sheets }) }), elements);
		const before = asItStands(s);
		assert.equal(s.run({ measures }), null, about);
		assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...factors.flatMap((factor) => [`settle at ${factor}`, `last at ${factor}`])], about);
		const says = factors.length ? { afresh: { at: factors, why: 'settled afresh it saves no sheet' } } : { untried: [0.92, 0.85], cost: Math.round(settleCost(measures, elements, sheets)) };
		assert.deepEqual(s.steps(), [{ sheets, held: 150, room: 0, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 150, ...says }], about);
		assertUntouched(s, before, about);
	}
	assert.deepEqual([settleCost(200, 1, 10), settleCost(200, 0, 11), settleCost(201, 0, 10), settleCost(50, 18030, 10)].map(Math.round), [800, 820, 804, 801], 'what is told as `cost` of those four, in whole ms');
});

test('the first of those settles that saves the sheet is the answer, told with `afresh: true`: at 0.92 the least factor is not asked any more', () => {
	// lastsheet.js, SETTLED AFRESH ALL THE SAME: "at AFRESH_FACTORS, the mildest first, and the first settle that saves the sheet at no price in holes is the answer"
	const page = (at) => {
		const s = stage({ ends: ({ factor }) => (s.madeBy() !== null && factor <= at ? SAVED : THIN) });
		return s;
	};
	for (const [at, how, tried] of [[0.92, {}, [0.92]], [0.93, {}, [0.92]], [0.91, {}, [0.92, 0.85]], [0.85, {}, [0.92, 0.85]], [0.92, { measures: ONE }, [0.85]]]) {
		const s = page(at);
		const runs = [runOf(), runOf()];
		const { run, ...answer } = s.run({ ...how, next: [...runs] });
		const factor = tried.at(-1);
		assertSame(run, runs[tried.length - 1]);
		assert.deepEqual(answer, { factor, from: 3, to: 2 });
		assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...tried.flatMap((one) => [`settle at ${one}`, `last at ${one}`])]);
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: true, afresh: true, factor, type: Math.round(typeFactor(factor) * 1000) / 1000, to: 2, tokens: 38 }]);
		// each starts from where the first settle did, with the factor and nothing of the look (its closing lines were tight) nor of the settle before
		assert.deepEqual(s.held.atSettle.map(({ page: one, tokens }) => [bare(one) === s.fresh, tokens]), tried.map((one) => [true, tokensAt(one)]));
		assert.equal(s.ledger.size, s.mark + GIVING.length + 2);
	}
	// at no price in holes: 0.92 leaves one more, and 0.85, which leaves none, is the answer
	const holed = page(0.92);
	assert.deepEqual([holed.run({ next: [runOf(0.2), runOf()] }).factor, holed.steps()[0].afresh], [0.85, true]);
});

test('the time buys them for all the ways of an asking together: what the spaces by themselves had the spaces with the list have not', () => {
	// lastsheet.js, SETTLED AFRESH ALL THE SAME: "for all the ways of an asking together"
	const set = ', list in 2';
	const vain = (own, how) => {
		const s = stage({ ends: () => THIN, list: BESIDE, ...own });
		const before = asItStands(s);
		assert.equal(s.run(how), null);
		assertUntouched(s, before);
		return [s.said.filter((what) => what.startsWith('settle')), ...[s.steps()[0], s.steps()[0].both].map((way) => (way.afresh ? way.afresh.at : 'untried' in way ? 'untried' : null))];
	};
	const [milder, least] = [0.92, 0.85].map((factor) => `settle at ${factor}`);
	assert.deepEqual(vain({}, {}), [[milder, least], [0.92, 0.85], null]);
	assert.deepEqual(vain({}, { measures: ONE }), [[least], [0.85], null]);
	assert.deepEqual(vain({}, { measures: DEAR }), [[], 'untried', 'untried']);
	// the spaces by themselves were more than the sheet before could give (160 px of one sheet), and are not laid out: the time is the other way's
	const gated = { ends: () => ({ ...THIN, sheets: 2 }) };
	assert.deepEqual(vain(gated, {}), [[milder + set, least + set], null, [0.92, 0.85]]);
	assert.deepEqual(vain(gated, { measures: ONE }), [[least + set], null, [0.85]]);
	assert.deepEqual(vain(gated, { measures: DEAR }), [[], null, 'untried']);
	// nor is a settle that a look had vouched for bought of it: 0.93 and the least factor saved the sheet as the page stood, and not once it was settled
	const s = stage({ ends: ({ factor, columns }) => (s.madeBy() === null && columns === 1 && factor <= 0.93 ? SAVED : THIN), list: BESIDE });
	assert.equal(s.run(), null);
	assert.deepEqual(s.said.filter((what) => what.startsWith('settle')), ['settle at 0.93', least, milder + set, least + set]);
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: false, why: 'settled afresh it saves no sheet', factor: 0.85, both: { why: 'the least factor saves no sheet', factor: 0.85, still: 150, ...AFRESH } }]);
});

test('whatever comes of such a settle is told under `afresh`, and after a measure that failed in one nothing more is settled or asked', () => {
	// lastsheet.js > lastSheet: "a measure failed, which is told as that and not as a page that does not end firm, and so does every one after it"
	const [milder, least] = [DARK.slice(0, 2), DARK.slice(2)];
	const both = { why: 'the least factor saves no sheet', factor: 0.85, still: 150 };
	const listed = 'last at 0.85, list in 2';
	const saved = { ends: ({ factor }) => (s.madeBy() !== null && factor < 1 ? SAVED : THIN) };
	let s = null;
	const cases = [
		// [name, the page, its runs, what is done after the look at the least factor, `afresh`, whether the way with the list is asked]
		['a hole more', saved, { next: runOf(0.2) }, DARK, { at: [0.92, 0.85], why: 'it saves a sheet and leaves a hole' }, true],
		['a piece turned', saved, { next: TURNED }, DARK, { at: [0.92, 0.85], why: 'it saves a sheet and turns a piece the page had not turned' }, true],
		['not firm', saved, { next: UNSETTLED }, [milder[0], least[0]], { at: [0.92, 0.85], why: 'settled afresh it does not end firm' }, true],
		['the first not firm, the second as long as it was', {}, { next: [UNSETTLED, runOf()] }, [milder[0], ...least], { at: [0.92, 0.85], why: 'settled afresh it saves no sheet' }, true],
		['steps that numbered nothing', saved, { next: UNMEASURED }, [milder[0]], { at: [0.92], why: 'a layout failed' }, false],
		['no run at all', saved, { next: null }, [milder[0]], { at: [0.92], why: 'a layout failed' }, false],
		['the look after the first', { failsFrom: 3 }, {}, milder, { at: [0.92], why: 'a layout failed' }, false],
		['steps that numbered nothing, the second time', {}, { next: [runOf(), UNMEASURED] }, [...milder, least[0]], { at: [0.92, 0.85], why: 'a layout failed' }, false],
		['the look after the second', { failsFrom: 4 }, {}, DARK, { at: [0.92, 0.85], why: 'a layout failed' }, false],
	];
	for (const [name, own, how, said, afresh, beside] of cases) {
		s = stage({ ends: () => THIN, list: BESIDE, ...own });
		const before = asItStands(s);
		assert.equal(s.run(how), null, name);
		assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...said, ...(beside ? [listed] : [])], name);
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 150, afresh, ...(beside ? { both } : {}) }], name);
		assertUntouched(s, before, name);
	}
});

test('settled afresh in the dark a list that an asking set in columns stands so, and in vain the settle that stood is made again, its list with it', () => {
	for (const how of [{}, { measures: ONE }]) {
		const s = standing({ ends: () => THIN, list: BESIDE });
		const before = asItStands(s);
		const notes = s.ledger.since(s.mark).length;
		assert.equal(s.run(how), null);
		const tried = how.measures ? [0.85] : [0.92, 0.85];
		assert.deepEqual(s.held.atSettle.map(({ page, tokens }) => [bare(page), tokens]), tried.map((factor) => [freshIn(s, 2), tokensAt(factor)]));
		assert.deepEqual(s.steps()[0].afresh.at, tried);
		assertUntouched(s, before);
		assert.equal(s.ledger.since(s.mark).length, notes, 'its notes stand for the next asking');
	}
});

// ---------------------------------------------------------------- where holes are left

test('with a hole left the spaces with the list in columns wait for the tries against it, and the asking says so where it gives up, once: no settle is made in the dark the while, and none waits; not where nothing waited, and not where a sheet is saved', () => {
	// lastsheet.js, WHERE HOLES ARE LEFT: "What a look vouches for is done at once: the list, a picture, the spaces at the factors the looks name. What takes the spaces down on no more than a guess is left to the tries against the holes (fewerHoles)
	// ...: no settle is made in the dark while a hole is left. And the spaces with the list in columns ... wait for those tries"; "settle.js gives `wait` where the run that stands has holes left, a function that is called where an asking
	// gives up with that way waiting"
	const waiting = 'something waits';
	const vain = { saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 150 };
	const [stands, short] = [() => THIN, () => ({ ...THIN, sheets: 2 })];
	const settled = (after) => {
		const s = stage({ ends: (now) => (s.madeBy() === null ? savedFrom(0.93)(now) : after) });
		return s;
	};
	const alone = ['last at 0.85', 'last at 0.93', 'settle at 0.93', 'last at 0.93', 'settle at 0.85', 'last at 0.85'];
	const cases = [
		// [what waits, the page, what is done, the step]
		// (the settles in the dark are not made, and are not said to wait: the tries against the hole settle the page at these very factors)
		['nothing: no settle is made in the dark, and there is no list', stage({ ends: stands }), {}, ['last at 0.85'], vain],
		['the way with the list, which is not even looked at', stage({ ends: stands, list: BESIDE }), {}, ['last at 0.85', waiting], { ...vain, waits: true }],
		['the way with the list, on a page that the time buys no settle of', stage({ ends: stands, list: BESIDE }), { measures: DEAR }, ['last at 0.85', waiting], (s) => ({ ...vain, ...dear(s), waits: true })],
		['nothing: the page is too dear, and has no list', stage({ ends: stands }), { measures: DEAR }, ['last at 0.85'], (s) => ({ ...vain, ...dear(s) })],
		// what a look vouches for is settled as ever, and saves the sheet or not
		['nothing: the settles that a look vouched for were made, in vain', settled(THIN), {}, alone, { saved: false, why: 'settled afresh it saves no sheet', factor: 0.85 }],
		['the way with the list, after them', (() => {
			const s = stage({ list: BESIDE, ends: (now) => (s.madeBy() === null ? savedFrom(0.93)(now) : THIN) });
			return s;
		})(), {}, [...alone, waiting], { saved: false, why: 'settled afresh it saves no sheet', factor: 0.85, waits: true }],
		// 160 px of one sheet before are more than the spaces could give by themselves
		['nothing: more than the sheet before could give', stage({ ends: short }), {}, [], { saved: false, why: 'more than the sheets before could give', need: 160 }],
		['the way with the list, where that alone could', stage({ ends: short, list: BESIDE }), {}, [waiting], { saved: false, why: 'more than the sheets before could give', need: 160, waits: true }],
		['nothing: neither could', stage({ ends: () => ({ ...THIN, sheets: 2, held: 245 }), list: BESIDE }), {}, [], { saved: false, why: 'more than the sheets before could give', need: 255 }],
	];
	for (const [name, s, how, said, says] of cases) {
		const before = asItStands(s);
		assert.equal(s.run({ ...how, wait: true }), null, name);
		assert.deepEqual(s.said, ['last at 1', ...said], name);
		const { sheets, held, room, ...rest } = s.steps()[0];
		assert.deepEqual(rest, typeof says === 'function' ? says(s) : says, name);
		assertUntouched(s, before, name);
	}
	// saved by what does not wait: nothing is said to wait
	const saved = {
		'the list': [stage({ ends: listSaves, list: BESIDE }), { more: runOf() }],
		'a picture': [stage({ ends: pictureFrom(400), picture: 500, list: { ...BESIDE, high: 100 } }), { more: runOf() }],
		'the spaces': [stage({ ends: savedFrom(0.93) }), {}],
		'the spaces, on a page with a list': [stage({ ends: savedFrom(0.93), list: BESIDE }), {}],
	};
	for (const [name, [s, how]] of Object.entries(saved)) {
		assert.equal(s.run({ ...how, wait: true }).to, 2, name);
		assert.equal(s.said.includes(waiting), false, name);
	}
	// and where nothing can be tried at all: a break before the last sheet, a page too heavy, no logbook
	const none = [stage({ ends: stands, list: BESIDE, styles: (node, { end }) => (node === end ? { breakBefore: 'page' } : null) }), weighing(stage({ ends: stands, list: BESIDE }), 40001), stage({ ends: stands, list: BESIDE, logbook: false })];
	for (const s of none) {
		assert.equal(s.run({ wait: true }), null);
		assert.deepEqual([s.said, 'waits' in s.steps()[0]], [['last at 1'], false], s.steps()[0].why);
	}
	// nor where the settle that stood could not be made again: the page is settled once more, and asked about anew (settle.js)
	const lost = settled(THIN);
	assert.equal(lost.run({ wait: true, ledger: halfRedo(lost, 1) }).factor, 1);
	assert.equal(lost.said.includes(waiting), false);
});

test('a page whose sheet is saved says nothing of what waited: nothing waits then', () => {
	// lastsheet.js, THE CONTRACT: "`waits: true` says that the spaces with the list in columns wait for the tries against holes (never beside `saved`)"
	const s = stage({ ends: savedFrom(0.93), list: BESIDE });
	assert.equal(s.run({ wait: true }).to, 2);
	assert.equal('waits' in s.steps()[0], false);
});

test('asked after the tries against holes, only the spaces with the list in columns are asked: no list and no picture by themselves, and the spaces by themselves neither looked at nor settled', () => {
	// lastsheet.js, WHERE HOLES ARE LEFT: "it asks once more with `late`, and only that way is asked then: the list and a picture were tried, the spaces by themselves were looked at, and what no look vouched for of them the tries have settled"
	const set = ', list in 2';
	const late = { late: true };
	const asked = { saved: false, why: 'asked before the tries against holes', late: true };
	const withList = (...said) => said.map((what) => what + set);
	const vain = { why: 'the least factor saves no sheet', factor: 0.85, still: 150 };
	// (a list and a picture that would each save the sheet at once: neither is tried)
	const either = { ends: (now) => (now.columns > 1 || now.tall < 700 || now.factor <= 0.93 ? SAVED : THIN), picture: 700 };
	const cases = [
		// (no list to set in columns: nothing is laid out but the page as it stands)
		['the spaces alone, for which a look would vouch', stage({ ends: savedFrom(0.93) }), {}, [], asked],
		['the same with a picture that would save it', stage({ ...either }), { more: runOf() }, [], asked],
		['the settles from the spaces alone, which the tries against the hole have made', stage({ ends: () => THIN }), {}, [], asked],
		['and where the page is too dear for them', stage({ ends: () => THIN }), { measures: DEAR }, [], asked],
		// (the list gives 200 px, more than is wanted: the mildest factor there is)
		['the spaces with the list, those alone passed over', stage({ ...either, list: LONG }), { more: runOf() }, withList('last at 0.85', 'last at 0.99', 'settle at 0.99', 'last at 0.99'),
			{ saved: true, factor: 0.99, type: 0.998, list: 2, to: 2, tokens: 38, late: true }],
		// (what was passed over has spent nothing: both settles are the list's)
		['the settles with the list, the spaces alone passed over', stage({ ends: ({ factor, columns }) => (columns === 1 && factor <= 0.93 ? SAVED : THIN), list: BESIDE }), {},
			withList('last at 0.85', ...DARK), { ...asked, both: { ...vain, ...AFRESH } }],
		['none with the list where the page is too dear', stage({ ends: () => THIN, list: BESIDE }), { measures: DEAR }, withList('last at 0.85'), (s) => ({ ...asked, both: { ...vain, ...dear(s) } })],
		// (160 px of one sheet before are more than the spaces could give by themselves, which were not asked before the tries for that: the reason is that one)
		['the spaces with the list alone could', stage({ ends: () => ({ ...THIN, sheets: 2 }), list: BESIDE }), {}, withList('last at 0.85', ...DARK), { saved: false, why: 'more than the sheets before could give', need: 160, both: { ...vain, ...AFRESH }, late: true }],
		['neither could', stage({ ends: () => ({ ...THIN, sheets: 2, held: 245 }), list: BESIDE }), {}, [], { saved: false, why: 'more than the sheets before could give', need: 255, late: true }],
		// an earlier part's end, 60 px down its second sheet: the page's own last one is full, and a list gives nothing for it
		['a part\'s end, for which no look vouches', chapters({ stands: [[2, 60], [3, 900]], list: BESIDE, settled: { 'at 0.92': [[1, 990], [3, 900]] } }), {}, [], { part: 2, ...asked }],
		['a part\'s end, for which one would', chapters({ stands: [[2, 60], [3, 900]], look: () => [[1, 990], [3, 900]] }), {}, [], { part: 2, ...asked }],
	];
	for (const [name, s, how, said, says] of cases) {
		const before = asItStands(s);
		const answer = s.run({ ...late, ...how });
		assert.deepEqual(s.said, ['last at 1', ...said], name);
		const { sheets, held, room, ...rest } = s.steps()[0];
		assert.deepEqual(rest, typeof says === 'function' ? says(s) : says, name);
		assert.equal(Boolean(answer), Boolean(rest.saved), name);
		if (!answer) assertUntouched(s, before, name);
	}
});

// ---------------------------------------------------------------- which page is better

/**
 * A page of parts, each behind a break the page asks for: [[sheets, held], ...] says how many sheets each part takes and how many px its last one holds; the last of them ends the page, with the closing lines. The block that ends a part
 * stands 100 px on the sheet before and `held` on the part's last one; where the part has one sheet it ends that far down it, and `held: null` gives it no box at all. `stands`: the page as the first settle left it; `look(now)`: laid out as
 * it stands at a factor, null where nothing moves; `tried(now)`: the same without a factor, its list in columns or its picture drawn smaller; `settled`: settled afresh, by what stage() writes on the page of such a settle ('at 0.92', 'at 0.85, list in 2'), as it stood where there is none. `looks()`: the layouts, counted from 1,
 * that were asked whether the page asks for the break before a section; `read()`: how many boxes each of them was asked for.
 */
function chapters({ stands, look = () => null, tried = () => null, settled = {}, styles = null, ...own }) {
	const [ends, openers, asked, read] = [[], [], new Set(), []];
	let layouts = 0;
	const s = stage({
		...own,
		blocks: (doc) => stands.slice(1).flatMap((part, at) => {
			ends.push(h(doc, 'p', {}, `Part ${at + 1} ends here.`));
			openers.push(h(doc, 'h2', { id: `part-${at + 2}` }, `Part ${at + 2}`));
			return [ends[at], openers[at]];
		}),
		ends: (now) => {
			layouts += 1;
			const parts = (s.madeBy() !== null ? settled[s.madeBy()] : now.factor < 1 ? look(now) : tried(now)) || stands;
			return { sheets: parts.reduce((sum, [sheets]) => sum + sheets, 0), held: parts.at(-1)[1], room: 0, parts };
		},
		styles: (node, its) => (openers.includes(node) ? { breakBefore: 'page' } : styles && styles(node, its)),
		boxes: ({ parts }, { foot }) => {
			read[layouts - 1] = (read[layouts - 1] || 0) + 1;
			const placed = new Map();
			const put = (node, ...rects) => [node, node.childNodes[0]].forEach((one) => placed.set(one, rects));
			let from = 0;
			parts.forEach(([sheets, held], at) => {
				if (at > 0) put(openers[at - 1], boxOn(PITCH, from, TOP, 30));
				from += sheets;
				if (at === ends.length) return;
				if (held === null) put(ends[at]);
				else if (sheets === 1) put(ends[at], boxOn(PITCH, from - 1, TOP + 30, held - 30));
				else put(ends[at], boxOn(PITCH, from - 2, TOP + 900, 100), boxOn(PITCH, from - 1, TOP, held));
			});
			if (parts.at(-1)[0] === 1) put(foot, boxOn(PITCH, from - 1, TOP + 30, 20));
			return placed;
		},
	});
	const styleOf = s.win.getComputedStyle;
	s.win.getComputedStyle = (node) => (!openers.includes(node) ? styleOf(node) : Object.defineProperty(styleOf(node), 'breakBefore', { get: () => {
		asked.add(layouts);
		return 'page';
	} }));
	return { ...s, looks: () => [...asked], read: () => [...read] };
}

/**
 * Eleven sheets in four parts. Three of its ends hold little: the first part's 60 px, the second's 62, and the page's own 150, which is the one that is asked about (a part's end only where the page's own is not); the third part's 300 count for
 * nothing. FOUR's other pages have lost sheets, each as its name says; behind each is what it is held to cost (lastsheet.js, WHICH PAGE IS BETTER): its sheets, and twice the square of (300 - px) / 250 for every end between 50 px and 300. An end of
 * 60 px is 0.9216 short, one of 62 is 0.9063, of 150 0.36, of 140 0.4096, of 240 0.0576, and one of 20 is short in full: 1. The page that stands is held to cost 11 + 2 * (0.9216 + 0.9063 + 0.36) = 15.3758, and a better one 15.1258 at the most, a
 * sheet more for every sheet that it has fewer beyond the first. What the ends of a page WEIGH is that price less its sheets, the number after the plus: 3.6558 for `asked`, 2.5326 for `another`, 0.72 for `cleaner`, 4.3758 for `none`. An end of 50 px or less is bare, one of 80
 * or less as good as bare (NO NEW BARE END): the page that stands has two of those, `another` one, `cleaner` none, and of these pages `askedAndDear` alone has a bare one.
 */
const FOUR = Object.freeze({
	stands: [[2, 60], [2, 62], [3, 300], [4, 150]], // 11 + 4.3758
	asked: [[2, 60], [2, 62], [3, 300], [3, 900]], // the page's own last sheet is full: 10 + 3.6558 = 13.6558, better and the answer
	askedAndNew: [[2, 60], [2, 62], [2, 240], [4, 900]], // the same, and the third part's end holds little now: 13.6558 + 0.1152 = 13.7710, the answer all the same
	askedAndDear: [[2, 60], [2, 62], [2, 20], [4, 900]], // the same with a line in its place: 13.6558 + 2 = 15.6558, not better
	another: [[1, 990], [2, 62], [3, 300], [4, 150]], // the first part's end is back: 10 + 1.8126 + 0.72 = 12.5326, better
	cleaner: [[1, 990], [2, 400], [3, 300], [4, 150]], // the first part's is back and the second's stands lower: 10 + 0.72 = 10.72, better
	twoOthers: [[1, 990], [1, 990], [3, 300], [4, 150]], // both are back: 9 + 0.72 = 9.72 and a sheet more, 10.72: better
	exchanged: [[1, 990], [2, 62], [3, 240], [4, 150]], // the first part's is back and the third's holds little instead: 12.5326 + 0.1152 = 12.6478, better
	none: [[2, 60], [2, 62], [3, 300], [3, 150]], // ten sheets and every end as it was: 10 + 4.3758 = 14.3758, better
	noneOfTwo: [[2, 60], [2, 62], [3, 300], [2, 150]], // nine such: 13.3758 and a sheet more, 14.3758: better
	nearly: [[2, 60], [2, 62], [2, 240], [4, 150]], // ten sheets, and the third part's end came from 300 px to 240: 14.3758 + 0.1152 = 14.4910, better
	worse: [[2, 60], [2, 62], [2, 140], [4, 150]], // and to 140: 14.3758 + 0.8192 = 15.1950, not better by 0.07
	clean: [[1, 990], [1, 990], [3, 300], [3, 900]], // every end that held little is back: 8 sheets, and nothing weighs
	cleanWithNew: [[1, 990], [1, 990], [2, 240], [4, 900]], // the same with the third part's end at 240 px: 8 + 0.1152
});
/** The factor the settle comes from that is reckoned from a look with the page's own end back, as FOUR.asked: 1000 + 150 - 900 px gained and 160 wanted, both less the 14.67 of the closing lines: 1 - 0.15 * 145.33 / 235.33 is 0.907. */
const RECKONED = 0.905;
/** And from a look that has a sheet fewer and that end where it was, as FOUR.none: 1000 px gained: 1 - 0.15 * 145.33 / 985.33 is 0.978. */
const UNSURE = 0.975;

/** What came of an asking of chapters() with a run for each settle: the factor whose page stands, `gone` in its step, how often the page was settled afresh; and that the page that stands is that settle's, to the letter. `reserved`: it was kept in reserve (IN RESERVE), and is made again from its notes whatever was settled last. */
function wentTo(s, { reserved = false, ...how } = {}) {
	const before = asItStands(s);
	const runs = Array.from({ length: 6 }, () => runOf());
	const answer = s.run({ next: [...runs], ...how });
	const [step] = s.steps().slice(-1);
	const settles = s.said.filter((what) => what.startsWith('settle')).length;
	if (!answer) {
		assertUntouched(s, before);
		return [null, step.saved ? 'saved' : undefined, settles];
	}
	const at = s.held.after.indexOf(s.page());
	const whose = `at ${answer.factor}${answer.list ? `, list in ${answer.list}` : ''}`;
	assert.equal(s.madeBy(), whose, 'the page that stands is that of the factor and the list it answers');
	assert.ok(at >= 0, 'to the letter as that settle left it');
	assertSame(answer.run, runs[at], 'with the run of that settle');
	assert.equal(s.ledger.size, s.mark + GIVING.length + (answer.list ? 1 : 0) + 2, 'and its ledger: the tokens, the list, what the settle wrote');
	// (THE ASKING GOES ON past a page that is kept as long as a factor or a way is left to ask: it is then made again from its notes, and what the caller keeps of a settle beside the page is put back with it, as stood() gave it
	// while the page stood. Where nothing is left to ask that page is answered as it stands, and nothing is put back)
	assert.deepEqual(s.restored, s.said.at(-1) === `last ${whose}` && !reserved ? [] : [whose], 'made again where the asking went on past it, and only there');
	assert.deepEqual([answer.from, step.saved, step.factor, step.to], [step.sheets, true, answer.factor, answer.to]);
	return [answer.factor, step.gone, settles];
}

/** What two settles afresh can leave, and what is made of it: [the first page, the second, which of the two stands (null: neither), `gone`]. The prices and the weights are those of FOUR. */
const TWO = Object.freeze([
	// "the answer is one on which the sheet that was asked about is back: it ends the asking"
	['asked', 'stands', 0], ['askedAndNew', 'stands', 0], ['stands', 'asked', 1], ['stands', 'askedAndNew', 1], ['worse', 'asked', 1],
	// a page to keep "is one on which that sheet still holds little. The asking goes on", and a later one that has it back wins, on more sheets too: 3.6558 and 3.7710 against 4.3758
	['none', 'asked', 1], ['noneOfTwo', 'askedAndNew', 1],
	// "unless its ends weigh more by WORTH or more than those of the one on which it stays" (> lastSheet, WHICH OF TWO PAGES THAT WOULD DO): 3.6558 against 2.5326 and 0.72, 3.7710 against 0.72
	['another', 'asked', 0, 'another'], ['twoOthers', 'asked', 0, 'another'], ['cleaner', 'askedAndNew', 0, 'another'],
	// "Of the better pages the answer is ...": one that is not better is no answer, though the sheet that was asked about is back on it. It ends nothing
	['askedAndDear', 'stands', null], ['stands', 'askedAndDear', null], ['askedAndDear', 'asked', 1], ['none', 'askedAndDear', 0, 'none'], ['askedAndDear', 'another', 1, 'another'],
	// "where nothing brings that sheet back the page that was kept is made again from its notes and stands (`gone` in its step: 'another' end that held little is back, or 'none')"
	['another', 'stands', 0, 'another'], ['stands', 'another', 1, 'another'], ['exchanged', 'stands', 0, 'another'], ['another', 'worse', 0, 'another'], ['cleaner', 'stands', 0, 'another'],
	['none', 'stands', 0, 'none'], ['stands', 'none', 1, 'none'], ['none', 'worse', 0, 'none'], ['worse', 'none', 1, 'none'],
	// (one more end that holds little is no reason against a page: what it is held to cost is. "one that went from 27% to 24% was a new short sheet")
	['nearly', 'stands', 0, 'none'], ['worse', 'nearly', 1, 'none'],
	// "A page with a sheet fewer that is not better is no page at all"
	['worse', 'stands', null], ['stands', 'worse', null], ['worse', 'worse', null],
	// "Of two such pages the first stays, which is the milder, unless the later one is held to cost less by WORTH or more": 10.72 or 12.5326 or 12.6478 against 14.3758
	['none', 'another', 1, 'another'], ['another', 'none', 0, 'another'], ['none', 'exchanged', 1, 'another'], ['another', 'cleaner', 1, 'another'], ['cleaner', 'another', 0, 'another'],
	// 12.5326 against 12.6478, 14.3758 against 14.4910, and either way round: cheaper, by a tenth of a sheet
	['exchanged', 'another', 0, 'another'], ['another', 'exchanged', 0, 'another'], ['nearly', 'none', 0, 'none'], ['none', 'nearly', 0, 'none'],
	// with a sheet fewer: 9.72 against 14.3758 and 12.5326, 13.3758 against 14.3758; and 9.72 against 13.3758, on as many
	['none', 'twoOthers', 1, 'another'], ['twoOthers', 'none', 0, 'another'], ['another', 'twoOthers', 1, 'another'], ['none', 'noneOfTwo', 1, 'none'], ['noneOfTwo', 'twoOthers', 1, 'another'],
	// a sheet fewer is not enough by itself (13.3758 against 12.5326), and a sheet more is none against it (12.5326 against 13.3758)
	['another', 'noneOfTwo', 0, 'another'], ['noneOfTwo', 'another', 1, 'another'],
	// and of two alike the first
	['another', 'another', 0, 'another'], ['none', 'none', 0, 'none'], ['cleaner', 'cleaner', 0, 'another'],
]);

/** Of FOUR's pages those with a sheet fewer that are not better. */
const POOR = Object.freeze(['worse', 'askedAndDear']);

test('of the pages two settles afresh leave, a better one that has the sheet asked about back is the answer, at once, but after a page whose ends weigh a quarter of a sheet less; else the first better one stands, or the later where it is cheaper by a quarter of a sheet: settled in the dark', () => {
	// lastsheet.js, WHICH PAGE IS BETTER (its sentences stand at the lines of TWO)
	for (const [first, second, which, gone] of TWO) {
		const s = chapters({ stands: FOUR.stands, settled: { 'at 0.92': FOUR[first], 'at 0.85': FOUR[second] } });
		const about = `${first}, then ${second}`;
		// (the first settle ends the asking where it has the sheet asked about back, and not otherwise)
		const settles = which === 0 && !gone ? 1 : 2;
		assert.deepEqual(wentTo(s), [which === null ? null : [0.92, 0.85][which], gone, settles], about);
		assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...DARK.slice(0, 2 * settles)], about);
		const [step] = s.steps();
		if (which === null) {
			// (what is told is what came of the last of them)
			const why = POOR.includes(second) ? 'it saves a sheet and leaves another that holds little' : 'settled afresh it saves no sheet';
			assert.deepEqual(step, { sheets: 11, held: 150, room: 0, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 150, afresh: { at: [0.92, 0.85], why } }, about);
		} else {
			const factor = [0.92, 0.85][which];
			const to = FOUR[[first, second][which]].reduce((sum, [sheets]) => sum + sheets, 0);
			assert.deepEqual(step, { sheets: 11, held: 150, room: 0, saved: true, afresh: true, ...(gone ? { gone } : {}), factor, type: Math.round(typeFactor(factor) * 1000) / 1000, to, tokens: GIVING.length }, about);
		}
	}
});

test('and settled where a look has the sheet asked about back: the same pages stand, with time and without, with a hole left and without', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "where the page as it stands, laid out at the least factor, is a better page with that sheet back (`back`), the way's settles are made whatever is kept and whatever waits"
	// (every pair with no time and a hole left, and a third of them on each of the other terms)
	for (const [how, of] of [[{ measures: DEAR, wait: true }, TWO], ...[{}, { measures: DEAR }, { wait: true }].map((one, at) => [one, TWO.filter((pair, k) => k % 3 === at)])]) {
		for (const [first, second, which, gone] of of) {
			const s = chapters({ stands: FOUR.stands, look: () => FOUR.asked, settled: { [`at ${RECKONED}`]: FOUR[first], 'at 0.85': FOUR[second] } });
			const about = `${first}, then ${second}, ${JSON.stringify(how)}`;
			const settles = which === 0 && !gone ? 1 : 2;
			assert.deepEqual(wentTo(s, how), [which === null ? null : [RECKONED, 0.85][which], gone, settles], about);
			assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...[`last at ${RECKONED}`, `settle at ${RECKONED}`, `last at ${RECKONED}`, 'settle at 0.85', 'last at 0.85'].slice(0, 1 + 2 * settles)], about);
			// (no word of `afresh`: a look had vouched for them)
			assert.equal('afresh' in s.steps()[0], false, about);
		}
	}
});

/** So many measures of a settle that LAST_TIME buys one more: at 3.3 ms and more each on three sheets, 4.1 on eleven, they are some 500 ms and some 600. */
const ONE = 150;

/** A ledger that has no notes to give for a page (ledger.js > since: null), the first time it is asked, the second or as often as `which` names. */
function unnoted(s, ...which) {
	let n = 0;
	return Object.create(s.ledger, { since: { value: (mark) => {
		n += 1;
		return which.includes(n) ? null : s.ledger.since(mark);
	} } });
}

/** A ledger whose redo() fails half way, the first time, the second or as often as `which` names. */
function lostRedo(s, ...which) {
	let n = 0;
	return Object.create(s.ledger, { redo: { value: (notes) => {
		n += 1;
		return which.includes(n) ? s.ledger.redo(notes.slice(0, 4)) && false : s.ledger.redo(notes);
	} } });
}

test('past a page kept from a settle that a look had vouched for, a settle whose look has not the sheet asked about back is made on the time of the settles in the dark, and not at all where that buys none or the page waits', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "Past a page that a settle gave which a look had vouched for (`would`), what is tried is a try in the dark and is bought as those are (LAST_TIME)"
	const page = (first, second) => chapters({ stands: FOUR.stands, look: () => FOUR.none, settled: { [`at ${UNSURE}`]: FOUR[first], 'at 0.85': FOUR[second] } });
	const all = ['last at 1', 'last at 0.85', `last at ${UNSURE}`, `settle at ${UNSURE}`, `last at ${UNSURE}`, 'settle at 0.85', 'last at 0.85'];
	const none = [{ measures: DEAR }, { wait: true }, { measures: ONE, wait: true }];
	const some = [{ measures: ONE }, {}];
	// (the ends of `asked` weigh 3.6558: less than those of `none`, 4.3758, and over a quarter of a sheet more than those of `another`, 2.5326, which stands then though that sheet is back)
	for (const [kept, bought] of [['another', [UNSURE, 'another', 2]], ['none', [0.85, undefined, 2]]]) {
		for (const how of none) {
			const s = page(kept, 'asked');
			assert.deepEqual([wentTo(s, how), s.said], [[UNSURE, kept, 1], all.slice(0, 5)], `${kept}, ${JSON.stringify(how)}: the page that is kept stands`);
			assert.equal('waits' in s.steps()[0], false, 'and nothing is said to wait');
		}
		for (const how of some) {
			const s = page(kept, 'asked');
			assert.deepEqual([wentTo(s, how), s.said], [bought, all], `${kept}, ${JSON.stringify(how)}: the settle from the least factor is bought`);
		}
	}
	// where the first settle leaves no page to keep the second is made as ever, whatever the time buys
	for (const how of [...none, ...some]) {
		for (const first of ['stands', ...POOR]) assert.deepEqual(wentTo(page(first, 'asked'), how), [0.85, undefined, 2], `${first}, ${JSON.stringify(how)}`);
		for (const run of [runOf(0.5), TURNED]) {
			const s = page('another', 'asked');
			const second = runOf();
			assertSame(s.run({ ...how, next: [run, second] }).run, second, 'a page with a hole more, or with a piece turned, is none to keep');
			assert.equal(s.madeBy(), 'at 0.85');
		}
	}
});

test('what a look has back is asked by the end that is asked about: the page\'s own by the last sheet, a part\'s by the block that ends it; a sheet fewer and more than a quarter of a sheet held, not a quarter', () => {
	// lastsheet.js > lastSheet: "Whether a look (endAt) has the sheet that was asked about back: the page a sheet shorter, and that end no more on a sheet that holds little (a part's end read off the block that ends it, as
	// thinEnds reads it)". A look that has it back buys the settle from the least factor past a page that is kept, though the page is too dear: two settles are made, else one
	// (So does a look whose ends weigh a quarter of a sheet less than those of the page kept, WHAT A SETTLED PAGE IS HELD AGAINST: the ends of the pages kept here weigh no more than 0.12 over those of any look that has the sheet back.)
	const settles = (stands, look, kept) => {
		// (every settle afresh leaves the page `kept`, a sheet shorter with the end that is asked about on a quarter of its sheet still)
		const s = chapters({ stands, look: () => look, settled: new Proxy({}, { get: () => kept }) });
		s.run({ measures: DEAR });
		assert.equal(s.steps()[0].gone, 'none', 'the ground: a page to keep');
		return s.said.filter((what) => what.startsWith('settle')).length;
	};
	const own = (held) => settles(FOUR.stands, [[2, 60], [2, 62], [3, 300], [3, held]], [[2, 60], [2, 62], [3, 300], [3, 240]]);
	assert.deepEqual([own(100), own(H / 4), own(H / 4 + 0.5), own(900)], [1, 1, 2, 2], 'the page\'s own end');
	// three sheets that end 60 px down the third, and a last part that is full: the first part's end is asked about
	const part = (sheets, held, last = [3, 900]) => settles([[3, 60], [3, 900]], [[sheets, held], last], [[3, 240], [2, 900]]);
	assert.deepEqual([part(2, 700), part(2, H / 4 + 0.5)], [2, 2], 'a part\'s end that is back');
	assert.deepEqual([part(2, 60), part(2, H / 4)], [1, 1], 'one that moved a sheet up and stands on a sheet that holds little there is not');
	assert.equal(part(2, null), 1, 'nor is one that has no box: it is not found again');
	// (the page's own last sheet has no say in it: here it holds little in the look, and the part's end is back)
	assert.deepEqual([part(2, 700, [3, 240]), part(2, 60, [3, 240])], [2, 1]);
	// (nor is a part's end back on a page as long as it was: its last sheet a sheet up, another part a sheet longer. Then it is a look that saves nothing)
	const s = chapters({ stands: [[3, 60], [3, 900]], look: () => [[2, 700], [4, 900]] });
	assert.equal(s.run({ measures: DEAR }), null);
	assert.deepEqual([s.said, s.steps()[0].why, s.steps()[0].still], [['last at 1', 'last at 0.85'], 'the least factor saves no sheet', 700]);
});

test('the ends that hold little are told apart by the block that ends each and not by the sheet they stand on: one that moved a sheet up and holds little there is the end it was', () => {
	// lastsheet.js > priceOf: "`little`: what ends on at most LAST_FILL of a sheet, the block that ends each such part and the text for the page's own end"
	const dark = (stands, page) => {
		const s = chapters({ stands, settled: { 'at 0.92': page } });
		const [factor, gone] = wentTo(s);
		return [factor, gone, s.steps()[0].part];
	};
	// the second part's end moves from the fifth sheet to the fourth: the ends are the very ones that did, not another that is back
	assert.deepEqual(dark([[2, 60], [3, 62], [2, 900]], [[2, 60], [2, 62], [2, 900]]), [0.92, 'none', 2]);
	// and so the one that is asked about, from the third to the second: it is not back (which would be the answer, with no word of `gone`)
	assert.deepEqual(dark([[3, 60], [2, 900]], [[2, 60], [2, 900]]), [0.92, 'none', 3]);
	assert.deepEqual(dark([[3, 60], [2, 900]], [[2, 700], [2, 900]]), [0.92, undefined, 3], 'back');
	// (one that takes the sheet another stood on is no less another: the first part is back, and the second's end stands where the first one's did)
	assert.deepEqual(dark([[2, 900], [2, 60], [2, 62], [2, 900]], [[2, 900], [1, 900], [2, 62], [2, 900]]), [0.92, undefined, 4], 'back');
});

test('a part\'s end asked about: the same price, of the page\'s own last sheet as of any other end', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "The ends are the earlier parts' (holes.js > thinEnds) and the page's own, unless a break opens its last sheet"
	// 7 + 2 * (0.9216 + 0.9063) = 10.6558 stand, so a better page is held to cost 10.4058 at the most
	const stands = [[2, 60], [2, 62], [3, 300]];
	const pages = {
		back: [[[1, 990], [2, 62], [3, 300]], undefined], // 6 + 1.8126
		'back, and the last sheet newly little': [[[1, 990], [2, 62], [3, 180]], undefined], // (0.2304) 6 + 1.8126 + 0.4608
		another: [[[2, 60], [1, 990], [3, 300]], 'another'], // 6 + 1.8432
		'another, and the last sheet newly little': [[[2, 60], [1, 990], [3, 180]], 'another'], // 8.3040
		none: [[[2, 60], [2, 62], [2, 700]], 'none'], // 6 + 3.6558 = 9.6558
		'none, and the last sheet newly little': [[[2, 60], [2, 62], [2, 180]], 'none'], // 10.1166
		'none, and the last sheet at 147 px': [[[2, 60], [2, 62], [2, 147]], 'none'], // (0.374544) 9.6558 + 0.7491 = 10.4049
		worse: [[[2, 60], [2, 62], [2, 146]], null], // (0.379456) 9.6558 + 0.7589 = 10.4147
		'back, and both the others on a line': [[[1, 990], [2, 20], [2, 10]], undefined], // 5 + 2 + 2 = 9, and a sheet more: 10
	};
	for (const [name, [page, gone]] of Object.entries(pages)) {
		const s = chapters({ stands, settled: { 'at 0.92': page } });
		assert.deepEqual(wentTo(s), gone === null ? [null, undefined, 2] : [0.92, gone, gone ? 2 : 1], name);
		const { part, held, afresh } = s.steps()[0];
		assert.deepEqual([part, held, afresh], [2, 60, gone === null ? { at: [0.92, 0.85], why: 'settled afresh it saves no sheet' } : true], name);
	}
	// (back, and not better: 7 + 1.8432 = 8.8432 stand, and 6 + 2 + 2 = 10 with both the others on a line)
	const dearer = chapters({ stands: [[2, 60], [2, 400], [3, 300]], settled: { 'at 0.92': [[1, 990], [2, 20], [3, 10]] } });
	assert.deepEqual([wentTo(dearer), dearer.steps()[0].part, dearer.steps()[0].afresh.why], [[null, undefined, 2], 2, 'settled afresh it saves no sheet']);
	// a last sheet behind its break counts for nothing, whatever it holds: nothing brings it back
	const behind = chapters({ stands: [[2, 60], [3, 300], [1, 100]], settled: { 'at 0.92': [[2, 60], [2, 300], [1, 100]] } });
	assert.deepEqual(wentTo(behind), [0.92, 'none', 2]);
});

test('a page kept from a settle in the dark ends nothing: the spaces with the list in columns are looked at, and where the look vouches for them settled, as if no page were kept', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "A page kept from a settle in the dark ends nothing, and what a look vouches for is tried after it as it always was. (A page drawn by lot that the list and the spaces save two sheets of at 85% was
	// kept one sheet shorter, on a seventh of a last sheet, by a settle in the dark that came first and spent the time.)"
	const set = ', list in 2';
	const page = (look, settled) => chapters({ stands: FOUR.stands, list: BESIDE, look: ({ columns }) => (columns > 1 ? look : null), settled: { 'at 0.92': FOUR.none, ...settled } });
	const until = ['last at 1', 'last at 0.85', ...DARK, `last at 0.85${set}`];
	const two = [[2, 60], [2, 62], [3, 300], [2, 900]]; // nine sheets, and the one asked about is back
	// The time is spent by the two settles from the spaces alone. The look with the list has the last sheet back: 100 px of the list and 14.67 of the closing lines are given at any factor, 45.33 are wanted of 1000 + 150 - 900 - 114.67: 0.95
	const back = page(FOUR.asked, { [`at 0.945${set}`]: FOUR.none, [`at 0.85${set}`]: two });
	assert.deepEqual(wentTo(back), [0.85, undefined, 4], 'a page to keep with the list, and the least factor is settled all the same');
	assert.deepEqual(back.said, [...until, ...['last at 0.945', 'settle at 0.945', 'last at 0.945', 'settle at 0.85', 'last at 0.85'].map((what) => what + set)]);
	assert.deepEqual(back.steps(), [{ sheets: 11, held: 150, room: 0, saved: true, factor: 0.85, type: 0.97, list: 2, to: 9, tokens: 38 }]);
	// a look that has a sheet fewer and not that one: 45.33 of 885.33 are 0.99, and the way is reckoned and settled as well
	const unsure = page(FOUR.none, { [`at 0.99${set}`]: FOUR.asked });
	assert.deepEqual(wentTo(unsure), [0.99, undefined, 3]);
	assert.deepEqual(unsure.said, [...until, ...['last at 0.99', 'settle at 0.99', 'last at 0.99'].map((what) => what + set)]);
	// (from there on it is past a page that a look had vouched for: no time is left for the least factor. Of the two pages of ten sheets the first one stands, the list in one column)
	const past = page(FOUR.none, { [`at 0.99${set}`]: FOUR.none, [`at 0.85${set}`]: FOUR.asked });
	assert.deepEqual([wentTo(past), past.list.hasAttribute('data-pe-end-cols')], [[0.92, 'none', 3], false]);
	assert.deepEqual(past.said, unsure.said);
	assert.equal(past.steps()[0].afresh, true, 'it is the page of a settle in the dark');
	// and one from the way with the list that has a sheet less stands with the list in columns, as that settle had it: answered where nothing is left to ask, and made again from its notes where the asking goes on past it
	const fewer = page(FOUR.none, { [`at 0.99${set}`]: FOUR.noneOfTwo });
	assert.deepEqual([wentTo(fewer), fewer.list.getAttribute('data-pe-end-cols')], [[0.99, 'none', 3], '2']);
	assert.deepEqual(fewer.steps(), [{ sheets: 11, held: 150, room: 0, saved: true, gone: 'none', factor: 0.99, type: 0.998, list: 2, to: 9, tokens: 38 }]);
	const again = page(FOUR.asked, { [`at 0.945${set}`]: FOUR.noneOfTwo });
	assert.deepEqual([wentTo(again), again.list.getAttribute('data-pe-end-cols'), again.restored], [[0.945, 'none', 4], '2', [`at 0.945${set}`]]);
	assert.deepEqual(again.said, back.said);
});

test('past a page kept from a settle that a look had vouched for, the way with the list is looked at once: settled as ever where its look has the sheet back, else as far as the time buys it, and where it buys none it is not even reckoned', () => {
	// lastsheet.js > lastSheet: "past a page that would do, a way whose look has not the sheet that was asked about back is a try in the dark, and the time buys none: the looks that reckon a factor are spared"
	const set = ', list in 2';
	const page = (withList, settled = {}) => chapters({ stands: FOUR.stands, list: BESIDE, look: ({ columns }) => (columns > 1 ? withList : FOUR.none), settled: { [`at ${UNSURE}`]: FOUR.none, ...settled } });
	const alone = ['last at 1', 'last at 0.85', `last at ${UNSURE}`, `settle at ${UNSURE}`, `last at ${UNSURE}`];
	const [again, look] = [['settle at 0.85', 'last at 0.85'], `last at 0.85${set}`];
	const withIt = (...said) => said.map((what) => what + set);
	const saved = { [`at 0.945${set}`]: FOUR.asked, [`at 0.99${set}`]: FOUR.asked, [`at 0.85${set}`]: FOUR.asked };
	// no time: the least factor is not settled from the spaces alone, and of the way with the list nothing is laid out but the look
	const none = page(FOUR.none, saved);
	assert.deepEqual([wentTo(none, { measures: DEAR }), none.said], [[UNSURE, 'none', 1], [...alone, look]]);
	// one settle: the spaces alone have it, and the list is where it was
	const one = page(FOUR.none, saved);
	assert.deepEqual([wentTo(one, { measures: ONE }), one.said], [[UNSURE, 'none', 2], [...alone, ...again, look]]);
	// two: one is left for the way with the list, which is reckoned (0.99) and settled once, not twice
	const two = page(FOUR.none, saved);
	assert.deepEqual([wentTo(two), two.said], [[0.99, undefined, 3], [...alone, ...again, look, ...withIt('last at 0.99', 'settle at 0.99', 'last at 0.99')]]);
	const spent = page(FOUR.none, { [`at 0.99${set}`]: FOUR.none, [`at 0.85${set}`]: FOUR.asked });
	assert.deepEqual([wentTo(spent), spent.said], [[UNSURE, 'none', 3], two.said]);
	// a look that has it back, and no time at all: both settles are made
	const back = page(FOUR.asked, { ...saved, [`at 0.945${set}`]: FOUR.none });
	assert.deepEqual([wentTo(back, { measures: DEAR }), back.said], [[0.85, undefined, 3], [...alone, look, ...withIt('last at 0.945', 'settle at 0.945', 'last at 0.945', 'settle at 0.85', 'last at 0.85')]]);
	// a look that saves nothing: the least factor alone, where one settle is left (AFRESH_FACTORS), and no more
	const vain = page(null, saved);
	assert.deepEqual([wentTo(vain), vain.said], [[0.85, undefined, 3], [...alone, ...again, look, ...withIt(...again)]]);
	assert.equal(vain.steps()[0].afresh, true);
	const vainly = page(null, saved);
	assert.deepEqual([wentTo(vainly, { measures: ONE }), vainly.said], [[UNSURE, 'none', 2], [...alone, ...again, look]]);
});

test('a page kept that cannot be made again is let go: the settle that stood is made again, and the step says what came of each way, that the way with the list was not settled past such a page among it', () => {
	// lastsheet.js, THE CONTRACT: "'a page that would do is kept, and the time buys no more' is the reason of a way that was not settled past such a page, told only where that page could not be made again"
	const make = () => chapters({ stands: FOUR.stands, list: BESIDE, look: () => FOUR.none, settled: { [`at ${UNSURE}`]: FOUR.none } });
	const told = {
		sheets: 11, held: 150, room: 0, saved: false, why: 'settled afresh it ends on a few lines all the same', factor: UNSURE,
		both: { why: 'a page that would do is kept, and the time buys no more', factor: 0.85 },
	};
	// (the notes of the settle that stood are asked for after the settles of the spaces alone, those of the page kept at the end, then the first ones once more)
	const s = make();
	const before = asItStands(s);
	assert.equal(s.run({ measures: DEAR, ledger: lostRedo(s, 2) }), null);
	assert.deepEqual([s.steps(), s.restored], [[told], []], 'nothing of the page kept is put back');
	assertUntouched(s, before);
	// and where the first settle cannot be made again either the page is settled once more, as it was first
	const lost = make();
	const [first, last] = [runOf(), runOf()];
	const { run, ...answer } = lost.run({ measures: DEAR, ledger: lostRedo(lost, 2, 3), next: [first, last] });
	assertSame(run, last);
	assert.deepEqual([answer, lost.madeBy()], [{ factor: 1, from: 11, to: 11 }, 'at 1']);
	assert.equal(lost.held.atSettle.at(-1).page, lost.fresh, 'no token, the list in one column, nothing of the halves that were made again');
	assert.deepEqual(lost.steps(), [{ ...told, why: 'the first settle could not be made again' }]);
	// and asked after the tries against holes it says that too ("`late: true` that the asking came after the tries against holes"): a page is kept from the first settle with the list in columns, and the second, no better one, ends the asking (so the page that is kept is the first that is asked for)
	const late = chapters({ stands: FOUR.stands, list: BESIDE, settled: { 'at 0.92, list in 2': FOUR.another, 'at 0.85, list in 2': FOUR.none } });
	assert.equal(late.run({ late: true, ledger: lostRedo(late, 1, 2) }).factor, 1);
	assert.deepEqual(late.steps(), [{ sheets: 11, held: 150, room: 0, saved: false, why: 'the first settle could not be made again', late: true }]);
});

test('a page that would do is kept past the asking only where every change of it was noted, and a caller that keeps nothing beside the page is asked for nothing', () => {
	const page = (own = {}) => chapters({ ...own, stands: FOUR.stands, settled: { 'at 0.92': FOUR.another, 'at 0.85': FOUR.none } });
	// (since() is asked for the settle that stood, then for each page that would do, is better than the one kept, and has the asking go on past it)
	const second = page();
	assert.deepEqual(wentTo(second, { ledger: unnoted(second, 2) }), [0.85, 'none', 2], 'the first cannot be made again, and the next, past which nothing is left to ask, stands: it needs no notes');
	// (with a list beside it the asking goes on past that one as well: a way is left to ask)
	const neither = page({ list: BESIDE });
	assert.deepEqual(wentTo(neither, { ledger: unnoted(neither, 2, 3) }), [null, undefined, 2]);
	assert.deepEqual(neither.steps()[0].afresh, { at: [0.92, 0.85], why: 'settled afresh it ends on a few lines all the same' });
	const third = page({ list: BESIDE });
	assert.deepEqual([wentTo(third, { ledger: unnoted(third, 2) }), third.restored], [[0.85, 'none', 2], ['at 0.85']], 'the ground: with its notes it stands, made again after that way was looked at');
	// (and past such a page, which a look had vouched for, the way with the list is laid out once where the time buys no more: nothing of that look is left on the page that stood either)
	const looked = chapters({ stands: FOUR.stands, list: BESIDE, look: () => FOUR.none, settled: { [`at ${UNSURE}`]: FOUR.none } });
	assert.deepEqual(wentTo(looked, { ledger: unnoted(looked, 2), measures: DEAR }), [null, undefined, 1]);
	assert.deepEqual([looked.said.at(-1), looked.steps()[0].both], ['last at 0.85, list in 2', { why: 'a page that would do is kept, and the time buys no more', factor: 0.85 }]);
	const plain = page();
	assert.deepEqual([plain.run({ keeps: false }).factor, plain.madeBy(), plain.restored], [0.92, 'at 0.92', []]);
	// a page with a hole more than the page had, or with a piece turned that it had not, is none to keep either
	for (const [run, why] of [[runOf(0.5), 'it saves a sheet and leaves a hole'], [TURNED, 'it saves a sheet and turns a piece the page had not turned']]) {
		const s = page();
		assert.equal(s.run({ next: run }), null);
		assert.equal(s.steps()[0].afresh.why, why);
	}
	// (nor one that does not end firm: it is not looked at)
	const loose = page();
	assert.equal(loose.run({ next: UNSETTLED }), null);
	assert.deepEqual([loose.said.slice(2), loose.steps()[0].afresh], [['settle at 0.92', 'settle at 0.85'], { at: [0.92, 0.85], why: 'settled afresh it does not end firm' }]);
});

test('the ends of the parts are read after a settle only where the page has a sheet fewer', () => {
	// lastsheet.js > lastSheet: "what ends on a few lines on the page settled afresh, where it has a sheet fewer"
	const looks = (settled) => {
		const s = chapters({ stands: FOUR.stands, settled });
		s.run();
		return s.looks();
	};
	// (the look, the least factor, and one after each of the two settles)
	assert.deepEqual(looks({}), [1]);
	assert.deepEqual(looks({ 'at 0.92': [[2, 60], [2, 62], [3, 300], [5, 150]] }), [1], 'nor where it has one more');
	assert.deepEqual(looks({ 'at 0.92': FOUR.none }), [1, 3]);
	assert.deepEqual(looks({ 'at 0.85': FOUR.none }), [1, 4]);
	assert.deepEqual(looks({ 'at 0.92': FOUR.none, 'at 0.85': FOUR.worse }), [1, 3, 4]);
});

// ---------------------------------------------------------------- what a page is held to cost

test('how short an end is: in full where it fills a twentieth of its sheet or less, not at all from three tenths on, and by the square between them', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "an end counts in full where it fills SHORT_FULL of its sheet or less (a line or two), not at all from SHORT_FROM on, and by the square in between (shortness)"
	for (const share of [0, 1e-9, 0.01, 0.02, 0.049, 0.05, -0.2]) assert.equal(shortness(share), 1, `${share}: in full`);
	for (const share of [0.3, 0.3000001, 0.31, 0.5, 1, 2, Infinity]) assert.equal(shortness(share), 0, `${share}: not at all`);
	// (what cannot be read is no reason against a page)
	for (const share of [Number.NaN, undefined]) assert.equal(shortness(share), 0, String(share));
	// half way it is a quarter, not a half; and as shortness() itself says: "0.64 for a tenth of a sheet, 0.16 for a fifth, 0.04 for a quarter"
	const near = (share, says) => assert.ok(Math.abs(shortness(share) - says) < 1e-12, `${share}: ${shortness(share)}, not ${says}`);
	for (const [share, says] of [[0.175, 0.25], [0.1, 0.64], [0.2, 0.16], [0.25, 0.04], [0.15, 0.36], [0.2375, 0.0625], [0.1125, 0.5625], [0.06, 0.9216], [0.27, 0.0144]]) near(share, says);
	// no step at either edge, and never more for an end that holds more
	assert.ok(shortness(0.0501) < 1 && shortness(0.0501) > 0.999, 'just over a twentieth');
	assert.ok(shortness(0.2999) > 0 && shortness(0.2999) < 1e-6, 'just under three tenths');
	let last = 1;
	for (let share = 0; share <= 0.4; share += 0.0005) {
		const now = shortness(share);
		assert.ok(now <= last && now >= 0, `${share}: ${now} after ${last}`);
		if (share > 0.0505 && share < 0.2995) assert.ok(now < last, `${share}: less than an end that holds less`);
		last = now;
	}
});

/** What a page of chapters() is held to cost, worked out apart from the module: its sheets, and two of them for each end by how short it is. `behind`: its last sheet stands behind a break, and does not count. */
const costs = (parts, behind = false) =>
	parts.reduce((sum, [sheets]) => sum + sheets, 0) + 2 * parts.slice(0, behind ? -1 : undefined).reduce((sum, [, px]) => sum + (px >= 300 ? 0 : px <= 50 ? 1 : ((300 - px) / 250) ** 2), 0);

/** The same page's sheets, what its ends weigh (its price less its sheets), and how many of its ends are bare and how many as good as bare (NO NEW BARE END): 50 px of a sheet or less, and 80. (A part of one sheet came over no edge: it has no such end.) */
const sheetsOf = (parts) => parts.reduce((sum, [sheets]) => sum + sheets, 0);
const weightOf = (parts, behind = false) => costs(parts, behind) - sheetsOf(parts);
const endsUnder = (px) => (parts) => parts.filter(([sheets, held]) => sheets > 1 && held !== null && held <= px).length;
const [bareOf, nearOf] = [endsUnder(50), endsUnder(80)];

/** How a page fares that a settle in the dark at 0.92 leaves of another: 'the answer', the `gone` of a page that is kept, or why it is no page; 0.85 leaves the page as it was. */
function fares(stands, page, own = {}, how = {}) {
	const s = chapters({ ...own, stands, settled: { 'at 0.92': page } });
	const [factor, gone] = wentTo(s, how);
	return factor === null ? null : gone || 'the answer';
}

/**
 * Pages whose prices lie a quarter of a sheet apart to the last figure: every end of them is at 175 px (a quarter short, half a sheet), 237.5 (a sixteenth, an eighth of a sheet), 112.5 (nine sixteenths, nine eighths), 400 (nothing) or
 * 900. `stands`: nine sheets and 0.5, so a better page is held to cost 9.25 at the most. `kept`: a sheet fewer with that end as it was and 0.75 more in its other ends, 9.25; `back`: that end back, and 1.25 in the others, 9.25. `more` and `moreBack` are
 * the same with five sheets more where the page stands, so that five go and not one.
 */
const onEdge = (hair = 0) => ({
	stands: [[2, 400], [2, 400], [2, 400], [3, 175]],
	kept: [[2, 175], [2, 237.5], [2, 237.5 - hair], [2, 175]],
	back: [[2, 112.5 - hair], [2, 237.5], [2, 400], [2, 900]],
	more: [[2, 400], [2, 400], [2, 400], [7, 175]],
});

test('a page with a sheet fewer is better where it is held to cost less by a quarter of a sheet, exactly that is enough, and a hair under it is not', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "A page is BETTER than the one that stands where it has fewer sheets and is held to cost less by WORTH of a sheet or more"
	const [edge, over] = [onEdge(), onEdge(0.1)];
	assert.deepEqual([costs(edge.stands), costs(edge.kept), costs(edge.back)], [9.5, 9.25, 9.25], 'the ground: worked out by hand');
	assert.deepEqual([fares(edge.stands, edge.kept), fares(edge.stands, over.kept)], ['none', null], 'one to keep');
	assert.deepEqual([fares(edge.stands, edge.back), fares(edge.stands, over.back)], ['the answer', null], 'the sheet that was asked about is back: held to the same price');
	// (an end counts by the share of the sheet it is laid out on: with sheets half as high, and every end half as far down them, the edge is where it was)
	const halved = (parts) => parts.map(([sheets, held]) => [sheets, held / 2]);
	assert.deepEqual([edge.kept, over.kept, edge.back, over.back].map((page) => fares(halved(edge.stands), halved(page), { sheet: H / 2 })), ['none', null, 'the answer', null], 'sheets of 500 px');
	// and what is said of the one that is not
	const s = chapters({ stands: edge.stands, settled: { 'at 0.92': over.back, 'at 0.85': over.back } });
	assert.equal(s.run(), null);
	assert.deepEqual(s.steps()[0].afresh, { at: [0.92, 0.85], why: 'it saves a sheet and leaves another that holds little' });
});

test('and it has fewer sheets: one that is held to cost less by whole sheets, with as many sheets as it had or more, is no page', () => {
	// 6 + 1.8432 + 0.72 = 8.5632 stand; with the first part's end back and a sheet more in the last part 6.72, with two more 7.72
	const stands = [[2, 60], [4, 150]];
	assert.deepEqual([fares(stands, [[1, 990], [5, 150]]), fares(stands, [[1, 990], [6, 150]]), fares(stands, [[1, 990], [5, 900]])], [null, null, null]);
	assert.equal(fares(stands, [[1, 990], [4, 150]]), 'another', 'the ground: with a sheet fewer it is one to keep');
});

test('of the sheets a page saves one counts: with five sheets fewer the very same edge holds as with one, though the page is held to cost four sheets less than that', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "Of the sheets it saves ONE counts in that (cheaper): the spaces are there to bring a few lines back, and what more they save in paper is no reason for an end that holds less"
	const [edge, over] = [onEdge(), onEdge(0.1)];
	assert.deepEqual([costs(edge.more), costs(edge.kept)], [13.5, 9.25], '9.25 and four sheets more is 13.25');
	assert.deepEqual([fares(edge.more, edge.kept), fares(edge.more, over.kept)], ['none', null], 'one to keep');
	assert.deepEqual([fares(edge.more, edge.back), fares(edge.more, over.back)], ['the answer', null]);
	// and with two, where the second counts for nothing: 10.5 stand
	const two = [[2, 400], [2, 400], [2, 400], [4, 175]];
	assert.deepEqual([fares(two, edge.kept), fares(two, over.kept), fares(two, edge.back), fares(two, over.back)], ['none', null, 'the answer', null]);
});

test('the pages the rule was made by: 58 sheets stand against 57 and against 53 with ends that hold less, 21 against 20; and 42 sheets come from 43', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "A long public page in large type with its sections on new sheets came to 57 sheets from 58 at 95.5%, and three of its sections then ended on a sheet that held a fifteenth: held to cost 62.6 sheets
	// against 59.4, it stands at 58. At 85% the same page has 53 sheets, and ends that hold 16%, 14% and a fifteenth of a sheet where they held 29%, 15% and 15%: 56.2 with every sheet counted, 60.2 with one, and it stands at 58."
	// Its ends: 0.0016, 0.36 and 0.36 short, twice 0.7216 is 1.44; then 24, 28, 7, 7, 7 and 22 hundredths, 0.0576 + 0.0064 + 3 * 0.8464 + 0.1024 = 2.7056; then 0.3136 + 0.4096 + 0.8711 = 1.5943
	const long = [[10, 290], [8, 150], [8, 400], [8, 400], [8, 400], [8, 900], [8, 150]];
	const fewer = [[10, 240], [8, 280], [8, 70], [8, 70], [8, 70], [8, 400], [7, 220]];
	const fewest = [[9, 160], [8, 140], [7, 200 / 3], [7, 400], [7, 400], [8, 900], [7, 900]];
	const near = (parts, says) => assert.ok(Math.abs(costs(parts) - says) < 0.005, `${costs(parts)}, not ${says}`);
	[[long, 59.44], [fewer, 62.41], [fewest, 56.19]].forEach(([parts, says]) => near(parts, says));
	assert.deepEqual([fares(long, fewer), fares(long, fewest)], [null, null]);
	// (the ground: 57 sheets and the ends as they were, or 53 so, are better)
	assert.deepEqual([fares(long, [[9, 290], ...long.slice(1)]), fares(long, [[5, 290], ...long.slice(1)])], ['none', 'none']);
	// "Another came to 20 from 21, one section then ending on a line where it had filled a fifth of a sheet: it stands at 21": 21 + 2 * (0.1296 + 0.1296 + 0.64) = 22.80 and 20 + 2 * (1 + 0.64) = 23.28
	const [stands, line] = [[[7, 210], [7, 210], [7, 100]], [[7, 20], [6, 400], [7, 100]]];
	[[stands, 22.8], [line, 23.28]].forEach(([parts, says]) => near(parts, says));
	assert.equal(fares(stands, line), null);
	// "one that went from 27% to 24% was a new short sheet": it is no reason against a page that is a sheet shorter
	assert.equal(fares([[2, 270], [2, 60], [3, 150]], [[2, 240], [1, 900], [3, 150]]), 'another');
});

test('what counts in the price: the page\'s own end, unless a break the page asks for opens its last sheet; every part\'s end up to three tenths of a sheet, one that holds more than a quarter with them', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "The ends are the earlier parts' (holes.js > thinEnds) and the page's own, unless a break opens its last sheet"
	// the page's own: 6 + 0.72 = 6.72 stand. With 20 px on the last of five sheets it is 7, with 150 it is 5.72
	assert.deepEqual([fares([[3, 400], [3, 150]], [[3, 400], [2, 20]]), fares([[3, 400], [3, 150]], [[3, 400], [2, 150]])], [null, 'none']);
	// (also where a part's end is what is asked about: 6 + 1.8432 = 7.8432 stand, 5 + 1.8432 + 0.4608 = 7.3040 with 180 px on the last sheet and 5 + 1.8432 + 0.8192 = 7.6624 with 140)
	assert.deepEqual([fares([[3, 60], [3, 400]], [[3, 60], [2, 180]]), fares([[3, 60], [3, 400]], [[3, 60], [2, 140]])], ['none', null]);
	// behind a break it is nothing to anyone: 250 px of the last part's one sheet come to 20, and to 990 from 20
	assert.equal(fares([[2, 60], [3, 400], [1, 250]], [[2, 60], [2, 400], [1, 20]]), 'none');
	// (nor of the page that stands: 9 + 0.5, whatever the 20 px on its last sheet are. 8 + 0.5 are kept, 8 + 1.75 are not, though they would be with two sheets more in what stands)
	const behind = [[2, 400], [3, 175], [3, 400], [1, 20]];
	assert.deepEqual([fares(behind, [[2, 400], [3, 175], [2, 400], [1, 990]]), fares(behind, [[2, 112.5], [3, 175], [2, 237.5], [1, 990]])], ['none', null]);
	// a page of one sheet has no last sheet that came over an edge: 2 + 1.28 = 3.28 stand, and one sheet with 20 px on it is held to cost 1, not 3. And the end of a page whose last thing stands on another sheet than the last cannot be read (0): it counts
	// nothing, and holds nothing little
	assert.deepEqual([fares([[2, 100]], [[1, 20]]), fares([[3, 400], [3, 150]], [[3, 400], [2, 0]])], ['the answer', 'the answer']);
	// an end between a quarter and three tenths counts, by little: on the edge a third of a hundredth of a sheet more is too much
	const { stands, kept } = onEdge();
	const with290 = (page) => [...page.slice(0, 3), [2, 290], page[3]];
	const with300 = (page) => [...page.slice(0, 3), [2, 300], page[3]];
	assert.deepEqual([fares(with300(stands), with300(kept)), fares(with300(stands), with290(kept)), fares(with290(stands), with290(kept))], ['none', null, 'none']);
});

test('which ends hold little: those of a quarter of a sheet at the most, the page\'s own among them. One that holds more counts in the price and is no end that is asked about, that is back or that has gone', () => {
	// lastsheet.js > priceOf: "`little`: what ends on at most LAST_FILL of a sheet"; "`ends`: those parts' ends"
	assert.equal(LAST_FILL, 0.25);
	// not asked about: a part that ends 251 px down its last sheet, and the page's own end so
	for (const [held, asked] of [[250, true], [250.5, false], [290, false]]) {
		const part = chapters({ stands: [[3, held], [3, 900]] });
		part.run();
		assert.deepEqual([part.said.length > 1, part.steps().length], [asked, asked ? 1 : 0], `a part's end of ${held} px`);
		const own = chapters({ stands: [[3, 900], [3, held]] });
		own.run();
		assert.deepEqual([own.said.length > 1, own.steps().length], [asked, asked ? 1 : 0], `the page's own end of ${held} px`);
	}
	// back: where the end that is asked about stands over a quarter of its sheet, though it counts in the price still
	assert.deepEqual([250, 250.5].map((px) => fares([[3, 400], [3, 150]], [[3, 400], [2, px]])), ['none', 'the answer']);
	assert.deepEqual([250, 250.5].map((px) => fares([[3, 60], [3, 400]], [[2, px], [3, 400]])), ['none', 'the answer']);
	// gone: "'another' end that held little is back, or 'none' of them": one of 251 px was none that held little
	assert.deepEqual([250, 250.5].map((px) => fares([[2, px], [2, 400], [3, 150]], [[1, 900], [2, 400], [3, 150]])), ['another', 'none']);
	assert.deepEqual([250, 250.5].map((px) => fares([[2, 200], [2, 400], [3, 150]], [[2, px], [2, 400], [2, 150]])), ['none', 'another'], 'and one that has come to hold more than a quarter is back');
});

test('a hole more than the page had, or a piece turned, is no better page whatever its price', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "at no price in holes (HOLES_SLACK) and with nothing turned"
	// (nine sheets, and every end that held little is back: 5.4 sheets cheaper)
	const best = [[1, 990], [1, 990], [3, 300], [4, 900]];
	const run = (first, next) => {
		const s = chapters({ stands: FOUR.stands, settled: { 'at 0.92': best, 'at 0.85': best } });
		const answer = s.run({ first, next });
		return answer ? answer.to : s.steps()[0].afresh.why;
	};
	const [hole, turned] = ['it saves a sheet and leaves a hole', 'it saves a sheet and turns a piece the page had not turned'];
	assert.deepEqual([run(runOf(), runOf()), run(runOf(), runOf(0.05)), run(runOf(), runOf(0.06)), run(runOf(0.3), runOf(0.35)), run(runOf(0.3), runOf(0.36)), run(runOf(), TURNED)], [9, 9, hole, 9, hole, turned]);
});

test('of two pages kept the first stays unless the later is held to cost less by a quarter of a sheet: exactly that is enough, a hair under is not; of the sheets the later has fewer one counts, and with more sheets it is held to its whole price', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "Of two such pages the first stays, which is the milder, unless the later one is held to cost less by WORTH or more"
	const stands = [[2, 50], [2, 400], [2, 400], [5, 175]]; // 11 + 2 + 0.5 = 13.5
	const which = (first, second) => {
		assert.deepEqual([costs(first) + Math.max(10 - first.reduce((sum, [sheets]) => sum + sheets, 0), 0) <= 13.25, costs(second) + Math.max(10 - second.reduce((sum, [sheets]) => sum + sheets, 0), 0) <= 13.25], [true, true], 'the ground: both are pages to keep');
		const [factor] = wentTo(chapters({ stands, settled: { 'at 0.92': first, 'at 0.85': second } }));
		return factor;
	};
	const own = [2, 175];
	// on as many sheets: 8.75 and 8.5; and 8.500032
	const first = [[2, 237.5], [2, 237.5], [2, 400], own];
	assert.deepEqual([which(first, [[2, 400], [2, 400], [2, 400], own]), which(first, [[2, 299], [2, 400], [2, 400], own])], [0.85, 0.92]);
	// two sheets fewer, one of which counts: 10.75 and 9.5, which is 10.5 so; though the whole price is lower by 1.25
	const longer = [[2, 237.5], [2, 237.5], [2, 400], [4, 175]];
	assert.deepEqual([which(longer, [[2, 175], [2, 175], [2, 400], own]), which(longer, [[2, 175], [2, 175], [2, 299], own])], [0.85, 0.92]);
	// (and one sheet fewer, which counts: 9.75 and 9.5)
	assert.deepEqual([which([[2, 237.5], [2, 237.5], [2, 400], [3, 175]], [[2, 175], [2, 175], [2, 400], own]), which([[2, 237.5], [2, 237.5], [2, 400], [3, 175]], [[2, 175], [2, 175], [2, 299], own])], [0.85, 0.92]);
	// a sheet more: 9.75 on eight sheets and 9.5 on nine; two sheets more, 10.75 and 10.5
	const dear = [[2, 112.5], [2, 237.5], [2, 400], own];
	assert.deepEqual([which(dear, [[2, 400], [2, 400], [2, 400], [3, 175]]), which(dear, [[2, 299], [2, 400], [2, 400], [3, 175]])], [0.85, 0.92]);
	const dearer = [[2, 112.5], [2, 112.5], [2, 400], own];
	assert.deepEqual([which(dearer, [[2, 400], [2, 400], [2, 400], [4, 175]]), which(dearer, [[2, 299], [2, 400], [2, 400], [4, 175]])], [0.85, 0.92]);
});

test('of a page on which the sheet that was asked about stands and a later one that has it back the later is the better, but where its ends weigh more by a quarter of a sheet or more: exactly that is too much, a hair less is not', () => {
	// lastsheet.js > lastSheet, WHICH OF TWO PAGES THAT WOULD DO: "one that has the sheet that was asked about back is the better unless its ends weigh more by WORTH or more than those of the one on which it stays"
	// (11 + 3.875 stand; the first page weighs 1.5, and the later one 1.125 + 0.5 + 0.125, 1.75)
	const stands = [[2, 112.5], [2, 112.5], [2, 112.5], [5, 175]];
	const which = (px) => wentTo(chapters({ stands, settled: { 'at 0.92': [[2, 175], [2, 175], [2, 400], [4, 175]], 'at 0.85': [[2, 112.5], [2, 175], [2, px], [4, 900]] } }));
	assert.deepEqual([which(237.5), which(237.6)], [[0.92, 'another', 2], [0.85, undefined, 2]]);
});

test('whatever two settles leave, drawn by lot, the page that stands is the one the price and the bare ends say: worked out apart from the module', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: every sentence of it at once, on pages nobody chose. (A price or a weight that lies within a millionth of an edge is drawn again: the sums are not made in the same order here.)
	const px = [10, 30, 50, 50.5, 65, 80, 80.5, 95, 120, 150, 180, 200, 230, 245, 260, 280, 310, 500, 900];
	const [endings, WORTH] = [new Map(), 0.25];
	const over = (room) => (Math.abs(room) < 1e-6 ? null : room > 0);
	let barred = 0; // the pages that a new bare end alone turned down
	const cheaper = (page, than) => over(costs(than) - WORTH - costs(page) - Math.max(sheetsOf(than) - sheetsOf(page) - 1, 0));
	const beats = (page, than) => {
		const pays = cheaper(page, than);
		if (!(bareOf(page) > nearOf(than))) return pays;
		barred += pays ? 1 : 0;
		return pays === null ? null : false;
	};
	// IN RESERVE: "a page that is refused for its new bare end ALONE, that would else be the better one by the price, and that has at least RESERVE_ENDS ends fewer that hold LAST_FILL or less than the page that stands ... (the first such page that is settled), and it is the answer where nothing else is better"
	const little = endsUnder(250);
	const spared = (page, stands) => sheetsOf(page) < sheetsOf(stands) && bareOf(page) > nearOf(stands) && cheaper(page, stands) && little(page) <= little(stands) - 2;
	let drawnAll = 0;
	let [taken, passed] = [0, 0]; // the pages that stand from the reserve, and those in reserve that a better one was found after or before
	// (500 pages of two to four parts; and 300 of four or five that nearly all end on little, as sections do that begin new sheets)
	for (let seed = 1; drawnAll < 800 && seed < 8000; seed += 1) {
		const next = lot(seed);
		const sections = drawnAll >= 500;
		const some = () => (sections && next(4) ? [95, 120, 150, 180, 200][next(5)] : px[next(px.length)]);
		const stands = [...Array.from({ length: (sections ? 3 : 1) + next(sections ? 2 : 3) }, () => [2 + next(3), some()]), [2 + next(3), px[next(14)]]];
		// (each part as it was, or shorter by a sheet or two, or a sheet longer; it ends as it did or elsewhere. A last part of one sheet stands behind its break: that is another test's)
		const settle = () => stands.map(([sheets, held], at) => [Math.max(at === stands.length - 1 ? 2 : 1, sheets + [0, 0, -1, -1, -2, 1][next(6)]), next(3) ? (sections && next(3) ? [30, 500, 900, 900][next(4)] : some()) : held]).map(([sheets, held]) => [sheets, sheets === 1 ? 900 : held]);
		const pages = [settle(), settle()];
		const back = (page) => page.at(-1)[1] > 250;
		const better = pages.map((page) => (sheetsOf(page) < sheetsOf(stands) ? beats(page, stands) : false));
		// ("one that has the sheet that was asked about back is the better unless its ends weigh more by WORTH or more than those of the one on which it stays; ... of two on which it stays, the one that is held to cost less by WORTH or more")
		const later = !better[0] || !better[1] ? better[1] : back(pages[1]) ? over(weightOf(pages[0]) + WORTH - weightOf(pages[1])) : beats(pages[1], pages[0]);
		if (better.includes(null) || later === null) continue;
		drawnAll += 1;
		const kept = better[0] && back(pages[0]) ? 0 : later ? 1 : better[0] ? 0 : null;
		const first = pages.findIndex((page) => spared(page, stands));
		if (first >= 0 && kept === null) taken += 1;
		else if (first >= 0) passed += 1;
		const which = kept === null && first >= 0 ? first : kept;
		const s = chapters({ stands, settled: { 'at 0.92': pages[0], 'at 0.85': pages[1] } });
		const [factor, gone, settles] = wentTo(s, { reserved: kept === null });
		const about = `lot ${seed}: ${JSON.stringify([stands, ...pages])}`;
		assert.equal(factor, which === null ? null : [0.92, 0.85][which], about);
		assert.equal(settles, better[0] && back(pages[0]) ? 1 : 2, about);
		// (an end that held little, but for the one that is asked about, and that holds more than a quarter now)
		const freed = (page) => stands.slice(0, -1).some(([sheets, held], at) => sheets > 1 && held <= 250 && !(page[at][0] > 1 && page[at][1] <= 250));
		const says = which === null || back(pages[which]) ? undefined : freed(pages[which]) ? 'another' : 'none';
		assert.equal(gone, says, about);
		const ending = `${which}, ${says}`;
		endings.set(ending, (endings.get(ending) || 0) + 1);
	}
	assert.equal(drawnAll, 800);
	assert.deepEqual([...endings.keys()].sort(), ['0, another', '0, none', '0, undefined', '1, another', '1, none', '1, undefined', 'null, undefined'], 'every ending was drawn');
	assert.ok(barred >= 10 && taken >= 10 && passed >= 5, `${barred} pages were turned down for a new bare end alone, ${taken} of them stand from the reserve and ${passed} gave way to a better one`);
});

test('what a page is held to cost is read in the layout that is up, in boxes: a dozen of them a sheet at the most, and none of them where the spaces have given or where a look has no sheet fewer', () => {
	// holes.js > thinEnds: "Boxes are read for every sheet, a dozen each; styles only where a sheet ends that thin"; lastsheet.js > lastSheet: "Not where the spaces have given: nothing is settled then"; "asked only of one with a sheet fewer"
	const read = (how, look) => {
		const s = chapters({ stands: [[4, 900], [4, 100]], list: { ...BESIDE, high: 20 }, look });
		s.run({ more: runOf(), measures: DEAR, ...how });
		return [s.said[1], s.read()];
	};
	// (at 0.85 as it stood; at 0.85 with a sheet fewer; and as a page whose spaces have given)
	const [[, stood], [, fewer], [, given]] = [read({}), read({}, () => [[4, 900], [3, 100]]), read({ spaces: false })];
	assert.equal(given.length, 1, 'one layout');
	const [first, look] = [stood[0] - given[0], fewer[1] - stood[1]];
	assert.ok(first > 0 && first <= 8 * 12, `${first} boxes more on the eight sheets that stand`);
	assert.ok(look > 0 && look <= 7 * 12, `${look} boxes more on the seven of the look`);
});

// ---------------------------------------------------------------- no new bare end

/**
 * Pages of parts for the ends that are bare. 11 sheets stand, their first part's end `held` px down its second sheet and the page's own 150 px (0.72 of a sheet) down the last, the one that is asked about; `left(px, own)` has a sheet fewer, that part's end at
 * `px` and the page's own at `own`. An end of 50 px or less counts two sheets, one of 100 px 1.28, of 80 px 1.5488. So with `held` at 100 it is 13 that stand, and 12 with a line in the place of that end and the last sheet back: cheaper by a whole sheet.
 */
const elevenWith = (held) => [[2, held], [2, 900], [3, 300], [4, 150]];
const left = (px, own = 900) => [[2, px], [2, 900], [3, 300], [3, own]];

test('a page with a new bare end is no better page, however little it is held to cost: an end of a twentieth of a sheet or less is bare, exactly that among them', () => {
	// lastsheet.js, NO NEW BARE END: "a page that has more ends of SHORT_FULL or less (`bare`) than the page it is held against has ends of BARE_NEAR or less (`near` ...) is never the better one for a sheet"
	const at = (px) => fares(elevenWith(100), left(px));
	assert.deepEqual([costs(elevenWith(100)), costs(left(50))], [13, 12], 'the ground: a whole sheet cheaper');
	assert.deepEqual([at(20), at(50), at(50.1), at(70)], [null, null, 'the answer', 'the answer'], 'a part\'s end');
	// the page's own last sheet: the very end that is asked about, a sheet up and on a line there. 11 + 1.28 stand, 10 + 2 are left, cheaper by a quarter of a sheet and more
	const own = (px) => fares([[2, 900], [2, 900], [3, 300], [4, 100]], [[2, 900], [2, 900], [3, 300], [3, px]]);
	assert.deepEqual([own(20), own(50), own(50.1)], [null, null, 'none'], 'the page\'s own end');
	// "unless a break opens it": the closing lines alone behind a break of the page's own are no end of a text
	const behind = (px) => fares([[2, 900], [3, 100], [1, 100]], [[2, 900], [2, 900], [1, px]]);
	assert.deepEqual([behind(20), behind(100)], ['the answer', 'the answer']);
	// (sheets half as high, and every end half as far down them: the share decides)
	const halved = (parts) => parts.map(([sheets, held]) => [sheets, held / 2]);
	assert.deepEqual([50, 50.1].map((px) => fares(halved(elevenWith(100)), halved(left(px)), { sheet: H / 2 })), [null, 'the answer']);
	// "never the better one": with five sheets fewer as with one, and the one other end that held little back ("One short end fewer is no reason", IN RESERVE; with two it is another matter: the tests of the reserve below)
	const five = [[[2, 20], [1, 900], [2, 300], [2, 900]], [[2, 51], [1, 900], [2, 300], [2, 900]]];
	assert.deepEqual(five.map((page) => fares(elevenWith(100), page)), [null, 'the answer']);
	const third = [[2, 100], [2, 100], [3, 300], [4, 150]];
	assert.deepEqual(five.map((page) => fares(third, page, {}, { reserved: page === five[0] })), ['the answer', 'the answer'], 'two others back: the first is taken from the reserve');
	// and what is told of such a page is what is told of any that is no better
	const s = chapters({ stands: elevenWith(100), settled: { 'at 0.92': left(50), 'at 0.85': left(50) } });
	assert.equal(s.run(), null);
	assert.deepEqual(s.steps()[0].afresh, { at: [0.92, 0.85], why: 'it saves a sheet and leaves another that holds little' });
});

test('what is asked about counts in the price, and what is bare counts in full: an end of a quarter of a sheet, the most that is asked about, is short, and the ends that are bare are those that are short in full', () => {
	// lastsheet.js, HOW TO CHANGE IT: "LAST_FILL must not be above SHORT_FROM"; "Which end is bare is SHORT_FULL as well, and which is as good as bare BARE_NEAR"
	for (let px = 1; px <= LAST_FILL * H; px += 1) assert.ok(shortness(px / H) > 0, `an end of ${px} px is asked about, and one that is back is worth something`);
	assert.ok(Math.abs(costs(elevenWith(250)) - costs(elevenWith(900)) - 0.08) < 1e-9, '2 * (50 / 250) squared');
	assert.deepEqual([0.0499, 0.05, 0.0501].map((share) => shortness(share) === 1), [true, true, false]);
	// (the same three as a part's end that was not as good as bare: bare, bare and not. 13 stand, one end that held little goes with each, and that is no reason for a bare one)
	assert.deepEqual([49.9, 50, 50.1].map((px) => fares(elevenWith(100), left(px))), [null, null, 'the answer']);
});

test('a bare end in the place of one that was as good as bare is taken: 80 px of a sheet of 1000 are that, and a hair more is not', () => {
	// lastsheet.js, NO NEW BARE END: "ends of BARE_NEAR or less (`near`: three lines, as good as bare already)"; "A bare end in the place of one that was as good as bare is the same page with a sheet fewer, and is taken."
	const from = (held) => fares(elevenWith(held), left(50));
	assert.deepEqual([from(50), from(80), from(80.1), from(100)], ['the answer', 'the answer', null, null], 'a part\'s end, with one end fewer that holds little');
	// (such a page is the better one there and then. One that is taken for two short ends fewer is not: it waits in reserve till all is asked, and is made again. Three ends stand, the second's at 100 px)
	const three = (held) => [[2, held], [2, 100], [3, 300], [4, 150]];
	assert.deepEqual([[80, false], [80.1, true]].map(([held, reserved]) => fares(three(held), left(50), {}, { reserved })), ['the answer', 'the answer']);
	const own = (held) => fares([[2, 900], [2, 900], [3, 300], [4, held]], [[2, 900], [2, 900], [3, 300], [3, 50]]);
	assert.deepEqual([own(80), own(80.1)], ['none', null], 'the page\'s own end: 11 + 1.5488 stand, and 10 + 2 are left');
	// (they are counted, and not told apart: it may be another end that is bare then. One for one, and not two for one)
	const [stands, other, two] = [[[2, 80], [2, 200], [3, 300], [4, 150]], [[1, 900], [2, 20], [3, 300], [4, 900]], [[2, 20], [2, 20], [2, 300], [3, 900]]];
	assert.deepEqual([fares(stands, other), nearOf(stands), bareOf(two)], ['the answer', 1, 2]);
	// two ends as good as bare stand, 11 + 1.8432 + 1.8126 + 0.72 and two of a line are left, 9 + 4 and a sheet more: 15.3758 and 14. With one that good, 60 px and 81, 15.0980 stand, and the same 14 is no better page
	assert.deepEqual([fares([[2, 60], [2, 62], [3, 300], [4, 150]], two), fares([[2, 60], [2, 81], [3, 300], [4, 150]], two)], ['the answer', null]);
	// (SHORT_FULL is not above BARE_NEAR, HOW TO CHANGE IT: what is bare is as good as bare. A page that ends on a line loses a sheet and ends on a line)
	assert.deepEqual([fares([[2, 900], [2, 900], [3, 300], [4, 20]], [[2, 900], [2, 900], [3, 300], [3, 20]]), fares(elevenWith(20), left(20))], ['none', 'the answer']);
});

test('of two pages that would do the later is held against the one that is kept: with a new bare end beside that one it is not the better, though the page that stood had one as good as bare', () => {
	// lastsheet.js, NO NEW BARE END: "than the page it is held against": the page that is kept, once one is
	// (11 + 1.8432 + 0.72 stand, with an end of 60 px; the later page has nine sheets, a line where that end was, and the page's own end as it stood: 9 + 2.72. It is cheaper by more than a quarter of a sheet than either of the first ones, 10 + 1.28 + 0.72 and 10 + 1.5488 + 0.72)
	const later = [[2, 50], [2, 900], [3, 300], [2, 150]];
	const which = (first) => {
		const s = chapters({ stands: elevenWith(60), settled: { 'at 0.92': first, 'at 0.85': later } });
		return wentTo(s)[0];
	};
	for (const px of [80, 100]) assert.ok(costs(later) <= costs(left(px, 150)) - 0.25, 'the ground');
	assert.deepEqual([which(left(80, 150)), which(left(80.1, 150)), which(left(100, 150))], [0.85, 0.92, 0.92]);
	assert.equal(which(elevenWith(60)), 0.85, 'and where none is kept it is held against the page that stood');
});

test('the list in columns and a picture drawn smaller are asked for no price: the page whose sheet they save stands with a new bare end, and at whatever it is held to cost', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "One price for every page that is settled afresh FOR A SHEET. ... the list in columns or a picture drawn smaller is taken for the sheet it saves and the holes it leaves."
	// (13 stand, with no end as good as bare. The page they leave has a sheet fewer, the first part's end on a line, the second's on 60 px and the page's own where it was: 10 + 2 + 1.8432 + 0.72. Settled afresh the same page is no page)
	const [stands, after] = [elevenWith(100), [[2, 20], [2, 60], [3, 300], [3, 150]]];
	assert.deepEqual([costs(after) > costs(stands) + 1, bareOf(after), nearOf(stands), fares(stands, after)], [true, 1, 0, null], 'the ground: dearer, and with a new bare end');
	const listed = chapters({ stands, list: LONG, tried: ({ columns }) => (columns > 1 ? after : null) });
	const list = listed.run({ more: runOf() });
	assert.deepEqual([list.factor, list.list, list.from, list.to, listed.said.filter((what) => what.startsWith('settle'))], [1, 2, 11, 10, []]);
	const drawnLower = chapters({ stands, picture: 700, tried: ({ tall }) => (tall < 700 ? after : null) });
	const picture = drawnLower.run({ more: runOf() });
	assert.deepEqual([picture.factor, picture.picture < 1, picture.from, picture.to, drawnLower.said.filter((what) => what.startsWith('settle'))], [1, true, 11, 10, []]);
	// (a hole that the page had not is another matter: "and the holes it leaves")
	assert.equal(chapters({ stands, picture: 700, tried: ({ tall }) => (tall < 700 ? after : null) }).run({ more: runOf(0.5) }), null);
});

// ---------------------------------------------------------------- in reserve

/**
 * The one new bare end that is taken. SECTIONS are twelve sheets in four parts of three, each of which ends 150 px (0.72 of a sheet) down its last one: 12 + 2.88 stand, no end of them as good as bare, and a better page is held to cost 14.63 at the most. ended(...) is what is left of
 * them, an end a part: `null` as it was, else a sheet shorter and so many px down its last sheet. An end of 50 px counts two sheets, one of 900 nothing, and the last one is the page's own, which is asked about. reserved(stands, page) is fares() of a page that is taken from the reserve if at all; its
 * sheet asked about back is 'back' there, for such a page is never the answer at once.
 */
const ended = (...held) => held.map((px) => (px === null ? [3, 150] : [2, px]));
const SECTIONS = Object.freeze(ended(null, null, null, null));
function reserved(stands, page, how = {}) {
	const [factor, gone] = wentTo(chapters({ stands, settled: { 'at 0.92': page } }), { ...how, reserved: true });
	return factor === null ? null : gone || 'back';
}

test('a page that is refused for its new bare end alone is taken all the same where it has two ends fewer that hold a quarter of a sheet or less than the page that stands, the bare one among its own: one end fewer is no reason', () => {
	// lastsheet.js, IN RESERVE: "a page that is refused for its new bare end ALONE, that would else be the better one by the price, and that has at least RESERVE_ENDS ends fewer that hold LAST_FILL or less than the page that stands, is kept in reserve (the first such page that is settled), and it is the
	// answer where nothing else is better."; "One short end fewer is no reason: the line alone is the worse end of the two."; > spite: "`count`: how many it has itself, the bare one among them"
	const [two, one] = [ended(900, 900, 50, null), ended(900, null, 50, null)];
	assert.deepEqual([SECTIONS, two, one].map((page) => Number(costs(page).toFixed(4))), [14.88, 11.72, 13.44], 'the ground: nine sheets and ten, and both cheaper with one sheet fewer counted, 13.72 and 14.44');
	assert.deepEqual([nearOf(SECTIONS), bareOf(two), bareOf(one)], [0, 1, 1], 'and each with one new bare end');
	assert.deepEqual([reserved(SECTIONS, two), reserved(SECTIONS, one)], ['another', null], 'a line and an end of 150 px for four of those; a line and two for four');
	// (two more ends fewer; the bare end may be the one that is asked about, or that one may be back)
	assert.deepEqual([reserved(SECTIONS, ended(900, 900, 50, 900)), reserved(SECTIONS, ended(900, 900, null, 50)), reserved(SECTIONS, ended(900, 900, 900, 50))], ['back', 'another', 'another']);
	// three ends stand, or two: one line for three, and never one for two
	assert.deepEqual([reserved([[3, 900], ...SECTIONS.slice(1)], ended(900, 900, 50, 900)), reserved([[3, 900], [3, 900], [3, 150], [3, 150]], ended(900, 900, 50, 900))], ['back', null]);
	// two new ones for four: 100 px each stand, 12 + 5.12, and 8 + 4 are left
	assert.deepEqual([reserved(Array(4).fill([3, 100]), ended(50, 50, 900, 900)), reserved(Array(4).fill([3, 100]), ended(50, 50, 200, 900))], ['back', null]);
	// what holds little: 250 px of a sheet and not a hair more, on the page that is left as on the one that stands
	assert.deepEqual([250, 250.5].map((px) => reserved(SECTIONS, ended(900, px, 50, null))), [null, 'another'], 'the third end of the page that is left');
	assert.deepEqual([250, 250.5].map((px) => reserved([[3, px], ...SECTIONS.slice(1)], two)), ['another', null], 'the fourth of the one that stands');
	// and what is bare: 50 px (at 50.1 it is a better page like any other, and the first settle has it for the answer or keeps it)
	assert.deepEqual([reserved(SECTIONS, ended(900, 900, 50, 900)), fares(SECTIONS, ended(900, 900, 50.1, 900))], ['back', 'the answer']);
});

test('and it is held to the price of any page: cheaper by a quarter of a sheet, exactly that is enough and a hair under it is not, and of the sheets that it saves one counts', () => {
	// lastsheet.js, IN RESERVE: "that would else be the better one by the price"; > spite: "it has fewer sheets and would be the cheaper one, one saved sheet counted as ever"
	// (ends of 175 px count half a sheet, of 237.5 an eighth: 12 + 1.75 stand, so 13.5 is the most. With a sheet fewer 11 + 2 + 0.5 are that to the last figure, with two sheets fewer 10 + 2.5 and the second of them. An end of 299 px is a third of a ten thousandth of a sheet)
	const five = (last) => [[2, 175], [2, 175], [2, 175], [3, 237.5], [last, 237.5]];
	const left = (first, second, px = 400) => [[first, 900], [second, px], [2, 50], [2, 400], [3, 175]];
	assert.deepEqual([costs(five(3)), costs(left(2, 2)), costs(left(1, 2)), costs(five(7))], [13.75, 13.5, 12.5, 17.75], 'the ground');
	assert.deepEqual([reserved(five(3), left(2, 2)), reserved(five(3), left(2, 2, 299))], ['another', null], 'a sheet fewer');
	assert.deepEqual([reserved(five(3), left(1, 2)), reserved(five(3), left(1, 2, 299))], ['another', null], 'two sheets fewer');
	assert.deepEqual([reserved(five(7), left(2, 2)), reserved(five(7), left(2, 2, 299))], ['another', null], 'five sheets fewer: 13.5 and four, of 17.5');
});

test('only for its bare end alone: a page that leaves a hole more, or turns a piece, or has as many sheets is none for the reserve', () => {
	// lastsheet.js, IN RESERVE: "a page that is refused for its new bare end ALONE"; WHICH PAGE IS BETTER: "it has fewer sheets ..., at no price in holes (HOLES_SLACK), with nothing turned"
	const two = ended(900, 900, 50, null);
	/** The factor whose page stands where both settles leave that page with the run `next`, or why it is none. */
	const asked = (first, next) => {
		const s = chapters({ stands: SECTIONS, settled: { 'at 0.92': two, 'at 0.85': two } });
		const before = asItStands(s);
		const answer = s.run({ first, next });
		if (!answer) assertUntouched(s, before);
		return answer ? answer.factor : s.steps()[0].afresh.why;
	};
	const hole = 'it saves a sheet and leaves a hole';
	assert.deepEqual([asked(runOf(), runOf(0.05)), asked(runOf(), runOf(0.06)), asked(runOf(0.3), runOf(0.35)), asked(runOf(0.3), runOf(0.36))], [0.92, hole, 0.92, hole]);
	assert.equal(asked(runOf(), TURNED), 'it saves a sheet and turns a piece the page had not turned');
	assert.equal(asked(runOf(), UNSETTLED), 'settled afresh it does not end firm');
	// (81 px are not as good as bare: 12 + 6.1391 stand. The page with two ends back, one on a line and one as it was is cheaper by two sheets and more, on eleven sheets and on the twelve there were)
	const stands = Array(4).fill([3, 81]);
	assert.deepEqual([reserved(stands, [[3, 900], [3, 900], [3, 50], [2, 81]]), reserved(stands, [[3, 900], [3, 900], [3, 50], [3, 81]])], ['another', null]);
});

/** What two settles leave of SECTIONS where one of them or both are for the reserve, and what is made of it: [the first, the second, which of the two stands (null: neither), `gone`, whether it stands from the reserve]. */
const SPARED = Object.freeze({
	stands: SECTIONS,
	two: ended(900, 900, 50, null), // for the reserve: 11.72, the sheet that is asked about as it was
	cheaper: ended(900, 900, 50, 900), // for the reserve, the sheet back: 8 + 2, cheaper by 1.72 with a sheet fewer
	one: ended(900, null, 50, null), // one short end fewer: no page
	better: ended(null, null, null, 900), // a better page with the sheet back: 11 + 2.16
	keep: ended(900, null, null, null), // a better page and the sheet as it was: 11 + 2.16
});

test('the first such page is kept in reserve, and it is the answer only where nothing else is better, whether that came before it or after', () => {
	// lastsheet.js, IN RESERVE: "is kept in reserve (the first such page that is settled), and it is the answer where nothing else is better"
	for (const [first, second, which, gone, spared] of [
		['two', 'stands', 0, 'another', true], ['stands', 'two', 1, 'another', true], ['cheaper', 'stands', 0, undefined, true], ['stands', 'cheaper', 1, undefined, true],
		// "the first such page": also where the later one is cheaper by far, and has the sheet that is asked about back
		['two', 'cheaper', 0, 'another', true], ['cheaper', 'two', 0, undefined, true], ['two', 'two', 0, 'another', true],
		// "where nothing else is better": a better page is the answer though it is dearer (14.16 is 13.16 and no sheet more against 13.72)
		['two', 'better', 1, undefined, false], ['two', 'keep', 1, 'another', false], ['cheaper', 'keep', 1, 'another', false], ['keep', 'two', 0, 'another', false], ['keep', 'cheaper', 0, 'another', false],
		// one that is no page for the reserve is nothing to it
		['one', 'two', 1, 'another', true], ['two', 'one', 0, 'another', true], ['one', 'one', null, undefined, false],
	]) {
		const s = chapters({ stands: SECTIONS, settled: { 'at 0.92': SPARED[first], 'at 0.85': SPARED[second] } });
		const about = `${first}, then ${second}`;
		assert.deepEqual(wentTo(s, { reserved: spared }), [which === null ? null : [0.92, 0.85][which], gone, 2], about);
		assert.deepEqual(s.said, ['last at 1', 'last at 0.85', ...DARK], about);
	}
	// (a better page with the sheet back ends the asking, and nothing is settled after it)
	assert.deepEqual(wentTo(chapters({ stands: SECTIONS, settled: { 'at 0.92': SPARED.better, 'at 0.85': SPARED.cheaper } })), [0.92, undefined, 1]);
});

test('a page in reserve ends nothing and stands in nobody\'s way: the settles that are left are made as if there were none, the time for them bought as ever, and the spaces are asked with the list in columns', () => {
	// lastsheet.js, IN RESERVE: "it is the answer where nothing else is better"; WHICH PAGE IS BETTER: "Past a page that a settle gave which a look had vouched for (`would`), what is tried is a try in the dark": such a page is none that would do
	const set = ', list in 2';
	const settles = (s) => s.said.filter((what) => what.startsWith('settle')).map((what) => what.slice(10));
	// The list in columns with the spaces: its look has the sheet back on a better page, 0.945 is reckoned (1000 + 150 - 900 px less the 114.67 that the closing lines and the columns give, of 45.33 that are wanted)
	const both = (withList, how) => {
		const s = chapters({ stands: SECTIONS, list: BESIDE, look: ({ columns }) => (columns > 1 ? [[3, 150], [3, 150], [3, 150], [2, 900]] : null), settled: { 'at 0.92': SPARED.two, 'at 0.85': SPARED.cheaper, [`at 0.945${set}`]: withList, [`at 0.85${set}`]: withList } });
		const answer = s.run(how);
		return [[answer.factor, answer.list], settles(s)];
	};
	const every = ['0.92', '0.85', `0.945${set}`, `0.85${set}`];
	assert.deepEqual(both(SPARED.better), [[0.945, 2], every.slice(0, 3)], 'the way with the list has the sheet back on a better page: the answer');
	assert.deepEqual(both(SPARED.keep), [[0.945, 2], every], 'or a better page that is only kept');
	assert.deepEqual(both(SECTIONS), [[0.92, undefined], every], 'it has none');
	assert.deepEqual(both(SPARED.cheaper), [[0.92, undefined], every], 'or one more for the reserve: the first stands, whichever way it came from');
	// and one that the way with the list alone leaves stands with the list in columns, and is told so (its look has nine sheets: 3000 px less those 114.67 gained, and 0.99 is the mildest there is)
	const listed = chapters({ stands: SECTIONS, list: BESIDE, look: ({ columns }) => (columns > 1 ? SPARED.two : null), settled: { [`at 0.99${set}`]: SPARED.two } });
	const answer = listed.run({ measures: DEAR });
	assert.deepEqual([answer.factor, answer.list, listed.steps()[0].list, listed.list.getAttribute('data-pe-end-cols'), listed.madeBy(), settles(listed)], [0.99, 2, 2, '2', `at 0.99${set}`, [`0.99${set}`, `0.85${set}`]]);
});

test('what the step says of such a page: a sheet saved, by a settle in the dark or not, with another end that held little back where the one that is asked about stands; and it is written down for the tries against holes as every page is', () => {
	// lastsheet.js, THE CONTRACT: "`afresh: true` beside `saved` is a sheet saved by a settle that no look had vouched for; `gone` a page that stands though the sheet that was asked about still holds little ('another' end that held little is back, or 'none' of them ...)"; NOTHING SETTLED TWICE: "what every page it settled afresh came to"
	const step = { sheets: 12, held: 150, room: 0, saved: true, afresh: true, factor: 0.92, type: 0.984, tokens: 38 };
	const row = { list: 1, sheets: 12, holes: 0, empty: 0, turned: 0, price: null, bare: 0 };
	for (const [name, says, price] of [['two', { ...step, gone: 'another', to: 9 }, 11.72], ['cheaper', { ...step, to: 8 }, 10]]) {
		const s = chapters({ stands: SECTIONS, settled: { 'at 0.92': SPARED[name] } });
		assert.deepEqual(writtenDown(s, { measures: undefined }), [{ ...row, factor: 0.92, sheets: says.to, price, bare: 1 }, { ...row, factor: 0.85 }], name);
		assert.deepEqual(s.steps(), [says], name);
	}
	// ('none' is never said of it: with two ends fewer that hold little, one that is not asked about is back)
	// where a better page stands after all nothing is said of it
	const passed = chapters({ stands: SECTIONS, settled: { 'at 0.92': SPARED.cheaper, 'at 0.85': SPARED.keep } });
	passed.run();
	assert.deepEqual(passed.steps(), [{ ...step, gone: 'another', factor: 0.85, type: 0.97, to: 11 }]);
});

test('it is made again from its notes, and what the caller keeps of its settle with it: one without notes is not kept, and where it cannot be made again the page stands as the first settle left it', () => {
	// lastsheet.js, THE CONTRACT: "`stood()` and `restore(kept)` ... (a page kept while the asking went on is made again from its notes, and what the caller keeps of a settle beside the page with it)"; "It answers null where it did nothing, the page as it was"
	const page = (second = 'stands') => chapters({ stands: SECTIONS, settled: { 'at 0.92': SPARED.two, 'at 0.85': SPARED[second] } });
	// (the first notes that are asked for are the settle's that stands; the next are those of the page that would be kept)
	const none = page();
	const before = asItStands(none);
	assert.equal(none.run({ ledger: unnoted(none, 2) }), null);
	assertUntouched(none, before);
	const next = page('cheaper');
	assert.deepEqual([next.run({ ledger: unnoted(next, 2) }).factor, next.restored, next.steps()[0].to], [0.85, ['at 0.85'], 8], 'the next such page is the first that is kept then');
	// (a try is taken back with the page made again from the first notes, once a way; the page in reserve is the second that is asked for, and the settle that stood then the third)
	const lost = page();
	const stood = asItStands(lost);
	assert.equal(lost.run({ ledger: lostRedo(lost, 2) }), null);
	assertUntouched(lost, stood);
	assert.deepEqual([lost.restored, lost.steps()], [[], [{ sheets: 12, held: 150, room: 0, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 150, afresh: { at: [0.92, 0.85], why: 'settled afresh it saves no sheet' } }]]);
	const both = page();
	const answer = both.run({ ledger: lostRedo(both, 2, 3) });
	assert.deepEqual([answer.factor, answer.from, answer.to, both.madeBy(), both.steps()[0].why], [1, 12, 12, 'at 1', 'the first settle could not be made again'], 'settled once more, as it was first');
});

test('the header\'s own pages: 119 sheets with a line and one short end are taken for 124 with four; 21 sheets with a line for 22 with two ends of a seventh are not', () => {
	// lastsheet.js, IN RESERVE: "the longest public page in small type, Compact, on A4 with everything open and its sections on new sheets kept 124 sheets with four section ends of a fifth of a sheet and less, where 119 sheets have two such ends, one of them two lines: it has the 119. The page of formulas above keeps its
	// 22: one short end fewer for its line alone."
	// (124 + 2 * (0.16 + 0.16 + 0.36 + 0.36) stand, 126.08; 119 + 2 + 0.32 are left, and four of the five sheets count in full: 125.32, cheaper by more than a quarter. So long a page is too dear for a settle in the dark: a look has to say that its factor could give such a page)
	const [longest, shorter] = [[[40, 200], [30, 200], [30, 150], [24, 150]], [[39, 900], [28, 900], [29, 40], [23, 200]]];
	assert.deepEqual([longest, shorter].map((page) => [sheetsOf(page), Number(costs(page).toFixed(2)), endsUnder(250)(page), bareOf(page)]), [[124, 126.08, 4, 0], [119, 121.32, 2, 1]], 'the ground');
	const s = weighing(chapters({ stands: longest, look: ({ factor }) => (factor === 0.85 ? shorter : null), settled: { 'at 0.85': shorter } }), HEAVIEST);
	const { factor, from, to } = s.run({ measures: DEAR });
	assert.deepEqual([factor, from, to, looksAndSettles(s)[1], s.steps()[0].gone], [0.85, 124, 119, [0.85], 'another']);
	// (22 sheets and two ends of 143 px, "held to cost 23.6"; 21 with one line alone on the twentieth, "23.1", an end of 260 px beside it, which is none that holds little)
	const [formulas, line] = [[[6, 143], [9, 900], [6, 143], [1, 900]], [[5, 900], [9, 260], [6, 20], [1, 900]]];
	assert.deepEqual([formulas, line].map((page) => [sheetsOf(page), Number(costs(page).toFixed(1)), endsUnder(250)(page), bareOf(page)]), [[22, 23.6, 2, 0], [21, 23.1, 1, 1]], 'the ground');
	const kept = chapters({ stands: formulas, look: () => line, settled: new Proxy({}, { get: () => line }) });
	const before = asItStands(kept);
	assert.equal(kept.run(), null);
	assertUntouched(kept, before);
	// (with a third end of a seventh, back with those, it would be two for its line)
	const third = [[6, 143], [9, 143], [6, 143], [1, 900]];
	assert.equal(reserved(third, line), 'back');
});

/**
 * Looks at SECTIONS that say what its factor could give. Eleven sheets each, the page's own end back on the last of them, from which 0.905 is reckoned (1000 + 150 - 900 px gained, as from FOUR.asked). `spares`: two ends back and one on a line, 11 + 2: for the reserve; `backs`: every other end as it was, 11 + 2.16: a better page;
 * `bares`: one of them on a line, 11 + 1.44 + 2: one short end fewer, which says nothing for its factor. seenOf(seen) is the page with its looks named by factor: one that is not named fails the test.
 */
const SPARES = Object.freeze({ spares: [[3, 900], [3, 900], [3, 50], [2, 900]], backs: [[3, 150], [3, 150], [3, 150], [2, 900]], bares: [[3, 150], [3, 150], [3, 50], [2, 900]], stands: SECTIONS });
function seenOf(seen, settled = {}) {
	return chapters({ stands: SECTIONS, settled, look: ({ factor }) => {
		assert.ok(factor in seen, `no look was to be made at ${factor}`);
		return Array.isArray(seen[factor]) ? seen[factor] : SPARES[seen[factor]];
	} });
}

test('where no look shows a better page the page is settled at the factors whose looks show one for the reserve: the mildest first and each once, whatever the time buys and whether or not a hole is left, with the settles in the dark between them as far as it buys those', () => {
	// lastsheet.js, IN RESERVE: "The looks say which factors could give such a page, and where no look keeps a page those factors are settled at."; SETTLED AFRESH ALL THE SAME: "where no look leaves a better page the page is settled afresh all the same, at AFRESH_FACTORS, the mildest first"
	// (0.905 is 181 half percents: the next look is made at 190, half way to 199, and between that and 181 at 185; under 181 at 175)
	const [two, least, milder, none] = [
		{ 0.85: 'spares', 0.905: 'spares', 0.95: 'stands', 0.925: 'stands' }, { 0.85: 'spares', 0.905: 'stands', 0.875: 'stands' }, { 0.85: 'bares', 0.905: 'spares', 0.95: 'stands', 0.925: 'stands' }, { 0.85: 'bares', 0.905: 'bares', 0.95: 'stands', 0.925: 'stands' },
	];
	const settles = (seen, how) => {
		const s = seenOf(seen);
		const before = asItStands(s);
		assert.equal(s.run(how), null);
		assertUntouched(s, before);
		const [looked, settled] = looksAndSettles(s);
		assert.deepEqual(looked.map(String).sort(), Object.keys(seen).sort(), 'the ground: every look that is named is made');
		return settled;
	};
	for (const how of [{ measures: DEAR }, { wait: true }, { measures: DEAR, wait: true }]) {
		assert.deepEqual([two, least, milder, none].map((seen) => settles(seen, how)), [[0.905, 0.85], [0.85], [0.905], []], JSON.stringify(how));
	}
	// (one settle in the dark is the least factor's, two are 0.92 and that)
	assert.deepEqual([two, least, milder, none].map((seen) => settles(seen, { measures: ONE })), [[0.905, 0.85], [0.85], [0.905, 0.85], [0.85]]);
	assert.deepEqual([two, least, milder, none].map((seen) => settles(seen, {})), [[0.92, 0.905, 0.85], [0.92, 0.85], [0.92, 0.905, 0.85], [0.92, 0.85]]);
	// "where no look keeps a page": with a better one shown the page is settled at its factor, and at the least one in the dark
	assert.deepEqual([{ measures: DEAR }, {}].map((how) => settles({ 0.85: 'spares', 0.905: 'backs' }, how)), [[0.905], [0.905, 0.85]]);
});

test('what such a settle leaves stands as after any look that vouches for one: from the reserve or as a better page, no word that no look had vouched for it, and in vain with the reason of the last', () => {
	// lastsheet.js, THE CONTRACT: "`afresh: true` beside `saved` is a sheet saved by a settle that no look had vouched for"; "`factor` beside a `why` is the factor of the settle the reason is said of, the last one made"
	const seen = { 0.85: 'spares', 0.905: 'spares', 0.95: 'stands', 0.925: 'stands' };
	const step = { sheets: 12, held: 150, room: 0, saved: true, tokens: 38 };
	const went = (settled) => {
		const s = seenOf(seen, settled);
		s.run({ measures: DEAR });
		return s.steps();
	};
	assert.deepEqual(went({ 'at 0.905': SPARED.two }), [{ ...step, gone: 'another', factor: 0.905, type: 0.981, to: 9 }]);
	assert.deepEqual(went({ 'at 0.85': SPARED.cheaper }), [{ ...step, factor: 0.85, type: 0.97, to: 8 }]);
	assert.deepEqual(went({ 'at 0.905': SPARED.two, 'at 0.85': SPARED.better }), [{ ...step, factor: 0.85, type: 0.97, to: 11 }]);
	assert.deepEqual(went({ 'at 0.905': SPARED.one }), [{ sheets: 12, held: 150, room: 0, saved: false, why: 'settled afresh it saves no sheet', factor: 0.85 }]);
	assert.deepEqual(went({ 'at 0.85': SPARED.one }), [{ sheets: 12, held: 150, room: 0, saved: false, why: 'it saves a sheet and leaves another that holds little', factor: 0.85 }]);
});

test('past a page that would do such a factor is asked as any other: where its look has the sheet asked about back or shows ends that weigh less by a quarter of a sheet, else on the time of the settles in the dark; and past a page with that sheet back for such ends alone', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "Past a page that a settle gave which a look had vouched for (`would`), what is tried is a try in the dark ... But for what a look vouches for of the very sheet that was asked about"; WHAT A SETTLED PAGE IS HELD AGAINST: "once a page with the sheet back is kept, every factor still to come is
	// asked only for that (`seek`)", ends that weigh less by WORTH or more
	/** The factors settled at with no time for a try in the dark, on a page whose looks at the least factor and at the reckoned one are for the reserve, and what stands: the first settle leaves `kept`. */
	const settles = (least, reckoned, kept, how = { measures: DEAR }) => {
		const s = seenOf({ 0.85: least, [reckoned]: 'spares', ...(reckoned === RECKONED ? { 0.95: 'stands', 0.925: 'stands' } : {}) }, { [`at ${reckoned}`]: kept });
		const answer = s.run(how);
		assert.equal(answer.factor, reckoned);
		return looksAndSettles(s)[1];
	};
	// (`keep` weighs 2.16 and the sheet asked about stands on it: the look at the least factor has that sheet back)
	assert.deepEqual(settles('spares', RECKONED, SPARED.keep), [RECKONED, 0.85]);
	// (it has not: the page's own end stands at 150 px, 11 + 2 + 0.72, or at 240, 11 + 2 + 0.1152, and 0.975 is reckoned from such a look. The page that is kept weighs 2.88 with every end as it was, and 2.16 with one back)
	const [same, lower] = [[[3, 900], [3, 900], [3, 50], [2, 150]], [[3, 900], [3, 900], [3, 50], [2, 240]]];
	const heavy = [[3, 150], [3, 150], [3, 150], [2, 150]];
	assert.deepEqual([costs(same), costs(lower), weightOf(heavy), weightOf(SPARED.keep)].map((price) => Number(price.toFixed(4))), [13.72, 13.1152, 2.88, 2.16], 'the ground');
	assert.deepEqual([settles(same, UNSURE, heavy), settles(lower, UNSURE, heavy), settles(lower, UNSURE, SPARED.keep)], [[UNSURE], [UNSURE, 0.85], [UNSURE]], '2.72, and 2.1152 against 2.88 and 2.16');
	assert.deepEqual(settles(same, UNSURE, heavy, { measures: ONE }), [UNSURE, 0.85], 'where the time buys one');
	// (the sheet is back on the page of the first settle: 2.16, or 2.4768 with an end at 120 px, against the 2 of the look)
	assert.deepEqual([settles('spares', RECKONED, SPARES.backs), settles('spares', RECKONED, [[3, 150], [3, 150], [3, 120], [2, 900]])], [[RECKONED], [RECKONED, 0.85]]);
});

/**
 * SECTIONS with a page kept that has the sheet asked about back (2.16), and the look at 0.85 with every end back, which the settle there does not leave: the way with the list is asked for lighter ends only, and its looks, at 0.85, 0.945 and 0.97, each show a page for the reserve that weighs 2: a line alone in the place
 * of three ends. The ledger makes nothing again at the times `lost` names: the first is the settle that stood after the spaces by themselves, the second the same after the way with the list, the third the page that is kept.
 */
function lighterOnly(...lost) {
	const full = [[3, 900], [3, 900], [3, 900], [2, 900]];
	const s = chapters({ stands: SECTIONS, list: BESIDE, look: ({ factor, columns }) => (columns > 1 ? SPARES.spares : factor <= 0.86 ? full : factor < 0.96 ? SPARES.backs : SECTIONS), settled: { 'at 0.905': SPARED.better, 'at 0.905, list in 2': SPARED.better, 'at 0.92, list in 2': SPARED.better, 'at 0.97, list in 2': SPARED.better } });
	const answer = s.run({ ledger: lostRedo(s, ...lost) });
	return { factor: answer && answer.factor, settles: s.said.filter((what) => what.startsWith('settle')).map((what) => what.slice(10)), step: s.steps()[0] };
}

test('where only lighter ends are asked for by then a way whose looks show pages for the reserve, none of them lighter, is settled at nothing; what is told of it, should the page that is kept not be made again, is told of the mildest of their factors', () => {
	// lastsheet.js, WHAT A SETTLED PAGE IS HELD AGAINST: "once a page with the sheet back is kept, every factor still to come is asked only for that (`seek`)", ends that weigh less by WORTH or more; THE CONTRACT: "`both: { why, factor, still }` beside it is what came of the spaces with the list in columns, where that was asked"
	const { factor, settles, step } = lighterOnly();
	assert.deepEqual([factor, settles, step.saved, 'both' in step], [0.905, ['0.905', '0.85'], true, false]);
	assert.deepEqual([lighterOnly(3).factor, lighterOnly(3).settles, lighterOnly(3).step.both.factor], [null, ['0.905', '0.85'], 0.97]);
});

test('and why it was settled at nothing is told with it', () => {
	// lastsheet.js, THE CONTRACT: "'a page that would do is kept, and the time buys no more' is the reason of a way that was not settled past such a page, told only where that page could not be made again". What happens instead: that reason is said only where the look at the least factor and the time for settles in the dark
	// leave nothing to ask; where the factors are passed over one by one (`!asked(...)`, or a guess that nothing calls for) `why` stays the null that it begins as, and is told
	assert.equal(typeof lighterOnly(3).step.both.why, 'string');
	assert.doesNotMatch(lighterOnly(2).step.both.why, /null/);
});

test('where the first settle cannot be made again the step says beside it what came of the way by then: of one that was settled at nothing the reason of that, and of one whose look failed that a layout did', () => {
	// lastsheet.js, THE CONTRACT: "PASSED_OVER is the reason of a way of which no factor was settled at, each of them passed over for the page that is kept, told only where that page could not be made again"; "'a layout failed' where a measure did, which is not the page saving nothing"
	const passed = 'a page is kept, and no look shows what is still asked for';
	const [again, page] = [lighterOnly(2), lighterOnly(3)].map(({ step }) => step.both);
	assert.deepEqual([page.why, again.why], [passed, `${passed}, and the first settle could not be made again`]);
	// (no factor was settled at here either, and that is not the reason: the look after the one at the least factor failed)
	const s = seenAt({ 0.85: 'nine', 0.98: 'none', 0.915: 'asked', 0.945: 'none' }, { failsOn: 3 });
	assert.equal(s.run({ ledger: lostRedo(s, 1) }).factor, 1);
	assert.deepEqual(s.steps(), [{ sheets: 11, held: 150, room: 0, saved: false, why: 'a layout failed, and the first settle could not be made again', factor: 0.98 }]);
});

test('of the factors whose looks show a page for the reserve the mildest and the least are settled at, and none between the two', () => {
	// lastsheet.js, IN RESERVE: "The looks say which factors could give such a page, and where no look keeps a page the mildest of those factors and the least one are settled at, and none between the two: a third and a fourth settle are more than such a page is worth."
	// (the page that 0.95 alone would leave is never made: the model has the same, NOT_KEPT.twoOfReserve)
	const s = seenOf({ 0.85: 'spares', 0.905: 'spares', 0.95: 'spares', 0.97: 'spares' }, { 'at 0.95': SPARED.two });
	const answer = s.run({ measures: DEAR });
	assert.deepEqual(looksAndSettles(s)[1], [0.97, 0.85]);
	assert.notEqual(answer && answer.factor, 0.95);
});

test('with a hole left the spaces are asked with the list in columns past a page in reserve as past any page that is kept', () => {
	// lastsheet.js, IN RESERVE: "it is the answer where nothing else is better"; > lastSheet: "WHERE HOLES ARE LEFT: the spaces with the list in columns wait for the tries against the holes. Not past a page that is kept: that page is the answer where nothing better comes, the tries are then not made for what waits, and the way would never be asked at all."
	// What happens instead: the condition asks for `other` alone. With a page in reserve the way is passed over (`waited`), the reserve is answered after the ways without wait() being called, and settle.js, which asks for what waits only where it was told of it and the spaces stand at their own size, never asks: twelve sheets stand at nine with a line
	// alone on one of them, where the list and the spaces have the sheet back and no such line
	const set = ', list in 2';
	const page = () => chapters({ stands: SECTIONS, list: BESIDE, look: ({ factor, columns }) => (columns > 1 ? SPARES.backs : factor < 0.86 ? SPARES.spares : null), settled: { 'at 0.85': SPARED.two, [`at 0.945${set}`]: SPARED.better } });
	const without = page().run({ measures: DEAR });
	assert.deepEqual([without.factor, without.list], [0.945, 2], 'the ground: without a hole left the way is asked, and has the better page');
	const s = page();
	const answer = s.run({ measures: DEAR, wait: true });
	assert.ok(s.said.includes(`settle at 0.945${set}`) || s.said.includes('something waits'), `the way is asked, or is said to wait: ${s.said.join(' | ')}`);
	assert.deepEqual([answer.factor, answer.list], [0.945, 2]);
});

/** What the tries against holes make of the page that an asking left on a stage of chapters(), as settle.js asks them after it: held against that page as it stands, with the rows of what was settled for it (`known`). `settled` of the stage says what each try comes to; every one leaves the hole that the page had, or as many as `leaves` says, a list for each try in its turn. */
function triedAfter(s, saved, known, leaves = []) {
	s.said.length = 0;
	const answer = fewerHoles(s.ctx, s.measureOnce, {
		mark: s.mark, run: saved.run, factor: saved.factor, known,
		settle: () => {
			const whose = `at ${s.factorNow()}`;
			s.said.push(`settle ${whose}`);
			s.ledger.attr(s.foot, 'data-pe-second', whose);
			s.ledger.insert(h(s.doc, 'span', {}, 'Made by a try.'), s.text, s.foot);
			return runOf(...(leaves[s.said.filter((what) => what.startsWith('settle')).length - 1] || [0.4]));
		},
	});
	s.guard.done();
	const steps = s.log.read().steps.filter((step) => step.name === 'spaces').map((step) => step.data);
	return [answer && [answer.factor, answer.to], s.said.filter((what) => what.startsWith('settle')), steps.length ? steps[0].tried : null];
}

test('holes: a page that stands from the reserve is held against as it stands, its line with it: a try with a line as well is no worse for that, one that brings the lines back is better, and with no hole left nobody asks about them', () => {
	// lastsheet.js, WITH AS MANY HOLES: "so a try that leaves as many of them is kept where it is the better page (WHICH PAGE IS BETTER, held against the page the try is compared with ...)"; NO NEW BARE END: "more ends of SHORT_FULL or less (`bare`) than the page it is held against has ends of BARE_NEAR or less"; NOTHING SETTLED TWICE
	/** A page with a hole left, whose asking left SPARED.two at `at` from the reserve, with what the settle at 0.85 left; and then its tries. */
	const tries = (seen, settled, holes = [0.4]) => {
		const s = seenOf(seen, settled);
		const known = [];
		const saved = s.run({ first: runOf(...holes), next: runOf(...holes), wait: holes.length > 0, measures: DEAR, known });
		assert.deepEqual([saved.to, bareOf(SPARED.two), s.steps()[0].gone], [9, 1, 'another'], 'the ground: nine sheets stand, a line on one of them');
		return [saved.factor, known.map((row) => row.factor), ...triedAfter(s, saved, known)];
	};
	const two = { 0.85: 'spares', 0.905: 'spares', 0.95: 'stands', 0.925: 'stands' };
	// 0.85 was settled for the last sheet, and is known: as the page stood first, a sheet more and more; refused beside the page in reserve, which came first, for its new line, and cheaper by 1.72 with a sheet fewer: against that page, which has one, the line is not new
	const row = (sheets, more = {}) => ({ factor: 0.85, sheets, holes: 1, ...more });
	assert.deepEqual(tries(two, { 'at 0.905': SPARED.two }), [0.905, [0.905, 0.85], null, [], [row(12, { known: true })]]);
	assert.deepEqual(tries(two, { 'at 0.905': SPARED.two, 'at 0.85': SPARED.cheaper }), [0.905, [0.905, 0.85], [0.85, 8], ['settle at 0.85'], [row(8)]]);
	// 0.92 was not settled at: it is tried, against the nine sheets and 2.72 that stand. A sheet fewer, and no line: better; two lines: a new one
	const mild = { 0.85: [[3, 900], [3, 900], [3, 50], [2, 150]], [UNSURE]: 'spares' };
	const at = (page) => tries(mild, { [`at ${UNSURE}`]: SPARED.two, 'at 0.92': page })[4][0];
	const eight = (first, second) => [[2, first], [2, second], [2, 900], [2, 900]];
	assert.deepEqual([at(eight(900, 900)), at(eight(50, 900)), at(eight(50, 50))].map((tried) => [tried.sheets, tried.bare]), [[8, undefined], [8, undefined], [8, 2]]);
	assert.deepEqual(tries(mild, { [`at ${UNSURE}`]: SPARED.two, 'at 0.92': eight(900, 900) })[2], [0.92, 8]);
	// no hole is left: nothing is tried, and the page stands with its line
	assert.deepEqual(tries(two, { 'at 0.905': SPARED.two, 'at 0.85': SPARED.cheaper }, []), [0.905, [0.905, 0.85], null, [], null]);
});

// ---------------------------------------------------------------- what a look vouches for

/** More pages that FOUR's can be laid out as: nine sheets with the page's own end back, a full last sheet: 9 + 3.6558, and a sheet more, 13.6558: better. From such a look 0.98 is reckoned: 2000 + 150 - 1000 px gained, less the 14.67 of the closing lines: 1 - 0.15 * 145.33 / 1135.33 is 0.9808. */
const SEEN = Object.freeze({ ...FOUR, nine: [[2, 60], [2, 62], [3, 300], [2, 1000]] });

/** Ten sheets with the page's own end `held` px down the last: back, and the reckoned factor is 0.915 for 871.33, 0.89 for 932.33, 0.885 for 941.33 (264, 203 and 194 px gained of the 145.33 that are wanted). */
const tenWith = (held) => [[2, 60], [2, 62], [3, 300], [3, held]];

/** So many sheets more in the first part of a page, on every page of a test alike: a text of HEAVIEST elements on them buys one look, where 90 / (3 + 0.1 * 163 + 26.67) is 1.96, and on eleven sheets two (2.92). */
const long = (parts) => parts.map(([sheets, held], at) => [at ? sheets : sheets + 152, held]);
const HEAVIEST = 40000;

/**
 * FOUR's page with every look at it named: `seen` says how it is laid out at each factor, by the names of SEEN or in parts; a look at any other factor fails the test. `settled`: what the settles leave, by factor, the page as it was where none is named. `looks`: how many looks at
 * milder factors the time is to buy, 3 unless it is said.
 */
function seenAt(seen, { settled = {}, looks = 3, ...own } = {}) {
	const pageOf = (named) => (looks === 1 ? long : (parts) => parts)(Array.isArray(named) ? named : SEEN[named]);
	const s = chapters({
		...own,
		stands: pageOf('stands'),
		look: ({ factor }) => {
			assert.ok(factor in seen, `no look was to be made at ${factor}`);
			return pageOf(seen[factor]);
		},
		settled: Object.fromEntries(Object.entries(settled).map(([factor, named]) => [`at ${factor}`, pageOf(named)])),
	});
	return looks < 3 ? weighing(s, HEAVIEST) : s;
}

/** What was done after the first look, as [the factors that were looked at, those that were settled at], each in order; and that no look is made after a settle but the one at what it left. */
function looksAndSettles(s) {
	const first = s.said.findIndex((what) => what.startsWith('settle'));
	const [looked, after] = [s.said.slice(1, first < 0 ? undefined : first), first < 0 ? [] : s.said.slice(first)];
	const settled = after.filter((what) => what.startsWith('settle')).map((what) => Number(what.slice(10)));
	assert.deepEqual(after, settled.flatMap((factor) => [`settle at ${factor}`, `last at ${factor}`]));
	return [looked.map((what) => Number(what.slice(8))), settled];
}

test('how many looks at milder factors the time buys: three at a measure of 30 ms or less, two up to 45, one beyond whatever it costs, and three where the cost is not known', () => {
	// lastsheet.js > LOOKS_TIME: "as many as it buys are made, TRIES at most ... All three are made where a measure is reckoned at 30 ms or less ...; two up to 45 ms"; looksFor: "one at least ... (all of them where the cost is not known)"
	assert.equal(LOOKS_TIME, 90);
	const bought = (...costs) => costs.map((cost) => looksFor(cost));
	assert.deepEqual(bought(0.01, 3, 10, 29.99, 30), [3, 3, 3, 3, 3], 'and never more than three');
	assert.deepEqual(bought(30.01, 31, 44.99, 45), [2, 2, 2, 2]);
	assert.deepEqual(bought(45.01, 60, 90, 90.01, 91, 1000, Infinity), [1, 1, 1, 1, 1, 1, 1], 'never none');
	assert.deepEqual(bought(0, undefined, null, Number.NaN, -1), [3, 3, 3, 3, 3]);
});

test('the looks: the least factor, then the one that is reckoned from what it gave, then middles; they end at the mildest better page there is, and the page is settled afresh there and then at the mildest factor whose look had the sheet back as well', () => {
	// lastsheet.js, WHAT A LOOK VOUCHES FOR: "So the looks are after the mildest factor that leaves a better page: the one that is reckoned from what the least factor gave, then middles, as many as the time buys ... The page is settled afresh at
	// that factor, and where that settle is not the answer, once more: at the mildest factor whose look had the sheet back as well, or at the least one where no look had or that is the same factor. Where the mildest better page has not
	// the sheet back in its look and a tighter one has, the looks that are left go to that second factor, between the two."
	// (nine: 0.98 is reckoned. Between it and the least one lies 0.915; between that and the least one 0.88 (176.5 half percents), and between that and 0.98 0.945 (189.5))
	const cases = [
		// the reckoned factor holds, with the sheet back: nothing else is looked at, and the second settle is the least factor's, "or that is the same factor"
		['the sheet back at the reckoned factor', { 0.85: 'nine', 0.98: 'asked' }, 3, [0.98], [0.98, 0.85]],
		// "a better page without that sheet at 98%, one with it at 85% ... at 91.5%, which the looks between the two found": and a third look between those
		['the contract\'s own example', { 0.85: 'nine', 0.98: 'none', 0.915: 'asked', 0.945: 'none' }, 3, [0.98, 0.915, 0.945], [0.98, 0.915]],
		['and the third look has the sheet back', { 0.85: 'nine', 0.98: 'none', 0.915: 'asked', 0.945: 'another' }, 3, [0.98, 0.915, 0.945], [0.98, 0.915]],
		['as a page of nine', { 0.85: 'nine', 0.98: 'none', 0.915: 'asked', 0.945: 'nine' }, 3, [0.98, 0.915, 0.945], [0.98, 0.945]],
		['not back in the first look between the two, back in the second', { 0.85: 'nine', 0.98: 'none', 0.915: 'none', 0.88: 'asked' }, 3, [0.98, 0.915, 0.88], [0.98, 0.88]],
		['in neither', { 0.85: 'nine', 0.98: 'none', 0.915: 'none', 0.88: 'another' }, 3, [0.98, 0.915, 0.88], [0.98, 0.85]],
		// "each kept only where it is a better page WITH the sheet back": one that is not better, as long as it was, or with a sheet less and dearer
		['back on a page that is not better', { 0.85: 'nine', 0.98: 'none', 0.915: 'askedAndDear', 0.88: 'asked' }, 3, [0.98, 0.915, 0.88], [0.98, 0.88]],
		['no sheet fewer between the two', { 0.85: 'nine', 0.98: 'none', 0.915: 'stands', 0.88: 'askedAndDear' }, 3, [0.98, 0.915, 0.88], [0.98, 0.85]],
		// "at 91.5% ..., the looks that went on asking for the sheet itself, past a better page, drew a public page of 37 sheets at 91.5% with 38 sheets at 88%": the first settle is at 0.915, whatever 0.88 has
		['a better page at 0.915, and the sheet back at 0.88', { 0.85: tenWith(871.33), 0.915: 'none', 0.88: 'asked' }, 3, [0.915, 0.88], [0.915, 0.88]],
		// the reckoned factor has no better page: the middles are after one
		['a middle leaves it, and the next one up does not', { 0.85: 'nine', 0.98: 'stands', 0.915: 'none', 0.945: 'stands' }, 3, [0.98, 0.915, 0.945], [0.915, 0.85]],
		['and does', { 0.85: 'nine', 0.98: 'stands', 0.915: 'asked', 0.945: 'none' }, 3, [0.98, 0.915, 0.945], [0.945, 0.915]],
		['the page of a middle has a sheet less, and is not better', { 0.85: 'nine', 0.98: 'worse', 0.915: 'askedAndDear', 0.88: 'none' }, 3, [0.98, 0.915, 0.88], [0.88, 0.85]],
		['no milder factor leaves one', { 0.85: 'nine', 0.98: 'stands', 0.915: 'worse', 0.88: 'stands' }, 3, [0.98, 0.915, 0.88], [0.85]],
		// the least factor leaves a better page without the sheet: no look has it back, and none is made for it
		['the sheet back in no look', { 0.85: 'none', 0.975: 'another' }, 3, [0.975], [0.975, 0.85]],
		['but in the reckoned one', { 0.85: 'none', 0.975: 'asked' }, 3, [0.975], [0.975, 0.85]],
	];
	for (const [name, seen, looks, looked, settled] of cases) {
		const s = seenAt(seen, { looks });
		const before = asItStands(s);
		assert.equal(s.run({ measures: DEAR }), null, name);
		assert.deepEqual(looksAndSettles(s), [[0.85, ...looked], settled], name);
		assert.deepEqual([s.steps()[0].why, s.steps()[0].factor], ['settled afresh it saves no sheet', settled.at(-1)], name);
		assertUntouched(s, before, name);
	}
});

test('no look is made nearer than two hundredths to one that was made: between 0.89 and the least factor one, at 0.87, between 0.885 and that none', () => {
	// lastsheet.js > lastSheet: `middle >= holds + halves(FACTOR_STEP)`, "Where the mildest better page has not the sheet back in its look and a tighter one has, the looks that are left go to that second factor, between the two"
	const settles = (held, seen) => {
		const s = seenAt({ 0.85: tenWith(held), ...seen });
		s.run({ measures: DEAR });
		return looksAndSettles(s);
	};
	assert.deepEqual(settles(932.33, { 0.89: 'none', 0.87: 'asked' }), [[0.85, 0.89, 0.87], [0.89, 0.87]], '178 half percents and 170: the middle is 174, four over the least');
	assert.deepEqual(settles(932.33, { 0.89: 'none', 0.87: 'none' }), [[0.85, 0.89, 0.87], [0.89, 0.85]]);
	assert.deepEqual(settles(941.33, { 0.885: 'none' }), [[0.85, 0.885], [0.885, 0.85]], '177 and 170: 173');
	// and so the middles that are after a better page: 0.89 has none
	assert.deepEqual(settles(932.33, { 0.89: 'stands', 0.87: 'none' }), [[0.85, 0.89, 0.87], [0.87, 0.85]]);
	assert.deepEqual(settles(941.33, { 0.885: 'stands' }), [[0.85, 0.885], [0.85]]);
});

test('the looks for the second factor are made with what is left of the time and no more: all looks together are as many as it buys, on a page that buys two and on one that buys one', () => {
	// lastsheet.js > looksFor; WHAT A LOOK VOUCHES FOR: "as many as the time buys (LOOKS_TIME at what one measure of the page is reckoned to cost: TRIES at most and one at least, looksFor)"
	const cases = [
		['two: the reckoned factor and one between', { 0.85: 'nine', 0.98: 'none', 0.915: 'asked' }, 2, [0.98, 0.915], [0.98, 0.915]],
		['two: and that one has not the sheet back', { 0.85: 'nine', 0.98: 'none', 0.915: 'none' }, 2, [0.98, 0.915], [0.98, 0.85]],
		['two, spent on a better page', { 0.85: 'nine', 0.98: 'stands', 0.915: 'none' }, 2, [0.98, 0.915], [0.915, 0.85]],
		['two, in vain', { 0.85: 'nine', 0.98: 'stands', 0.915: 'worse' }, 2, [0.98, 0.915], [0.85]],
		['one: the reckoned factor, and nothing is looked for between it and the least', { 0.85: 'nine', 0.98: 'none' }, 1, [0.98], [0.98, 0.85]],
		// "a guess that does not hold says nothing without the one between it and the least": the least factor is settled then
		['one, and it does not hold', { 0.85: 'nine', 0.98: 'stands' }, 1, [0.98], [0.85]],
	];
	for (const [name, seen, looks, looked, settled] of cases) {
		const s = seenAt(seen, { looks });
		assert.equal(s.run({ measures: DEAR }), null, name);
		assert.deepEqual(looksAndSettles(s), [[0.85, ...looked], settled], name);
	}
	// the reckoning says no more than the least factor: the middle between that and 0.99 is looked at where the time buys two looks, and the one between those; where it buys one nothing is
	// (1000 + 150 - 1000 - 14.67 are 135.33 px gained of the 145.33 wanted, and of the same without the ten to spare)
	const none = tenWith(1000);
	const reckonedLeast = (looks) => {
		const s = seenAt({ 0.85: none, 0.92: 'stands', 0.885: 'asked' }, { looks });
		s.run({ measures: DEAR });
		return looksAndSettles(s);
	};
	assert.deepEqual([reckonedLeast(3), reckonedLeast(2), reckonedLeast(1)], [[[0.85, 0.92, 0.885], [0.885, 0.85]], [[0.85, 0.92, 0.885], [0.885, 0.85]], [[0.85], [0.85]]]);
});

test('a page settled afresh at the first of the two factors that is the answer ends it there; one that is not, or that leaves no better page, is followed by the settle at the second, which stands where that is the answer', () => {
	// lastsheet.js, THE CONTRACT: "Should the page settled afresh not be the answer (no sheet fewer after all, its holes falling otherwise; a page that is not better; or a better one on which the sheet that was asked about still holds little, which is
	// kept), it is settled once more, at the mildest factor whose look had that sheet back or at FACTOR_LEAST"
	const seen = { 0.85: 'nine', 0.98: 'none', 0.915: 'asked', 0.945: 'none' };
	const went = (first, second) => wentTo(seenAt(seen, { settled: { 0.98: first, 0.915: second } }), { measures: DEAR });
	assert.deepEqual(went('asked', 'nine'), [0.98, undefined, 1], 'the answer');
	for (const first of ['stands', 'worse', 'askedAndDear', 'none']) assert.deepEqual(went(first, 'asked'), [0.915, undefined, 2], first);
	// kept from the first, and the second is not the answer: the first stands, or the second where it is cheaper by a quarter of a sheet; and where the second has the sheet back on ends that weigh more by that, 3.6558 against 2.5326
	assert.deepEqual([went('none', 'another'), went('another', 'none'), went('another', 'asked')], [[0.915, 'another', 2], [0.98, 'another', 2], [0.98, 'another', 2]]);
	// (THE CONTRACT: "then at the other factors whose looks showed ends that weigh less". Past `none`, 4.3758, the look at 0.85 has shown 3.6558: it is settled there as well, in vain here)
	assert.deepEqual(went('none', 'stands'), [0.98, 'none', 3]);
	assert.deepEqual(went('stands', 'worse'), [null, undefined, 2]);
});

test('a better page at a milder factor where the least one leaves none: that settle is vouched for, and the one at the least factor after it is made in the dark, on the time of those', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "And where a milder factor has the better page, that is the page"; THE CONTRACT: "`afresh: true` beside `saved` is a sheet saved by a settle that no look had vouched for"
	const page = (settled, own) => seenAt({ 0.85: 'worse', 0.975: 'none', ...own }, { settled });
	const [vouched, dark] = [[[0.85, 0.975], [0.975]], [[0.85, 0.975], [0.975, 0.85]]];
	// (WHAT A LOOK VOUCHES FOR: "one that shows that sheet back on it as well, at the least factor (`back`), vouches for all the way's settles". On a better page: where the look at the least factor has the
	// sheet back and an end of a line for it, that vouches for nothing: no look goes to the factors between the two, and the settle at the least one is made in the dark as well)
	const line = { 0.85: 'askedAndDear', [RECKONED]: 'none' };
	const back = (how) => {
		const s = seenAt(line, { settled: { 0.85: 'asked' } });
		return [wentTo(s, how), looksAndSettles(s), s.steps()[0].afresh];
	};
	assert.deepEqual([back({ measures: DEAR }), back({ wait: true }), back({})], [
		[[null, undefined, 1], [[0.85, RECKONED], [RECKONED]], undefined], [[null, undefined, 1], [[0.85, RECKONED], [RECKONED]], undefined], [[0.85, undefined, 2], [[0.85, RECKONED], [RECKONED, 0.85]], true],
	]);
	// the first is the answer: no word of the dark
	const first = page({ 0.975: 'asked' });
	assert.deepEqual([wentTo(first), looksAndSettles(first), 'afresh' in first.steps()[0]], [[0.975, undefined, 1], vouched, false]);
	// it is not: the least factor is settled where the time buys that, and told so where it is the answer
	for (const left of ['stands', 'none', 'worse']) {
		for (const how of [{ measures: DEAR }, { wait: true }]) {
			const s = page({ 0.975: left, 0.85: 'asked' });
			assert.deepEqual([wentTo(s, how), looksAndSettles(s)], [left === 'none' ? [0.975, 'none', 1] : [null, undefined, 1], vouched], `${left}, ${JSON.stringify(how)}`);
			if (left !== 'none') assert.deepEqual([s.steps()[0].why, s.steps()[0].factor], [left === 'worse' ? 'it saves a sheet and leaves another that holds little' : 'settled afresh it saves no sheet', 0.975]);
		}
		for (const how of [{ measures: ONE }, {}]) {
			const s = page({ 0.975: left, 0.85: 'asked' });
			assert.deepEqual([wentTo(s, how), looksAndSettles(s), s.steps()[0].afresh], [[0.85, undefined, 2], dark, true], `${left}, ${JSON.stringify(how)}`);
		}
	}
	// (a page kept from that settle in the dark says so as well)
	const kept = page({ 0.975: 'stands', 0.85: 'another' });
	assert.deepEqual([wentTo(kept), kept.steps()[0].afresh], [[0.85, 'another', 2], true]);
	// where the least factor leaves a better page the settle there is vouched for as well, and made whatever the time buys
	const both = seenAt({ 0.85: 'none', 0.975: 'none' }, { settled: { 0.85: 'asked' } });
	assert.deepEqual([wentTo(both, { measures: DEAR }), looksAndSettles(both), 'afresh' in both.steps()[0]], [[0.85, undefined, 2], [[0.85, 0.975], [0.975, 0.85]], false]);
});

test('a look on the edge: one whose page is held to cost less by a quarter of a sheet to the last figure vouches for a settle, one that misses that by a hair does not', () => {
	// lastsheet.js, WHAT A LOOK VOUCHES FOR: a page laid out at a factor is "read as a settled page is: its sheets, where the sheet that was asked about ended up, and what the page so is held to cost"
	const looks = (stands, look) => {
		const s = chapters({ stands, look: () => look });
		assert.equal(s.run({ measures: DEAR }), null);
		return [s.steps()[0].why, looksAndSettles(s)[1].length];
	};
	const [edge, over] = [onEdge(), onEdge(0.1)];
	const [vouches, not] = [['settled afresh it saves no sheet', 2], ['the least factor leaves no better page', 0]];
	for (const [name, page, hair] of [['a page to keep', edge.kept, over.kept], ['the answer', edge.back, over.back]]) {
		assert.deepEqual([looks(edge.stands, page), looks(edge.stands, hair)], [vouches, not], name);
		assert.deepEqual([looks(edge.more, page), looks(edge.more, hair)], [vouches, not], `${name}, five sheets fewer`);
	}
});

test('where the least factor saves a sheet and leaves ends that hold less, and no milder one a better page, the page is settled afresh as where it saves none: in the dark, as far as the time buys that, and not at all while a hole is left', () => {
	// lastsheet.js, WHAT A LOOK VOUCHES FOR: "Where no look leaves a better page (the least factor saves no sheet, or saves one and leaves ends that hold less), nothing vouches for a settle, and what is settled all the same is settled in the dark"; THE
	// CONTRACT: "Beside 'the least factor leaves no better page' (a sheet fewer at that factor, and ends that hold less) `afresh` says the same of the settles made all the same"
	const none = { why: 'the least factor leaves no better page', factor: 0.85 };
	// (0.905 is reckoned; it saves a sheet for a page that is no better, and so does 0.95, 190 half percents, half way from there to 199: each look is milder than the one before, MILDER, NOT TIGHTER)
	const seen = { 0.85: 'askedAndDear', [RECKONED]: 'worse', 0.95: 'worse', 0.97: 'stands' };
	const looked = [0.85, RECKONED, 0.95, 0.97];
	const page = (settled) => seenAt(seen, { settled });
	const cases = [
		// [run() is given, what the settles leave, the settles, the step]
		[{}, {}, [0.92, 0.85], { saved: false, ...none, ...AFRESH }],
		[{}, { 0.92: 'worse', 0.85: 'worse' }, [0.92, 0.85], { saved: false, ...none, afresh: { at: [0.92, 0.85], why: 'it saves a sheet and leaves another that holds little' } }],
		[{ measures: ONE }, {}, [0.85], { saved: false, ...none, afresh: { at: [0.85], why: 'settled afresh it saves no sheet' } }],
		[{ measures: DEAR }, {}, [], (s) => ({ saved: false, ...none, ...dear(s, 11) })],
		[{ wait: true }, {}, [], { saved: false, ...none }],
		[{ wait: true, measures: DEAR }, {}, [], (s) => ({ saved: false, ...none, ...dear(s, 11) })],
		[{}, { 0.92: 'asked' }, [0.92], { saved: true, afresh: true, factor: 0.92, type: 0.984, to: 10, tokens: 38 }],
		[{}, { 0.92: 'none', 0.85: 'asked' }, [0.92, 0.85], { saved: true, afresh: true, factor: 0.85, type: 0.97, to: 10, tokens: 38 }],
		[{}, { 0.92: 'none' }, [0.92, 0.85], { saved: true, afresh: true, gone: 'none', factor: 0.92, type: 0.984, to: 10, tokens: 38 }],
	];
	for (const [how, settled, settles, says] of cases) {
		const s = page(settled);
		const before = asItStands(s);
		const answer = s.run(how);
		const about = `${JSON.stringify(how)}, ${JSON.stringify(settled)}`;
		assert.deepEqual(looksAndSettles(s), [looked, settles], about);
		assert.deepEqual(s.steps(), [{ sheets: 11, held: 150, room: 0, ...(typeof says === 'function' ? says(s) : says) }], about);
		if (!answer) assertUntouched(s, before, about);
	}
	// with a list beside it the spaces are asked once more with that in columns, and what came of each way is told: the time was the first way's
	const set = ', list in 2';
	const listed = (how) => {
		const s = chapters({ stands: FOUR.stands, list: BESIDE, look: () => FOUR.worse });
		assert.equal(s.run(how), null);
		return [s.said.filter((what) => what.startsWith('settle')), s.steps()[0], s];
	};
	const [settles, both] = listed({});
	assert.deepEqual([settles, both], [['settle at 0.92', 'settle at 0.85'], { sheets: 11, held: 150, room: 0, saved: false, ...none, ...AFRESH, both: none }]);
	const [noSettles, untried, heavy] = listed({ measures: DEAR });
	assert.deepEqual([noSettles, untried], [[], { sheets: 11, held: 150, room: 0, saved: false, ...none, ...dear(heavy, 11), both: { ...none, ...dear(heavy, 11) } }]);
	// (the looks are made for that way as well: 0.99 is reckoned with what the list gives, and no factor is milder. By the spaces alone 0.975 is, and none lies two hundredths over it)
	assert.deepEqual(heavy.said, ['last at 1', 'last at 0.85', `last at ${UNSURE}`, `last at 0.85${set}`, `last at 0.99${set}`]);
});

test('a look that fails, whichever it is, ends the asking: nothing is settled, the page is as it was, and nothing more is looked at', () => {
	// lastsheet.js, THE CONTRACT: "'a layout failed' where a measure did, which is not the page saving nothing"
	// (> lastSheet: "the factor `why` is said of: the last one settled afresh, or the one of a look that failed")
	const seen = { 0.85: 'nine', 0.98: 'none', 0.915: 'asked', 0.945: 'none' };
	for (const [failsOn, factor] of [[2, 0.85], [3, 0.98], [4, 0.915], [5, 0.945]]) {
		// (that one alone: the ones after it would answer, and none is asked)
		const s = seenAt(seen, { failsOn, list: BESIDE });
		const before = asItStands(s);
		assert.equal(s.run(), null);
		assert.deepEqual([s.said.length, s.steps()], [failsOn, [{ sheets: 11, held: 150, room: 0, saved: false, why: 'a layout failed', factor }]], `the ${failsOn}. layout`);
		assertUntouched(s, before);
	}
});

// ---------------------------------------------------------------- milder, not tighter

/**
 * Ten sheets on which the page's own end stands `held` px down the last one, as on tenWith(), and the third part ends on a line: 10 + 3.6558 + 2, no better page than the eleven that stand (15.3758, so 15.1258 at the most). The factor that is reckoned
 * from it is the one of tenWith().
 */
const lineWith = (held) => [[2, 60], [2, 62], [2, 20], [4, held]];

test('a look that saves a sheet for a page that is no better sends the next look to a milder factor, half way from its own to the tightest one that is known to save no sheet, as long as no better page is known', () => {
	// lastsheet.js, MILDER, NOT TIGHTER: "A look that saves a sheet for a page that is no better (its ends hold less, or one of them is bare) says that this factor is too tight for the page, not too mild: the next look is made at a milder
	// factor, between it and the tightest one known to save no sheet."
	// (In half percents, which every factor is: the least one 170, FACTOR_MOST and one more 199. From lineWith(900) 0.905 is reckoned, 181: the middle to 199 is 190, and from there 194; where 190 saves no sheet it is 185. From the page that is
	// `worse`, its own end where it was, 0.975, 195: where that saves no sheet the middle to the least factor is 182, and from there back to 195 it is 188.)
	const near = { 0.85: lineWith(900) };
	const cases = [
		// [name, the looks, in the order they are made, and what each shows; the factor the page is settled at for them, none where no look leaves a better page]
		['ends that hold less, every time', near, [[RECKONED, 'worse'], [0.95, 'worse'], [0.97, 'worse']], null],
		['a bare end, and then a better page', near, [[RECKONED, 'askedAndDear'], [0.95, 'asked']], 0.95],
		['the sheet not back on the better page', near, [[RECKONED, 'worse'], [0.95, 'another']], 0.95],
		['no better twice', near, [[RECKONED, 'worse'], [0.95, 'askedAndDear'], [0.97, 'none']], 0.97],
		// "between it and the tightest one known to save no sheet"
		['the next saves no sheet, and between the two there is one', near, [[RECKONED, 'worse'], [0.95, 'stands'], [0.925, 'asked']], 0.925],
		['nor does that one leave a better page', near, [[RECKONED, 'worse'], [0.95, 'stands'], [0.925, 'worse']], null],
		['nor save a sheet', near, [[RECKONED, 'worse'], [0.95, 'stands'], [0.925, 'stands']], null],
		['the reckoned factor saves none, and the middle under it is too tight', { 0.85: 'worse' }, [[UNSURE, 'stands'], [0.91, 'worse'], [0.94, 'another']], 0.94],
		['a factor that saves no sheet has no milder one after it', { 0.85: 'worse' }, [[UNSURE, 'stands'], [0.91, 'stands'], [0.88, 'none']], 0.88],
		// "Only while no better page is known, though (`short`): with one known at a tighter factor the mildest better page lies between the two, and the looks stay there."
		['a better page at the least factor', { 0.85: 'nine' }, [[0.98, 'worse'], [0.915, 'askedAndDear'], [0.88, 'worse']], 0.85],
		['and one of a middle', { 0.85: 'nine' }, [[0.98, 'worse'], [0.915, 'none'], [0.945, 'worse']], 0.915],
	];
	for (const [name, least, looks, settled] of cases) {
		const s = seenAt({ ...least, ...Object.fromEntries(looks) });
		const before = asItStands(s);
		assert.equal(s.run({ measures: DEAR }), null, name);
		// (the time buys no settle in the dark: what is settled is what a look vouched for. Where the least factor has the better page it is settled as well)
		const second = least[0.85] === 'nine' && settled !== 0.85 ? [0.85] : [];
		assert.deepEqual(looksAndSettles(s), [[0.85, ...looks.map(([factor]) => factor)], settled === null ? [] : [settled, ...second]], name);
		assert.equal(s.steps()[0].why, settled === null ? 'the least factor leaves no better page' : 'settled afresh it saves no sheet', name);
		assertUntouched(s, before, name);
	}
});

test('such a look keeps two hundredths from every factor that was looked at, goes to no factor over 97.5%, and is one of the looks that the time buys', () => {
	// lastsheet.js > lastSheet: the next look is made where it is FACTOR_STEP or more over the one that was too tight, and under the tightest that is known to save no sheet, or half a percent over FACTOR_MOST
	const looked = (held, seen, looks) => {
		const s = seenAt({ 0.85: lineWith(held), ...seen }, { looks });
		s.run({ measures: DEAR });
		return looksAndSettles(s)[0].slice(1);
	};
	// the middle of 191 and 199 half percents is 195, four over; of 192 and 199 it is 195 too, three over
	assert.deepEqual(looked(635.33, { 0.955: 'worse', 0.975: 'worse' }), [0.955, 0.975], '1000 + 150 - 635.33 px gained, less 14.67: 1 - 0.15 * 145.33 / 500 is 0.9564');
	assert.deepEqual(looked(550, { 0.96: 'worse' }), [0.96], 'of 585.33: 0.9628');
	// of 183 and 191 it is 187, and of 184 and 191 the same
	assert.deepEqual(looked(871.33, { 0.915: 'worse', 0.955: 'stands', 0.935: 'worse' }), [0.915, 0.955, 0.935]);
	assert.deepEqual(looked(855.33, { 0.92: 'worse', 0.955: 'stands' }), [0.92, 0.955], 'of 280: 0.9221');
	// "as many as the time buys (... TRIES at most and one at least, looksFor)"
	assert.deepEqual(looked(900, { [RECKONED]: 'worse', 0.95: 'worse' }, 2), [RECKONED, 0.95]);
	assert.deepEqual(looked(900, { [RECKONED]: 'worse' }, 1), [RECKONED]);
});

test('the page is settled afresh at the milder factor that such looks found, as at any that a look vouches for, and that page stands where it is the better one', () => {
	// lastsheet.js, THE CONTRACT: "the page is settled afresh with the mildest factor that leaves a better page"; `afresh: true` is said of a sheet that no look had vouched for
	const seen = { 0.85: lineWith(900), [RECKONED]: 'worse', 0.95: 'asked' };
	const milder = (settled, how) => {
		const s = seenAt(seen, { settled });
		return [wentTo(s, how), looksAndSettles(s)[1], s.steps()[0].afresh];
	};
	// (a hole is left, or the page is too dear for a settle in the dark: this one is made all the same)
	for (const how of [{}, { measures: DEAR }, { wait: true }]) assert.deepEqual(milder({ 0.95: 'asked' }, how), [[0.95, undefined, 1], [0.95], undefined], JSON.stringify(how));
	// The least factor leaves no better page: what is settled there after it is settled in the dark, as far as the time buys that
	assert.deepEqual(milder({ 0.95: 'none', 0.85: 'asked' }, { measures: DEAR }), [[0.95, 'none', 1], [0.95], undefined]);
	assert.deepEqual(milder({ 0.95: 'none', 0.85: 'asked' }), [[0.85, undefined, 2], [0.95, 0.85], true]);
	assert.deepEqual(milder({ 0.95: 'stands', 0.85: 'asked' }, { measures: DEAR }), [[null, undefined, 1], [0.95], undefined]);
});

test('a look whose page has a new bare end is no better page, however little it is held to cost, and the next look is made at a milder factor for it as well', () => {
	// lastsheet.js, MILDER, NOT TIGHTER: "or one of them is bare"; NO NEW BARE END. No end of the page that stands is as good as bare: 100 px and 150, 11 + 1.28 + 0.72. A line of 50 px where 100 stood is ten sheets and two, a sheet less; one of 51 ten and 1.984
	const [stands, bare, not] = [[[2, 100], [2, 900], [3, 300], [4, 150]], [[2, 50], [2, 900], [3, 300], [3, 900]], [[2, 51], [2, 900], [3, 300], [3, 900]]];
	assert.deepEqual([costs(stands), costs(bare), nearOf(stands), bareOf(bare), bareOf(not)], [13, 12, 0, 1, 0], 'the ground');
	const looks = (milder, tighter, how = {}) => {
		const s = chapters({ stands, look: ({ factor }) => (factor < 0.94 ? tighter : milder), settled: { 'at 0.95': not } });
		const went = wentTo(s, { measures: DEAR, ...how });
		return [went, ...looksAndSettles(s)];
	};
	assert.deepEqual(looks(not, bare), [[0.95, undefined, 1], [0.85, RECKONED, 0.95], [0.95]]);
	// (one end fewer that holds little: such a look says nothing for its factor, and none is settled at. With two fewer it does: IN RESERVE)
	assert.deepEqual(looks(bare, bare), [[null, undefined, 0], [0.85, RECKONED, 0.95, 0.97], []]);
	assert.deepEqual(looks(not, not)[1], [0.85, RECKONED], 'the ground: not bare, a better page at the reckoned factor');
});

// ---------------------------------------------------------------- what a settled page is held against

/** The looks of a page that has four of them, each a better page: the sheet asked about back at the least factor and at 0.915, and not at 0.98 and at 0.945. It is settled at 0.98 first; 0.915 is the second factor, and 0.945 and the least one are the other looks that showed a better page (`spare`). */
const fourLooks = (spare, second = 'asked', least = 'nine') => ({ 0.85: least, 0.98: 'none', 0.915: second, 0.945: spare });

/** What came of the settles of fourLooks(): [the factor whose page stands, `gone`], the factors settled at. */
function heldAgainst(seen, settled, how = { measures: DEAR }) {
	const s = seenAt(seen, { settled });
	const [factor, gone] = wentTo(s, how);
	return [[factor, gone], looksAndSettles(s)[1]];
}

test('at another factor whose look showed a better page the page is settled only where the ends of that look weigh a quarter of a sheet less than those of the page that is kept, and not where none is kept', () => {
	// lastsheet.js, WHAT A SETTLED PAGE IS HELD AGAINST: "The other looks that showed a better page at a tighter factor are settled at too (`spare`), but only where the look there shows ends that weigh less, by WORTH or more, than those of the page that is kept"
	// (`none` weighs 4.3758, `nearly` 4.4910, `exchanged` 2.6478, `another` 2.5326, `cleaner` 0.72, and the pages with the sheet back 3.6558)
	const [second, all] = [[0.98, 0.915], [0.98, 0.945, 0.915]];
	for (const [kept, spare, settles] of [
		['none', 'none', second], ['none', 'nearly', second], ['none', 'another', all], ['none', 'exchanged', all], ['none', 'cleaner', all],
		['another', 'another', second], ['another', 'exchanged', second], ['another', 'none', second], ['another', 'cleaner', all], ['exchanged', 'another', second],
		// no page is kept from the first settle: nothing is held against the look, and the second factor is next
		['stands', 'cleaner', second], ['worse', 'cleaner', second],
	]) {
		// (0.945 leaves nothing, and 0.915 the sheet back on ends of 3.6558: the least factor, whose look says the same, is not asked past it)
		assert.deepEqual(heldAgainst(fourLooks(spare), { 0.98: kept, 0.915: 'asked' })[1], settles, `${kept} is kept, the look at 0.945 shows ${spare}`);
	}
	// "by WORTH or more": 1.5 of the page that is kept against 1.25, to the last figure, and a hair over it. (Every end at 175 px, half a sheet, 112.5, nine eighths, or 237.5, an eighth: 11 + 3.875 stand; at 0.85 the sheet is back on 9 + 3.375, from which 0.975 is reckoned, and
	// between the two at 0.91, on 10 + 3.375; at 0.94 it is not)
	const edge = (hair) => {
		const [kept, looked] = [[[2, 175], [2, 175], [2, 400], [4, 175]], [[2, 175], [2, 175], [2, 237.5], [2, 237.5 - hair]]];
		assert.deepEqual([weightOf(kept), weightOf(looked) - 1.25 < 1e-9], [1.5, hair === 0], 'the ground');
		const seen = { 0.85: [[2, 112.5], [2, 112.5], [2, 112.5], [3, 1000]], 0.975: kept, 0.91: [[2, 112.5], [2, 112.5], [2, 112.5], [4, 900]], 0.94: looked };
		const s = chapters({ stands: [[2, 112.5], [2, 112.5], [2, 112.5], [5, 175]], look: ({ factor }) => (assert.ok(factor in seen, `no look at ${factor}`), seen[factor]), settled: { 'at 0.975': kept } });
		s.run({ measures: DEAR });
		return looksAndSettles(s)[1];
	};
	assert.deepEqual([edge(0), edge(0.1)], [[0.975, 0.94, 0.91], [0.975, 0.91]]);
});

test('once a page with the sheet asked about back is kept, every factor still to come is asked only for ends that weigh less by a quarter of a sheet; where no look shows such ends that page is the answer there and then', () => {
	// lastsheet.js, WHAT A SETTLED PAGE IS HELD AGAINST: "and once a page with the sheet back is kept, every factor still to come is asked only for that (`seek`). So the answer with the sheet back ends the asking where no look has shown a lighter page, and is kept while one has"
	const cases = [
		// [the looks at 0.945 and at 0.915, what the settles leave, what stands, the settles]. The first settle has the sheet back, on ends of 3.6558: 3.4058 is lighter by a quarter
		['no look is lighter', ['none', 'asked'], { 0.98: 'asked' }, [0.98, undefined], [0.98]],
		['nor by a quarter', ['nearly', 'askedAndNew'], { 0.98: 'asked' }, [0.98, undefined], [0.98]],
		// (`another`, 2.5326: 0.945 is settled for it. Not 0.915 after it, whose look has the sheet back and is no lighter, though it is the second factor)
		['one is, in vain', ['another', 'asked'], { 0.98: 'asked', 0.945: 'stands', 0.915: 'clean' }, [0.98, undefined], [0.98, 0.945]],
		['one is, a page that is no better', ['another', 'asked'], { 0.98: 'asked', 0.945: 'worse', 0.915: 'clean' }, [0.98, undefined], [0.98, 0.945]],
		['one is, and its page is no lighter once it is settled', ['another', 'asked'], { 0.98: 'asked', 0.945: 'askedAndNew', 0.915: 'clean' }, [0.98, undefined], [0.98, 0.945]],
		// "of the pages kept the later one stands only where its ends weigh less by WORTH or more": also one on which the sheet that was asked about stands
		['one is, and so is its page', ['another', 'asked'], { 0.98: 'asked', 0.945: 'another' }, [0.945, 'another'], [0.98, 0.945]],
		// the second factor's look is the lighter one (`clean` weighs nothing), and 0.945, no lighter, is passed over
		['the second factor is', ['none', 'clean'], { 0.98: 'asked', 0.915: 'clean' }, [0.915, undefined], [0.98, 0.915]],
		['the second factor is, in vain', ['none', 'clean'], { 0.98: 'asked', 0.915: 'stands' }, [0.98, undefined], [0.98, 0.915]],
		['both are, and the first of them leaves the lighter page', ['cleaner', 'cleanWithNew'], { 0.98: 'asked', 0.945: 'cleaner', 0.915: 'cleanWithNew' }, [0.915, undefined], [0.98, 0.945, 0.915]],
		['both are, and the first of them leaves what no other is lighter than', ['cleaner', 'cleanWithNew'], { 0.98: 'asked', 0.945: 'clean' }, [0.945, undefined], [0.98, 0.945]],
		['both are, and the first of them leaves none', ['cleaner', 'cleanWithNew'], { 0.98: 'asked', 0.945: 'stands', 0.915: 'clean' }, [0.915, undefined], [0.98, 0.945, 0.915]],
	];
	for (const [name, [spare, second], settled, stands, settles] of cases) assert.deepEqual(heldAgainst(fourLooks(spare, second), settled), [stands, settles], name);
	// (and so where the page with the sheet back comes second, past one on which it stands: 0.85 is asked for lighter ends then, and for nothing else)
	assert.deepEqual(heldAgainst(fourLooks('none', 'asked', 'nine'), { 0.98: 'none', 0.915: 'asked', 0.85: 'clean' }), [[0.915, undefined], [0.98, 0.915]]);
	const lighter = [[1, 990], [1, 990], [3, 300], [4, 1000]]; // nine sheets as `nine`, so that 0.98 is reckoned from it as well, and no end holds little
	assert.deepEqual(heldAgainst(fourLooks('none', 'asked', lighter), { 0.98: 'none', 0.915: 'asked', 0.85: 'clean' }), [[0.85, undefined], [0.98, 0.915, 0.85]]);
	assert.deepEqual(heldAgainst(fourLooks('none', 'asked', lighter), { 0.98: 'none', 0.915: 'asked', 0.85: 'asked' }), [[0.915, undefined], [0.98, 0.915, 0.85]]);
});

test('of a page with the sheet back and a later one the later stands where its ends weigh a quarter of a sheet less, to the last figure, whether that sheet is back on it or not', () => {
	// lastsheet.js, WHAT A SETTLED PAGE IS HELD AGAINST: "of the pages kept the later one stands only where its ends weigh less by WORTH or more, and the one that stands at the end is the answer"
	// (11 + 3.875 stand, as above. The look at the least factor has every end back, so 0.9 is reckoned: 1 - 0.15 * 170.33 / 260.33; the page that is settled there has the sheet back and weighs 1.5, three ends of half a sheet)
	const [stands, light, first] = [[[2, 112.5], [2, 112.5], [2, 112.5], [5, 175]], [[2, 400], [2, 400], [2, 400], [4, 900]], [[2, 175], [2, 175], [2, 175], [4, 900]]];
	const which = (later) => {
		const s = chapters({ stands, look: ({ factor }) => (factor === FACTOR_LEAST ? light : first), settled: { 'at 0.9': first, 'at 0.85': later } });
		const [factor, gone, settles] = wentTo(s, { measures: DEAR });
		assert.equal(settles, 2, 'the ground: the page of the first settle is kept, and the asking goes on for the ends that the look at the least factor shows');
		return [factor, gone];
	};
	// (`gone` is 'another' where that sheet still holds little: the third part's end is back)
	assert.deepEqual([which([[2, 175], [2, 112.5], [2, 400], [4, 400]]), which([[2, 175], [2, 175], [2, 400], [4, 237.5]]), which([[2, 175], [2, 175], [2, 400], [4, 237.4]])], [[0.9, undefined], [0.85, 'another'], [0.85, 'another']]);
	assert.deepEqual([which([[2, 175], [2, 175], [2, 237.5], [4, 237.5]]), which([[2, 175], [2, 175], [2, 237.5], [4, 237.4]])], [[0.85, 'none'], [0.9, undefined]], 'the sheet stands: 1.25, and a hair more');
	assert.deepEqual([which([[2, 175], [2, 175], [2, 237.5], [4, 287.5]]), which([[2, 175], [2, 175], [2, 175], [4, 900]])], [[0.85, undefined], [0.9, undefined]], 'the sheet is back: 1.13, and 1.5');
});

test('a look whose page is no better shows nothing, however little its ends weigh: past a page with the sheet back its factor is not settled at, though the time would buy it', () => {
	// lastsheet.js, WHAT A SETTLED PAGE IS HELD AGAINST: "The other looks that showed a better page"
	// (13 stand, 11 and 2. The look at the least factor has an end of a line where 100 px stood, a new bare end: 10 + 2. The page that is settled at 0.905 has the sheet back on ends of 60 px and 180: 1.8432 + 0.4608, 2.304, over a quarter more than those of that look)
	const [stands, least, kept] = [elevenWith(100), left(50), [[2, 60], [2, 180], [3, 300], [3, 900]]];
	assert.ok(weightOf(least) <= weightOf(kept) - 0.25 && costs(kept) <= costs(stands) - 0.25 && bareOf(least) > nearOf(stands), 'the ground');
	const s = chapters({ stands, look: ({ factor }) => (factor === FACTOR_LEAST ? least : kept), settled: { [`at ${RECKONED}`]: kept, 'at 0.85': FOUR.clean } });
	assert.deepEqual([wentTo(s), looksAndSettles(s)], [[RECKONED, undefined, 1], [[0.85, RECKONED], [RECKONED]]]);
	// and so between the two factors: at 0.945 the look has that line, on the way to the sheet that is back at 0.915 and at the least factor (nine sheets, and 0.98 reckoned from them); the page that is kept from 0.98 weighs 1.8432 + 0.4608 with the sheet not back
	const held = [[2, 60], [2, 900], [3, 300], [3, 180]];
	const seen = { 0.85: [[2, 100], [2, 900], [3, 300], [2, 1000]], 0.98: held, 0.915: left(100), 0.945: least };
	const second = chapters({ stands, look: ({ factor }) => seen[factor], settled: { 'at 0.98': held, 'at 0.945': FOUR.clean, 'at 0.915': left(100) } });
	assert.deepEqual([wentTo(second), looksAndSettles(second)], [[0.915, undefined, 2], [[0.85, 0.98, 0.915, 0.945], [0.98, 0.915]]]);
});

test('past a page that would do, from a settle that a look had vouched for, the settle at the least factor is made whatever the time buys where its look has the sheet back or shows ends lighter by a quarter of a sheet, and in the dark where it has neither', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "Past a page that a settle gave which a look had vouched for (`would`), what is tried is a try in the dark and is bought as those are (LAST_TIME)" but for the ones whose look has the sheet back, "or shows ends that weigh less"
	const weights = { none: 4.3758, nearly: 4.4910, another: 2.5326, exchanged: 2.6478, cleaner: 0.72, twoOthers: 0.72, asked: 3.6558 };
	for (const [name, weight] of Object.entries(weights)) assert.ok(Math.abs(weightOf(FOUR[name]) - weight) < 1e-3, name);
	for (const kept of ['none', 'another', 'exchanged', 'cleaner']) {
		for (const least of ['none', 'nearly', 'another', 'exchanged', 'cleaner', 'twoOthers', 'asked']) {
			const settles = (how) => {
				const s = chapters({ stands: FOUR.stands, look: ({ factor }) => (factor === FACTOR_LEAST ? FOUR[least] : FOUR.none), settled: new Proxy({}, { get: (none, at) => (at === 'at 0.85' ? undefined : FOUR[kept]) }) });
				s.run(how);
				return looksAndSettles(s)[1].slice(1);
			};
			const made = least === 'asked' || weights[least] <= weights[kept] - 0.25;
			const about = `${kept} is kept, the look at the least factor shows ${least}`;
			assert.deepEqual([settles({ measures: DEAR }), settles({ wait: true }), settles({ measures: ONE })], [made ? [0.85] : [], made ? [0.85] : [], [0.85]], about);
		}
	}
});

test('past a page that would do a factor whose own look has the sheet asked about back is settled at whatever the time buys, though the look at the least factor has it not', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: what is bought as a try in the dark past such a page is "every settle but one whose way's look at the least factor, or whose own, has the sheet that was asked about back" (> lastSheet, inDark)
	// (0.975 saves no sheet; between it and the least factor 0.91 has the sheet back, and over that 0.94 a better page without it, which is settled first. `another` is kept from there, and no look shows ends that are lighter)
	const seen = { 0.85: 'none', 0.975: 'stands', 0.91: 'asked', 0.94: 'none' };
	assert.deepEqual(heldAgainst(seen, { 0.94: 'another', 0.91: 'clean' }), [[0.91, undefined], [0.94, 0.91]]);
	// and in vain: the least factor is another look that showed a better page, and shows no lighter one
	for (const how of [{ measures: DEAR }, {}]) assert.deepEqual(heldAgainst(seen, { 0.94: 'another', 0.91: 'stands', 0.85: 'clean' }, how), [[0.94, 'another'], [0.94, 0.91]]);
});

test('past a page that would do, with no time for a settle in the dark, the way with the list in columns is gone on with where its look at the least factor has the sheet back, or is a better page whose ends weigh less by a quarter of a sheet', () => {
	// lastsheet.js > lastSheet: "past a page that would do, a way whose look at the least factor has not the sheet that was asked about back, and shows no ends that weigh less by WORTH or more than the kept page's, is a try in the dark, and the time buys none: the looks that reckon a factor are spared"
	/** Whether more than that one look is made of the way with the list, whose looks show `listed`; `kept` is the page that the spaces alone leave. */
	const goneOn = (stands, kept, listed) => {
		const s = chapters({ stands, list: BESIDE, look: ({ columns }) => (columns > 1 ? listed : kept), settled: new Proxy({}, { get: (none, at) => (at.includes('list') || at === 'at 0.85' ? undefined : kept) }) });
		s.run({ measures: DEAR });
		assert.equal(s.steps()[0].gone !== undefined, true, 'the ground: a page is kept on which the sheet stands');
		return s.said.filter((what) => what.startsWith('last') && what.includes('list in 2')).length > 1;
	};
	const four = (kept, listed) => goneOn(FOUR.stands, FOUR[kept], FOUR[listed]);
	assert.deepEqual([four('none', 'asked'), four('another', 'asked')], [true, true], 'the sheet is back');
	assert.deepEqual([four('none', 'another'), four('none', 'cleaner'), four('another', 'cleaner'), four('none', 'none'), four('none', 'nearly'), four('another', 'exchanged'), four('another', 'none')], [true, true, true, false, false, false, false]);
	// to the last figure: 1.5 is kept, and 1.25 is lighter by a quarter of a sheet (11 + 3.875 stand)
	const stands = [[2, 112.5], [2, 112.5], [2, 112.5], [5, 175]];
	const kept = [[2, 175], [2, 175], [2, 400], [4, 175]];
	assert.deepEqual([237.5, 237.4].map((px) => goneOn(stands, kept, [[2, 175], [2, 175], [2, 237.5], [4, px]])), [true, false]);
	// and on a better page: with an end of a line where 100 px stood the ends are lighter, 2.1568 against 1.8432 + 0.6272, and the page is no better one (NO NEW BARE END); with that end where it was they are 1.4368
	const heavier = [[2, 60], [2, 900], [3, 300], [3, 160]];
	const listed = (px) => [[2, px], [2, 900], [3, 300], [3, 230]];
	assert.ok(weightOf(listed(50)) <= weightOf(heavier) - 0.25 && costs(heavier) <= costs(elevenWith(100)) - 0.25, 'the ground');
	assert.deepEqual([50, 100].map((px) => goneOn(elevenWith(100), heavier, listed(px))), [false, true]);
});

test('where a page with the sheet back is kept for lighter ends and the settle for them ends the asking, the spaces with the list in columns are not looked at', () => {
	// lastsheet.js, WHAT A SETTLED PAGE IS HELD AGAINST: "and the one that stands at the end is the answer"; THE ASKING GOES ON past a page only for the sheet that still holds little on it, or for ends that a look has shown
	const between = [[2, 62], [2, 70], [3, 300], [3, 900]]; // 1.8126 + 1.6928 = 3.5054
	assert.ok(weightOf(between) <= weightOf(FOUR.askedAndNew) - 0.25 && weightOf(between) > weightOf(FOUR.asked) - 0.25, 'the ground');
	for (const [second, settled, stands] of [
		['asked', { 0.98: 'asked', 0.945: 'another' }, [0.945, 'another']], // lighter, and it stands though the sheet does as well: it is the answer
		['asked', { 0.98: 'asked', 0.945: 'askedAndNew' }, [0.98, undefined]], // no lighter: the first page is
		[between, { 0.98: 'asked', 0.945: 'askedAndNew' }, [0.98, undefined]], // (lighter than the page that was settled last, and not than the one that is kept)
	]) {
		const s = seenAt(fourLooks('another', second), { settled, list: BESIDE });
		const [factor, gone] = wentTo(s, { measures: DEAR });
		assert.deepEqual([[factor, gone], looksAndSettles(s)], [stands, [[0.85, 0.98, 0.915, 0.945], [0.98, 0.945]]]);
	}
});

// ---------------------------------------------------------------- a hole at the first factor

/** The same page of FOUR's for a settle at any factor there is, as `settled` of seenAt(). */
const everywhere = (page) => Object.fromEntries(Array.from({ length: 30 }, (_, nth) => [(170 + nth) / 200, page]));

test('where the first settle of a way saves the sheet for a better page and leaves a hole that the page had not, the page is settled half way from its factor to 1 next, and then at the tighter one', () => {
	// lastsheet.js, A HOLE AT THE FIRST FACTOR: "Where the first settle of a way saves the sheet for a better page and leaves a hole that the page had not, one settle is made half way from its factor to 1 (`up`) ... On a page without a hole it is the next settle, before the tighter one."
	// (where the page has holes left, and is asked before the tries against them, it is the last of its way: the tests of `wait` below)
	/** The factors settled at, on a page whose look at the least factor holds `held` px, so that `first` is reckoned: every settle has the sheet back, and leaves a hole. */
	const settles = (held, seen) => {
		const s = seenAt({ 0.85: tenWith(held), ...seen }, { settled: everywhere('asked') });
		assert.equal(s.run({ measures: DEAR, next: runOf(0.5) }), null);
		assert.deepEqual([s.steps()[0].why, s.steps()[0].factor], ['it saves a sheet and leaves a hole', 0.85]);
		return looksAndSettles(s)[1];
	};
	const back = (factor) => ({ [factor]: 'asked' });
	// (in half percents, rounded down: 0.905 is 181, and half way to 200 is 190.5; 0.915 is 183, 191.5; 0.92 is 184, 192; 0.875 is 175, 187.5. `held`: what 1 - 0.15 * 145.33 / (1135.33 - held) is that factor of)
	assert.deepEqual([settles(900, back(RECKONED)), settles(871.33, back(0.915)), settles(855.33, back(0.92)), settles(957.33, back(0.875))], [[RECKONED, 0.95, 0.85], [0.915, 0.955, 0.85], [0.92, 0.96, 0.85], [0.875, 0.935, 0.85]]);
	// (only where there is room for it: under 97%, FACTOR_MOST less FACTOR_STEP, and over the least factor. 0.965 is 193, and half way 196.5)
	assert.deepEqual([settles(455.33, back(0.965)), settles(335.33, back(0.97)), settles(1000, { 0.92: 'stands', 0.885: 'stands' })], [[0.965, 0.98, 0.85], [0.97, 0.85], [0.85]]);
});

test('that guess is made once, and only after the first settle of a way: after one that a look vouched for, that saved the sheet for a better page, turned nothing, and left more empty than the page by over five hundredths', () => {
	// (lastsheet.js, A HOLE AT THE FIRST FACTOR, as above; HOLES_SLACK is what "a hole that the page had not" is: "so much more of a sheet left empty is no price")
	const TURNED_HOLED = { ...runOf(0.5), turned: TURNED.turned };
	/** The factors settled at on FOUR's page whose looks have the sheet back, [what each settle leaves, its run], and what stands then. */
	const settles = (pages, runs, how = {}) => {
		const at = [RECKONED, 0.95, 0.85];
		const s = seenAt({ 0.85: 'asked', [RECKONED]: 'asked' }, { settled: Object.fromEntries(pages.map((page, nth) => [at[nth], page])) });
		const answer = s.run({ measures: DEAR, next: [...runs, runOf(), runOf()], ...how });
		return [s.said.filter((what) => what.startsWith('settle')).map((what) => Number(what.slice(10))), answer && answer.factor];
	};
	const [guessed, not] = [[RECKONED, 0.95, 0.85], [RECKONED, 0.85]];
	const hole = [runOf(0.5)];
	assert.deepEqual(settles(['asked', 'stands', 'asked'], hole), [guessed, 0.85], 'the ground: a guess in vain');
	assert.deepEqual(settles(['asked', 'asked'], hole), [[RECKONED, 0.95], 0.95], 'the guess is the answer');
	assert.deepEqual(settles(['none', 'asked'], hole), [[RECKONED, 0.95], 0.95], 'after any better page');
	// "saves the sheet for a better page"
	for (const page of ['worse', 'askedAndDear', 'stands']) assert.deepEqual(settles([page, 'asked', 'asked'], hole), [not, 0.85], `after the page that is ${page}`);
	// "a hole that the page had not": the holes of the page that stands, and five hundredths more, are no reason
	assert.deepEqual([0.5, 0.55].map((share) => settles(['asked'], [runOf(share)], { first: runOf(0.5) })), [[[RECKONED], RECKONED], [[RECKONED], RECKONED]]);
	assert.deepEqual(settles(['asked', 'asked'], [runOf(0.56)], { first: runOf(0.5) }), [[RECKONED, 0.95], 0.95]);
	assert.deepEqual(settles(['asked', 'asked', 'asked'], [TURNED_HOLED]), [not, 0.85], 'a piece turned');
	// not after the second settle, nor after the guess
	assert.deepEqual(settles(['stands', 'asked', 'asked'], [runOf(), runOf(0.5)]), [not, null]);
	assert.deepEqual(settles(['asked', 'asked', 'asked'], [runOf(0.5), runOf(0.5), runOf(0.5)]), [guessed, null]);
	// nor after one that no look vouched for: the settles in the dark are 0.92 and 0.85
	const dark = chapters({ stands: FOUR.stands, settled: { 'at 0.92': FOUR.asked, 'at 0.85': FOUR.asked } });
	assert.equal(dark.run({ next: [runOf(0.5), runOf(0.5)] }), null);
	assert.deepEqual(looksAndSettles(dark)[1], [0.92, 0.85]);
	// (a settle that ends not firm has no holes to tell of)
	assert.deepEqual(settles(['asked', 'asked', 'asked'], [UNSETTLED]), [not, 0.85]);
});

test('the guess is made on the way\'s own time and tells that no look vouched for its page; each way has its own', () => {
	// lastsheet.js, THE CONTRACT: "`afresh: true` beside `saved` is a sheet saved by a settle that no look had vouched for"; A HOLE AT THE FIRST FACTOR: "the first settle of a way"; "it is the one settle here that no look vouches for and no time is asked about (one a way ...)"
	// (made though a hole is left or the page is too dear: what waits or is bought is a settle in the dark. With a hole left it comes last, after the least factor, which leaves the page as it stood here)
	for (const [how, settles] of [[{}, [RECKONED, 0.95]], [{ measures: DEAR }, [RECKONED, 0.95]], [{ wait: true }, [RECKONED, 0.85, 0.95]], [{ wait: true, measures: DEAR }, [RECKONED, 0.85, 0.95]]]) {
		const s = seenAt({ 0.85: 'asked', [RECKONED]: 'asked' }, { settled: { [RECKONED]: 'asked', 0.95: 'asked' } });
		const answer = s.run({ ...how, next: [runOf(0.5), runOf(), runOf()] });
		assert.deepEqual([answer.factor, answer.to, looksAndSettles(s)[1]], [0.95, 10, settles], JSON.stringify(how));
		assert.deepEqual(s.steps(), [{ sheets: 11, held: 150, room: 0, saved: true, afresh: true, factor: 0.95, type: 0.99, to: 10, tokens: 38 }]);
	}
	// The spaces by themselves in vain, a hole first; and the list in columns with them, 100 px less to give: 1 - 0.15 * 45.33 / 135.33 is 0.945 (189), and half way to 1 0.97 (194.5)
	const set = ', list in 2';
	const s = chapters({ stands: FOUR.stands, list: BESIDE, look: () => FOUR.asked, settled: { [`at ${RECKONED}`]: FOUR.asked, [`at 0.945${set}`]: FOUR.asked, [`at 0.97${set}`]: FOUR.asked } });
	const answer = s.run({ measures: DEAR, next: [runOf(0.5), runOf(), runOf(), runOf(0.5), runOf()] });
	assert.deepEqual(s.said.filter((what) => what.startsWith('settle')), [`settle at ${RECKONED}`, 'settle at 0.95', 'settle at 0.85', `settle at 0.945${set}`, `settle at 0.97${set}`]);
	assert.deepEqual([answer.factor, answer.list, s.steps()[0].afresh], [0.97, 2, true]);
	// and a page kept from a way before does not stand in its way: `another` from the spaces alone (0.975, no room for a guess), and the way with the list leaves a hole first
	const past = chapters({ stands: FOUR.stands, list: BESIDE, look: ({ columns }) => (columns > 1 ? FOUR.asked : FOUR.none), settled: { [`at ${UNSURE}`]: FOUR.another, [`at 0.945${set}`]: FOUR.asked, [`at 0.97${set}`]: FOUR.clean } });
	const clean = past.run({ measures: DEAR, next: [runOf(), runOf(0.5), runOf()] });
	assert.deepEqual([clean.factor, clean.list], [0.97, 2]);
	assert.deepEqual(past.said.filter((what) => what.startsWith('settle')), [`settle at ${UNSURE}`, `settle at 0.945${set}`, `settle at 0.97${set}`]);
});

test('past a page that would do the guess is a try in the dark like every settle there whose look has not the sheet asked about back: it is made where the time buys it, and what it takes is no longer there for the tighter factor', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "Past a page that a settle gave which a look had vouched for (`would`), what is tried is a try in the dark"; lastSheet: "past a page that would do every settle but one whose way's look at the least factor, or whose own, has the sheet that
	// was asked about back, or whose own shows ends that weigh less". A guess has no look of its own.
	// (the spaces by themselves: only the look at the least factor shows a better page, so one settle, which that look vouches for, and its page is kept with the sheet that was asked about still there. With the list in columns the looks at 0.92 and under show such a page, and none of them has that sheet back:
	// 0.99 is looked at, 0.92 and 0.955 between them, and the guess is 0.96)
	const set = ', list in 2';
	const settles = (how) => {
		const s = chapters({
			stands: FOUR.stands, list: BESIDE, look: ({ factor, columns }) => (factor <= (columns > 1 ? 0.92 : 0.85) ? FOUR.none : FOUR.stands),
			settled: { 'at 0.85': FOUR.another, [`at 0.92${set}`]: FOUR.asked, [`at 0.96${set}`]: FOUR.stands, [`at 0.85${set}`]: FOUR.asked },
		});
		const answer = s.run({ ...how, next: [runOf(), runOf(0.5), runOf(), runOf()] });
		return [s.said.filter((what) => what.startsWith('settle')), answer.factor, answer.list];
	};
	assert.deepEqual(settles({}), [['settle at 0.85', `settle at 0.92${set}`, `settle at 0.96${set}`], 0.85, undefined], 'two settles in the dark: the first of the way and the guess');
	assert.deepEqual(settles({ measures: ONE }), [['settle at 0.85', `settle at 0.92${set}`], 0.85, undefined], 'one: no guess');
	assert.deepEqual(settles({ measures: DEAR }), [['settle at 0.85'], 0.85, undefined], 'none: the way is not settled at all');
});

test('a page kept from such a guess ends nothing: what a look vouches for is settled after it as if no page were kept', () => {
	// lastsheet.js, A HOLE AT THE FIRST FACTOR: "It is a guess: no look is made for it, and it is the one settle here that no look vouches for"; WHICH PAGE IS BETTER: "Past a page that a settle gave which a look had vouched for (`would`), what is tried is a try in the dark"; "A page kept from a settle in the dark ends nothing,
	// and what a look vouches for is tried after it as it always was."
	// (a part of two sheets that ends 60 px down the second is asked about; every look shows a page a sheet shorter with the other part's end back, which vouches for a settle at the least factor as well: 0.92 is reckoned)
	const [stands, another, back] = [[[2, 60], [2, 62], [3, 300]], [[2, 60], [1, 990], [3, 300]], [[1, 990], [2, 62], [3, 300]]];
	const settles = (how) => {
		const s = chapters({ stands, look: () => another, settled: { 'at 0.92': another, 'at 0.96': another, 'at 0.85': back } });
		const answer = s.run({ ...how, next: [runOf(0.5), runOf(), runOf()] });
		return [looksAndSettles(s)[1], answer.factor];
	};
	assert.deepEqual(settles({}), [[0.92, 0.96, 0.85], 0.85], 'where the time buys a settle in the dark');
	assert.deepEqual(settles({ measures: DEAR }), [[0.92, 0.96, 0.85], 0.85], 'and where it buys none');
});

test('past a page with the sheet asked about back the spaces are asked with the list in columns only for ends that weigh less, as every factor still to come is', () => {
	// lastsheet.js, WHAT A SETTLED PAGE IS HELD AGAINST: "once a page with the sheet back is kept, every factor still to come is asked only for that (`seek`)": the factors of the way with the list as well, whose looks show no ends here that weigh less than those of the page that is kept
	// (every look from 0.86 down has every end back, and every other one only the sheet that was asked about, as every settle has but the one at the least factor: 3.6558)
	const s = chapters({
		stands: FOUR.stands, list: BESIDE,
		look: ({ factor, columns }) => (factor <= 0.86 && columns === 1 ? FOUR.clean : FOUR.asked),
		settled: new Proxy({}, { get: (none, at) => (at === 'at 0.85' ? undefined : FOUR.asked) }),
	});
	const answer = s.run({ measures: DEAR });
	assert.deepEqual([answer.factor, 'list' in answer], [0.99, false], 'the page that stands is that of the first settle either way');
	assert.deepEqual(s.said.filter((what) => what.startsWith('settle')), ['settle at 0.99', 'settle at 0.85']);
	// (and where the looks of that way do show them, it is settled at their factor, the first of its way like any other)
	const lighter = chapters({
		stands: FOUR.stands, list: BESIDE,
		look: ({ factor, columns }) => (factor <= 0.86 || columns > 1 ? FOUR.clean : FOUR.asked),
		settled: { 'at 0.99': FOUR.asked, 'at 0.99, list in 2': FOUR.clean },
	});
	const clean = lighter.run({ measures: DEAR });
	assert.deepEqual([clean.factor, clean.list, lighter.said.filter((what) => what.startsWith('settle'))], [0.99, 2, ['settle at 0.99', 'settle at 0.85', 'settle at 0.99, list in 2']]);
});

test('the settle half way to 1 is made though only lighter ends are asked for by then: it has no look that could show them, and it is made once a way', () => {
	// lastsheet.js, A HOLE AT THE FIRST FACTOR: "Where the first settle of a way saves the sheet for a better page and leaves a hole that the page had not, one settle is made half way from its factor to 1 ... no look is made for it, and it is the one settle here that no look vouches for and no time is asked about (one a way ...)"
	// (Every look from 0.96 up leaves the page as it stands, and 0.955 is the mildest that does not. There the spaces alone have the sheet back; the look at 0.85 showed a page with every end back, which the settle there does not leave: from here on every factor is asked for lighter ends only. The looks with the
	// list in columns show them at 0.955 as well, whose settle leaves them and a hole, and half way to 1 is 0.975)
	const set = ', list in 2';
	const s = chapters({
		stands: FOUR.stands, list: BESIDE,
		look: ({ factor, columns }) => (factor > 0.96 ? FOUR.stands : columns > 1 || factor <= 0.86 ? FOUR.clean : FOUR.asked),
		settled: { 'at 0.955': FOUR.asked, [`at 0.955${set}`]: FOUR.clean, [`at 0.975${set}`]: FOUR.clean },
	});
	const answer = s.run({ next: [runOf(), runOf(), runOf(0.5), runOf()] });
	assert.deepEqual([answer.factor, answer.list, s.said.filter((what) => what.startsWith('settle')).map((what) => what.slice(10))], [0.975, 2, ['0.955', '0.85', `0.955${set}`, `0.975${set}`]]);
});

test('with a hole left the settle half way to 1 waits for the tighter ones: it is the last of its way, made only where no settle that a look vouches for gave a page that would do, and made then though the time buys no settle in the dark', () => {
	// lastsheet.js, A HOLE AT THE FIRST FACTOR: "On a page that has holes left, asked before the tries against them (`wait`), it is the LAST settle of its way (`behind`), made only where no settle that a look vouches for gave a page that would do, and made then even where the time buys no settle in the dark. The tries
	// settle such a page at the tight factors whatever is found here, so a mild page found first is mostly a settle paid for a page that does not stand."
	/** The factors settled at and the one whose page stands, on FOUR's page with a hole left: the looks at the least factor and at 0.905 are `looks`, the settle at 0.905 saves the sheet and leaves a hole more, and those at 0.85 and half way to 1, at 0.95, leave `least` and `half`. */
	const settles = (least, half, { looks = ['asked', 'asked'], how = {}, runs = [runOf(0.5), runOf(), runOf()] } = {}) => {
		const s = seenAt({ 0.85: looks[0], [RECKONED]: looks[1] }, { settled: { [RECKONED]: 'asked', 0.85: least, 0.95: half } });
		const answer = s.run({ wait: true, next: runs, ...how });
		return [s.said.filter((what) => what.startsWith('settle')).map((what) => Number(what.slice(10))), answer && answer.factor];
	};
	const [last, never] = [[RECKONED, 0.85, 0.95], [RECKONED, 0.85]];
	for (const how of [{}, { measures: DEAR }]) {
		assert.deepEqual(settles('stands', 'asked', { how }), [last, 0.95], 'the tighter one leaves no page');
		for (const least of ['asked', 'none', 'another']) assert.deepEqual(settles(least, 'asked', { how }), [never, 0.85], `it leaves one that would do: ${least}`);
		// (one that is no better, or leaves a hole as well, or does not end firm is none that would do)
		for (const least of ['worse', 'askedAndDear']) assert.deepEqual(settles(least, 'asked', { how }), [last, 0.95], least);
		for (const run of [runOf(0.5), TURNED, UNSETTLED]) assert.deepEqual(settles('asked', 'asked', { how, runs: [runOf(0.5), run, runOf()] }), [last, 0.95]);
		assert.deepEqual(settles('stands', 'stands', { how }), [last, null], 'in vain');
	}
	// The look at the least factor leaves no better page: a settle there is one in the dark, and none is made while a hole is left. The guess is made all the same, past it
	for (const how of [{}, { measures: DEAR }]) assert.deepEqual(settles('asked', 'asked', { how, looks: ['askedAndDear', 'asked'] }), [[RECKONED, 0.95], 0.95]);
	// and past a page in reserve, which stands only where nothing else is better: the guess has a better one, or has not
	const spare = (half) => {
		const s = seenOf({ 0.85: 'backs', [RECKONED]: 'backs' }, { [`at ${RECKONED}`]: SPARED.better, 'at 0.85': SPARED.two, 'at 0.95': half });
		const answer = s.run({ wait: true, next: [runOf(0.5), runOf(), runOf()] });
		return [looksAndSettles(s)[1], answer.factor];
	};
	assert.deepEqual([spare(SPARED.better), spare(SECTIONS)], [[last, 0.95], [last, 0.85]]);
});

test('and it is made in the way with the list as well where the spaces alone have a page only from such a settle: no look had vouched for that one', () => {
	// lastsheet.js, A HOLE AT THE FIRST FACTOR: "made only where no settle that a look vouches for gave a page that would do"; "It is a guess: no look is made for it, and it is the one settle here that no look vouches for". What happens instead: the loop asks whether a page is kept at all (`behind && other`), not whether a look had vouched
	// for the settle that gave it (`would`). The spaces alone have a page from their guess, with the sheet that was asked about on it; the way with the list is asked for that sheet, its first settle leaves a hole more and its second nothing, and the settle half way to 1 is passed over: a page with the sheet back is never made
	const set = ', list in 2';
	const s = chapters({
		stands: FOUR.stands, list: BESIDE, look: ({ factor }) => (factor < 0.96 ? FOUR.asked : FOUR.stands),
		settled: { 'at 0.905': FOUR.asked, 'at 0.95': FOUR.another, [`at 0.945${set}`]: FOUR.asked, [`at 0.97${set}`]: FOUR.clean },
	});
	const answer = s.run({ wait: true, measures: DEAR, next: [runOf(0.5), runOf(), runOf(), runOf(0.5), runOf(), runOf()] });
	const settles = s.said.filter((what) => what.startsWith('settle')).map((what) => what.slice(10));
	assert.deepEqual(settles.slice(0, 3), ['0.905', '0.85', '0.95'], 'the ground: the spaces alone, the guess last');
	assert.deepEqual([settles.slice(3), answer.factor, answer.list], [[`0.945${set}`, `0.85${set}`, `0.97${set}`], 0.97, 2]);
});

test('and with none left, or asked after the tries against holes, it is the next settle, before the tighter one, whatever that would leave', () => {
	// lastsheet.js, A HOLE AT THE FIRST FACTOR: "On a page without a hole it is the next settle, before the tighter one."; "(Asked after those tries, `late`, nothing comes that could take the page's place, and the settle is the next one again.)"
	const next = (how) => {
		const s = seenAt({ 0.85: 'asked', [RECKONED]: 'asked' }, { settled: { [RECKONED]: 'asked', 0.95: 'asked', 0.85: 'clean' } });
		return [s.run({ ...how, next: [runOf(0.5), runOf(), runOf()] }).factor, looksAndSettles(s)[1]];
	};
	assert.deepEqual([next({}), next({ measures: DEAR })], [[0.95, [RECKONED, 0.95]], [0.95, [RECKONED, 0.95]]]);
	// (late the way with the list is asked alone: 0.945 is reckoned, and half way to 1 is 0.97)
	const set = ', list in 2';
	const after = (how, half = FOUR.asked) => {
		const s = chapters({ stands: FOUR.stands, list: BESIDE, look: ({ columns }) => (columns > 1 ? FOUR.asked : null), settled: { [`at 0.945${set}`]: FOUR.asked, [`at 0.97${set}`]: half, [`at 0.85${set}`]: FOUR.clean } });
		const answer = s.run({ ...how, measures: DEAR, next: [runOf(0.5), runOf(), runOf()] });
		return [answer.factor, answer.list, s.said.filter((what) => what.startsWith('settle')).map((what) => Number.parseFloat(what.slice(10)))];
	};
	assert.deepEqual([after({ late: true }), after({ late: true }, FOUR.stands)], [[0.97, 2, [0.945, 0.97]], [0.85, 2, [0.945, 0.97, 0.85]]]);
	assert.deepEqual(after({}), [0.97, 2, [0.945, 0.97]], 'and so where the way with the list is asked with the other');
});

// ---------------------------------------------------------------- what was settled, told to the tries against holes

/** What run() writes down of the pages it settled afresh, for whoever asks after it; a price to the last figure that can be worked out by hand. */
function writtenDown(s, how = {}) {
	const known = [];
	s.run({ measures: DEAR, ...how, known });
	return known.map((row) => (typeof row.price === 'number' ? { ...row, price: Number(row.price.toFixed(4)) } : row));
}

test('every page that is settled afresh is written down for the tries against holes, a row each in the order they were made: the factor, the list\'s columns, the sheets, the holes and what they leave empty, what was turned, the price and the bare ends', () => {
	// lastsheet.js, NOTHING SETTLED TWICE: "The asking about the last sheet tells what every page it settled afresh came to (`known`: the factor, the list's columns, the sheets, the holes and what they leave empty, what was turned, the price, the bare ends)"
	const plain = { list: 1, sheets: 10, holes: 0, empty: 0, turned: 0, price: 13.6558, bare: 0 };
	const dark = (first, second, how) => writtenDown(chapters({ stands: FOUR.stands, settled: { 'at 0.92': FOUR[first], 'at 0.85': FOUR[second] } }), { measures: undefined, ...how });
	// (10 + 4.3758 and 10 + 3.6558, as FOUR has them; the end of 20 px is one that is bare)
	assert.deepEqual(dark('none', 'asked'), [{ ...plain, factor: 0.92, price: 14.3758 }, { ...plain, factor: 0.85 }]);
	assert.deepEqual(dark('askedAndDear', 'worse'), [{ ...plain, factor: 0.92, price: 15.6558, bare: 1 }, { ...plain, factor: 0.85, price: 15.195 }]);
	// (one that saves no sheet is held to no price and its ends are not read)
	assert.deepEqual(dark('stands', 'noneOfTwo'), [{ ...plain, factor: 0.92, sheets: 11, price: null }, { ...plain, factor: 0.85, sheets: 9, price: 13.3758 }]);
	// the holes and the hundredths of a sheet that they leave empty; and how many pieces were turned
	assert.deepEqual(dark('asked', 'asked', { next: [runOf(0.5, 0.254), { ...TURNED, turned: ['#a', '#b'] }] }), [{ ...plain, factor: 0.92, holes: 2, empty: 75 }, { ...plain, factor: 0.85, turned: 2 }]);
	assert.deepEqual([[0.5, 0.254], [0.5, 0.257], [0.004], [0.006]].map((holes) => dark('stands', 'stands', { next: [runOf(...holes), runOf()] })[0].empty), [75, 76, 0, 1], 'to the nearest hundredth of their sum');
	// the page that is the answer is written down as well, and the ones a look vouched for, the guess among them
	assert.deepEqual(writtenDown(seenAt({ 0.85: 'asked', [RECKONED]: 'asked' }, { settled: { [RECKONED]: 'none', 0.95: 'asked' } }), { next: [runOf(0.5), runOf()] }), [{ ...plain, factor: RECKONED, holes: 1, empty: 50, price: 14.3758 }, { ...plain, factor: 0.95 }]);
	// a look is no settle; and a caller that asks for nothing is told nothing
	assert.deepEqual(writtenDown(chapters({ stands: FOUR.stands })), []);
	assert.doesNotThrow(() => chapters({ stands: FOUR.stands }).run({ known: null }));
});

test('a page that did not end firm is written down as that and no more, and one that a measure failed for is not written down', () => {
	// lastsheet.js > lastSheet: `known`, "(... firm: false)": nothing is known of its sheets
	const page = (own) => chapters({ stands: FOUR.stands, ...own });
	assert.deepEqual(writtenDown(page(), { measures: undefined, next: [UNSETTLED, runOf()] }), [{ factor: 0.92, list: 1, firm: false }, { factor: 0.85, list: 1, sheets: 11, holes: 0, empty: 0, turned: 0, price: null, bare: 0 }]);
	assert.deepEqual(writtenDown(page(), { measures: undefined, next: UNMEASURED }), [], 'steps that numbered nothing');
	assert.deepEqual(writtenDown(page({ failsFrom: 3 }), { measures: undefined }), [], 'the look at the page that was settled');
	assert.deepEqual(writtenDown(page({ failsFrom: 4 }), { measures: undefined }).map(({ factor }) => factor), [0.92], 'and at the second');
});

test('and with how many columns its list stood in: those it is asked with, those that an asking before had set it in, and one where it stands as it was made', () => {
	// lastsheet.js, NOTHING SETTLED TWICE: "the list's columns"
	const both = chapters({ stands: FOUR.stands, list: BESIDE, look: () => FOUR.asked });
	assert.deepEqual(writtenDown(both).map(({ factor, list }) => [factor, list]), [[RECKONED, 1], [0.85, 1], [0.945, 2], [0.85, 2]]);
	assert.deepEqual(writtenDown(chapters({ stands: FOUR.stands, list: BESIDE, look: () => FOUR.asked }), { next: UNSETTLED }).at(-1), { factor: 0.85, list: 2, firm: false });
	for (const may of [2, 3]) {
		const s = standing({ ends: moving({ over: 200, gives: 140, list: 100 }), list: { may, high: may === 2 ? 200 : 150 } });
		assert.deepEqual(writtenDown(s, { more: runOf(), next: runOf(0.5), tightens: true }).map(({ factor, list }) => [factor, list]), [[0.895, may], [0.945, may], [0.85, may]]);
	}
});

// ---------------------------------------------------------------- the whole asking, worked out by hand on pages drawn by lot

/** Numbers between 0 and 1 that follow from a seed alone. */
function lotOf(seed) {
	let at = (seed * 2654435761) >>> 0;
	return () => {
		at = (at + 0x6d2b79f5) | 0;
		let t = Math.imul(at ^ (at >>> 15), 1 | at);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * A page of one to four parts by its seed, what every look at it and every settle of it leave (each factor and number of columns something of its own, so that a milder factor may leave the better page), how many settles in the dark the time buys, whether it waits or is asked late,
 * and what the settles come to beside their sheets: a hole more, a piece turned, not firm. `sections`: a page of three to five parts that nearly all end on little, as one whose sections each begin a new sheet does; most looks and settles bring two of
 * those ends back or more, now and then one of them comes to a line or two (IN RESERVE), and half of them leave the same page.
 */
function drawnParts(seed, sections = false) {
	const next = lotOf(seed);
	const pick = (list, by = next) => list[Math.floor(by() * list.length)];
	const count = (sections ? 3 : 1) + Math.floor(next() * (sections ? 3 : 4));
	const whole = ([sheets, held]) => [sheets, sheets === 1 ? Math.max(300, held) : held]; // (a part of one sheet came over no edge)
	const held = sections ? [81, 100, 120, 150, 150, 180, 200, 240, 250, 251, 400] : [20, 50, 60, 80, 81, 100, 150, 200, 240, 250, 251, 290, 300, 400, 700, 950];
	const stands = Array.from({ length: count }, () => whole([(sections ? 2 : 1) + Math.floor(next() * (sections ? 2 : 4)), pick(held)]));
	if (next() < 0.5) stands[count - 1] = [2 + Math.floor(next() * 3), pick(sections ? [100, 150, 200] : [20, 60, 100, 150, 200])];
	const come = sections ? [300, 500, 900, 990, 990, 40, 50, 120] : [300, 500, 900, 990, 40, 120, 220, 260];
	const memo = new Map();
	const left = (kind) => (factor, columns) => {
		// (a page of sections comes to one and the same page at half its factors, laid out as it stands or settled afresh)
		const alike = sections && lotOf(seed * 7919 + Math.round(factor * 200) * (kind === 'look' ? 31 : 37) + columns)() < 0.5;
		const key = alike ? 'alike' : `${kind}${Math.round(factor * 200)}/${columns}`;
		if (!memo.has(key)) {
			const by = lotOf(seed * 131 + [...key].reduce((sum, one) => (sum * 33 + one.charCodeAt(0)) % 1000003, 7));
			memo.set(key, by() < 0.15 ? stands : stands.map(([sheets, held]) => {
				const what = by();
				if (what < (sections ? 0.3 : 0.45)) return [sheets, held];
				if (what < (sections ? 0.35 : 0.6)) return whole([sheets, Math.max(20, held - Math.floor(by() * 200))]);
				const fewer = what < 0.95 ? [sheets - 1, pick(come, by)] : [sheets - 2, pick([300, 900, 120], by)];
				return fewer[0] < 1 ? [sheets, held] : whole(fewer);
			}));
		}
		return memo.get(key);
	};
	return {
		stands, look: left('look'), settled: left('settle'), list: next() < 0.5, measures: pick([undefined, undefined, ONE, DEAR]), mode: pick(['', sections ? 'wait' : '', 'wait', 'late']), heavy: pick([null, null, 39000]),
		kinds: Array.from({ length: 8 }, (none, nth) => pick(sections ? (nth ? ['ok', 'ok', 'ok', 'ok', 'ok', 'hole', 'turned', 'not firm'] : ['ok', 'hole']) : ['ok', 'ok', 'ok', 'ok', 'hole', 'hole', 'turned', 'not firm'])),
	};
}

/** What the module does otherwise than its header says, as the `todo` tests of it have it. Where one of them is put right it is false here. (`twoOfReserve` is the header's own rule since it says so: the mildest of the reserve's factors and the least.) */
const NOT_KEPT = Object.freeze({ waitsPastReserve: false, twoOfReserve: true, noGuessPastAGuess: false });

/** What comes of an asking about a page of drawnParts(), from the header of lastsheet.js and with nothing of the module but what the time buys: { said, answer, step, rows, did }; `answer` is null where nothing saved the sheet, and `step` undefined where nothing was asked. `did`: how often each of the things that the asking has new played a part. */
function byTheHeader({ stands, look, settled, list, measures = 0, mode, kinds }, elements) {
	const said = ['last at 1'];
	const all = sheetsOf(stands);
	/** The ends that count, by the part each ends: the page's own only where no break opens its last sheet; a part's where it came over an edge. */
	const ends = (page) => page.flatMap(([sheets, held], at) => (at === page.length - 1 ? sheetsOf(page) >= 2 && !(page.length > 1 && sheets === 1) : sheetsOf(page) >= 3 && sheets >= 2) ? [[at, held]] : []);
	const few = (page, px = 250) => ends(page).filter(([, held]) => held <= px).map(([at]) => at);
	const weighs = (page) => 2 * ends(page).reduce((sum, [, px]) => sum + (px >= 300 ? 0 : px <= 50 ? 1 : ((300 - px) / 250) ** 2), 0);
	const pays = (page, than) => sheetsOf(page) + weighs(page) + Math.max(sheetsOf(than) - sheetsOf(page) - 1, 0) <= sheetsOf(than) + weighs(than) - 0.25 + 1e-12;
	const newBare = (page, than) => few(page, 50).length > few(than, 80).length;
	const cheaperBy = (page, than) => !newBare(page, than) && pays(page, than);
	const isBetter = (page) => sheetsOf(page) < all && cheaperBy(page, stands);
	const own = stands.length - 1;
	const little = few(stands);
	/** "refused for its new bare end ALONE, that would else be the better one by the price, and that has at least RESERVE_ENDS ends fewer that hold LAST_FILL or less than the page that stands" */
	const inReserve = (page, fewer = 2) => sheetsOf(page) < all && newBare(page, stands) && pays(page, stands) && few(page).length <= little.length - fewer;
	if (!little.length) return { said, answer: null, rows: [], did: {} };
	const target = little.includes(own) ? own : little.reduce((least, at) => (stands[at][1] < stands[least][1] ? at : least));
	const [held, given] = [stands[target][1], target === own ? TIGHT : 0];
	const need = held + 10;
	const every = [null, ...(list && target === own ? ['list'] : [])].filter((way) => need - given - (way ? 100 : 0) <= 130 * (target === own ? all - 1 : stands[target][0] - 1));
	const isBack = (page) => (target === own || page[target][0] > 1 ? page[target][1] > 250 : true);
	const has = (page) => isBetter(page) && isBack(page);
	const cost = settleCost(measures, elements, all);
	const [buys, looks] = [afreshFor(cost), looksFor(settleCost(1, elements, all))];
	let dark = mode === 'wait' ? 0 : buys;
	const beyond = { why: 'more than the sheets before could give', need: Math.round(need) };
	const note = { alone: mode === 'late' && every.includes(null) ? { why: 'asked before the tries against holes' } : every.includes(null) ? null : beyond, both: null };
	const ways = mode === 'late' ? every.filter((way) => way) : every;
	const rows = [];
	const did = {
		milder: 0, between: 0, lighter: 0, 'not lighter': 0, 'for lighter ends only': 0, guess: 0, 'in the dark': 0, 'a new bare end': 0, 'the later page': 0, 'the guess last': 0, 'no guess past a page': 0,
		'settled for the reserve': 0, 'in reserve': 0, 'a second one': 0, 'one end fewer': 0, 'better than the reserve': 0, 'the reserve': 0,
	};
	let [kept, reserve, would, settles, waits, seek] = [null, null, false, 0, false, false];
	const late = mode === 'late' ? { late: true } : {};
	const answered = (page) => ({ said, rows, did, answer: page, step: { saved: true, ...(page.afresh ? { afresh: true } : {}), ...(page.stays ? { gone: little.some((at) => !few(page.now).includes(at)) ? 'another' : 'none' } : {}), factor: page.factor, ...(page.list ? { list: 2 } : {}), to: sheetsOf(page.now), ...late } });
	for (const way of ways) {
		if (mode === 'wait' && way && !kept && (!reserve || NOT_KEPT.waitsPastReserve)) { waits = true; continue; }
		const [columns, tag] = way ? [2, ', list in 2'] : [1, ''];
		const seen = new Map(); // what each look showed, by its factor in half percents
		const lookAt = (half) => { said.push(`last at ${half / 200}${tag}`); seen.set(half, look(half / 200, columns)); return seen.get(half); };
		const factorsOf = (test) => [...seen].filter(([half, page]) => test(page, half)).map(([half]) => half);
		const say = (what) => { note[way ? 'both' : 'alone'] = what; };
		// (`page` of a settle to come is what its look showed, where that look says anything for it: a better page, or one for the reserve)
		const lighter = (entry, than) => Boolean(entry.page && than) && weighs(entry.page) <= weighs(than.now) - 0.25 + 1e-12;
		const least = lookAt(170);
		const back = has(least);
		const inTheDark = [184, 170].slice(2 - dark).map((half) => ({ half, vouched: false }));
		let [plan, looked] = [inTheDark, null];
		if (sheetsOf(least) >= all) looked = { why: 'the least factor saves no sheet', factor: 0.85, still: least[target][1] };
		else if (would && !back && dark < 1 && !lighter({ page: isBetter(least) && least }, kept)) { say({ why: 'a page that would do is kept, and the time buys no more', factor: 0.85 }); continue; }
		else {
			const gives = given + (way ? 100 : 0);
			const endAt = (page) => 1000 * (sheetsOf(page.slice(0, target + 1)) - 1) + page[target][1];
			/** As much nearer to 1 than the least factor as less is wanted than that gave, in half percents rounded down; the least one where that is no more than a step from it, or where it gave nothing. */
			const reckoned = (wanted) => {
				const [gain, wants] = [endAt(stands) - endAt(least) - gives, Math.max(1, wanted - gives)];
				const at = gain > 0 ? 200 * (1 - (0.15 * wants) / gain) : 0;
				return at > 174 ? Math.min(198, Math.floor(at)) : 170;
			};
			let half = reckoned(need) > 170 ? reckoned(need) : reckoned(need - 10);
			if (half <= 170 && looks > 1) half = 184;
			let n = 0;
			while (n < looks && half > 170) {
				n += 1;
				const page = lookAt(half);
				const good = factorsOf(isBetter);
				const [from, over] = good.length
					? [Math.max(...good), Math.min(...factorsOf((one, at) => at > Math.max(...good)))] // "with one known at a tighter factor the mildest better page lies between the two, and the looks stay there"
					: [Math.max(170, ...factorsOf((one) => sheetsOf(one) < all)), Math.min(...factorsOf((one) => sheetsOf(one) >= all))]; // "at a milder factor, between it and the tightest one known to save no sheet"
				if (over === Infinity && isBetter(page)) break;
				half = Math.floor((from + Math.min(over, 199)) / 2);
				if (half < from + 4) break;
				if (!good.length && from > 170) did.milder += 1;
			}
			const mildest = Math.max(...factorsOf(isBetter));
			while (n < looks && factorsOf(has).length && Math.max(...factorsOf(has)) < mildest) {
				const holds = Math.max(...factorsOf(has));
				const middle = Math.floor((holds + Math.min(...factorsOf((one, at) => at > holds && at <= mildest))) / 2);
				if (middle < holds + 4) break;
				n += 1;
				did.between += 1;
				lookAt(middle);
			}
			if (mildest === -Infinity) {
				// "The looks say which factors could give such a page, and where no look keeps a page those factors are settled at", with those that are settled at in the dark, "the mildest first"
				const could = factorsOf((page) => inReserve(page)).sort((a, b) => b - a).filter((at, nth) => nth === 0 || at === 170 || !NOT_KEPT.twoOfReserve);
				if (!could.length) looked = { why: 'the least factor leaves no better page', factor: 0.85 };
				else plan = [...inTheDark.filter((one) => !could.includes(one.half)), ...could.map((at) => ({ half: at, page: seen.get(at), vouched: true }))].sort((a, b) => b.half - a.half);
				if (could.length) did['settled for the reserve'] += 1;
			} else {
				const holds = Math.max(...factorsOf(has)); // "at the mildest factor whose look had the sheet back as well, or at the least one where no look had or that is the same factor"
				const second = holds > 170 && holds < mildest ? holds : 170;
				plan = [...new Set([mildest, second, ...factorsOf((one, at) => isBetter(one) && at < mildest)])].sort((a, b) => b - a)
					.map((at) => ({ half: at, page: isBetter(seen.get(at)) && seen.get(at), vouched: at > 170 || isBetter(least), spare: at !== mildest && at !== second }));
			}
		}
		if (looked && !plan.length) { say({ ...looked, ...(buys === 0 ? { untried: [0.92, 0.85], cost: Math.round(cost) } : {}) }); continue; }
		const inDark = (entry, past, than) => !entry.vouched || (past && !back && !(entry.page && isBack(entry.page)) && !lighter(entry, than));
		const here = [];
		let [came, done] = [null, false];
		for (let nth = 0; nth < plan.length && !done; nth += 1) {
			const entry = plan[nth];
			// "made only where no settle that a look vouches for gave a page that would do"
			if (entry.behind && (would || (kept && NOT_KEPT.noGuessPastAGuess))) { did['no guess past a page'] += 1; continue; }
			if (!entry.guess && (entry.spare || seek)) {
				did[lighter(entry, kept) ? 'lighter' : 'not lighter'] += 1;
				if (seek) did['for lighter ends only'] += 1;
				if (!lighter(entry, kept)) continue;
			}
			if (inDark(entry, would, kept)) {
				// ("and made then even where the time buys no settle in the dark")
				if (dark < 1 && plan.slice(nth + 1).some((one) => one.behind)) { nth = plan.length - 2; continue; }
				if (dark < 1) break;
				dark -= 1;
				did['in the dark'] += 1;
			}
			const factor = entry.half / 200;
			said.push(`settle at ${factor}${tag}`);
			here.push(factor);
			const kind = kinds[settles];
			settles += 1;
			came = 'settled afresh it does not end firm';
			if (kind === 'not firm') { rows.push({ factor, list: columns, firm: false }); continue; }
			said.push(`last at ${factor}${tag}`);
			const now = settled(factor, columns);
			const fewer = sheetsOf(now) < all;
			rows.push({ factor, list: columns, sheets: sheetsOf(now), holes: kind === 'hole' ? 1 : 0, empty: kind === 'hole' ? 30 : 0, turned: kind === 'turned' ? 1 : 0, price: fewer ? sheetsOf(now) + weighs(now) : null, bare: fewer ? few(now, 50).length : 0 });
			came = !fewer ? 'settled afresh it saves no sheet' : kind === 'turned' ? 'it saves a sheet and turns a piece the page had not turned' : kind === 'hole' ? 'it saves a sheet and leaves a hole' : isBetter(now) ? 'settled afresh it ends on a few lines all the same' : 'it saves a sheet and leaves another that holds little';
			if (kind === 'hole' && isBetter(now) && entry.vouched && here.length === 1 && factor > 0.85 && factor < 0.97) {
				did.guess += 1;
				// "On a page without a hole it is the next settle, before the tighter one"; "On a page that has holes left, asked before the tries against them (`wait`), it is the LAST settle of its way"
				const half = { half: Math.floor((entry.half + 200) / 2), vouched: true, guess: true };
				if (mode === 'wait') plan.push({ ...half, behind: true });
				else plan.splice(nth + 1, 0, half);
			}
			if (entry.behind) did['the guess last'] += 1;
			if (fewer && newBare(now, stands)) did['a new bare end'] += 1;
			const page = { factor, list: way ? 2 : undefined, now, stays: few(now).includes(target), afresh: !entry.vouched || Boolean(entry.guess) };
			// "is kept in reserve (the first such page that is settled), and it is the answer where nothing else is better"
			if (kind === 'ok' && inReserve(now, 1) && !inReserve(now)) did['one end fewer'] += 1;
			if (kind === 'ok' && inReserve(now)) {
				did[reserve ? 'a second one' : 'in reserve'] += 1;
				reserve = reserve || page;
			}
			if (kind !== 'ok' || !isBetter(now)) continue;
			const beats = !kept || (kept.stays ? (page.stays ? cheaperBy(now, kept.now) : weighs(now) < weighs(kept.now) + 0.25 - 1e-12) : weighs(now) <= weighs(kept.now) - 0.25 + 1e-12);
			if (kept && beats) did['the later page'] += 1;
			const than = beats ? page : kept;
			const vouches = entry.vouched && !entry.guess; // "a guess: no look is made for it, and it is the one settle here that no look vouches for"
			const onlyLighter = seek || !page.stays;
			let further = false;
			for (const later of plan.slice(nth + 1)) {
				if (further || ((later.spare || onlyLighter) && !lighter(later, than))) continue;
				if (inDark(later, would || vouches, than) && dark < 1) break;
				further = true;
			}
			const open = further || (page.stays && !seek && way !== ways.at(-1));
			if (beats) kept = page;
			if (reserve) did['better than the reserve'] += 1;
			if (!open && plan.slice(nth + 1).some((one) => one.behind)) did['no guess past a page'] += 1;
			if (!open) return answered(kept);
			would = would || vouches;
			seek = seek || !page.stays;
		}
		say(looked ? { ...looked, afresh: { at: here, why: came } } : { why: came, factor: here.at(-1) });
	}
	if (!kept && reserve) did['the reserve'] += 1;
	if (kept || reserve) return answered(kept || reserve);
	if (waits) said.push('something waits');
	return { said, rows, did, answer: null, step: { saved: false, ...note.alone, ...(note.both ? { both: note.both } : {}), ...late, ...(waits ? { waits: true } : {}) } };
}

test('the whole asking, on pages drawn by lot: every look and every settle in their order, the page that stands, what the step says and the rows that are written down are those that the header gives, worked out apart from the module', () => {
	// lastsheet.js, WHICH PAGE IS BETTER, WHAT A LOOK VOUCHES FOR, MILDER, NOT TIGHTER, WHAT A SETTLED PAGE IS HELD AGAINST, A HOLE AT THE FIRST FACTOR, NO NEW BARE END and NOTHING SETTLED TWICE at once: byTheHeader() has them, and is held against the module on pages nobody chose
	const [played, endings] = [{}, new Set()];
	const rounded = (rows) => rows.map((row) => (typeof row.price === 'number' ? { ...row, price: Number(row.price.toFixed(6)) } : row));
	// (900 pages of any kind, and 600 whose sections each end on little)
	for (let seed = 1; seed <= 1500; seed += 1) {
		const page = drawnParts(seed, seed > 900);
		const settledBy = (none, key) => { const [, factor, two] = /^at ([\d.]+)(, list in 2)?$/.exec(key); return page.settled(Number(factor), two ? 2 : 1); };
		const s = chapters({ stands: page.stands, look: ({ factor, columns }) => page.look(factor, columns), settled: new Proxy({}, { get: settledBy }), ...(page.list ? { list: BESIDE } : {}) });
		if (page.heavy) weighing(s, page.heavy);
		const before = asItStands(s);
		const says = byTheHeader(page, page.heavy || s.elements());
		const known = [];
		const answer = s.run({
			known, next: page.kinds.map((kind) => ({ ok: runOf(), hole: runOf(0.3), turned: TURNED, 'not firm': UNSETTLED })[kind]),
			...(page.measures === undefined ? {} : { measures: page.measures }), ...(page.mode === 'wait' ? { wait: true } : page.mode === 'late' ? { late: true } : {}),
		});
		const about = `page ${seed}`;
		assert.deepEqual(s.said, says.said, about);
		assert.deepEqual(rounded(known), rounded(says.rows), about);
		if (says.answer) assert.deepEqual([answer.factor, answer.list, answer.to, s.madeBy()], [says.answer.factor, says.answer.list, sheetsOf(says.answer.now), `at ${answer.factor}${answer.list ? ', list in 2' : ''}`], about);
		else {
			assert.equal(answer, null, about);
			assertUntouched(s, before, about);
		}
		if (!says.step) continue;
		const { sheets, part, held, room, above, again, tokens, type, ...step } = s.steps().at(-1);
		assert.deepEqual(step, says.step, about);
		for (const [what, times] of Object.entries(says.did)) played[what] = (played[what] || 0) + (times ? 1 : 0);
		endings.add(answer ? `saved${step.gone ? `, ${step.gone} back` : ''}${step.afresh ? ', no look vouched for it' : ''}${answer.list ? ', with the list' : ''}` : step.why);
	}
	// (the ground: each of those sentences had a say on some of them, and every ending was seen)
	assert.ok(Object.values(played).every((times) => times >= 5), JSON.stringify(played));
	assert.equal(endings.size, 12 + 9, `saved in each of the twelve ways, and nine reasons: ${[...endings].join(' | ')}`);
});

// ---------------------------------------------------------------- every way out

/** A list of 400 px, in two columns 230 px lower at the most: tried on every page of waysOut() and waysOfPicture(), whatever is wanted there. */
const LONG = Object.freeze({ may: 2, high: 400 });

/**
 * Every way out of lastSheet(): [how it ends, the page, what run() is given]. `more`: what every page of them has
 * besides. A page of the last kinds is saved as it stands and not once it is settled afresh, or by the second settle.
 * Where nothing is said of the time (`measures`) it buys both settles that no look vouches for: a page whose list is
 * asked about with the spaces is too dear for them (DEAR), so that what is said of the settles is said of the list's way.
 * (The looks of the pages that lose a sheet and hold less, or are better at one factor and not at another, are FOUR's.)
 */
function waysOut(more) {
	const page = (ends, own = {}) => stage({ ...more, ...own, ends });
	/** Saved from 0.9 down as it stands (0.93, 0.89 and 0.91 are tried), and from the settle on as `after` says. */
	const settledAs = (after, own = {}) => {
		const s = page((now) => (s.held.atSettle.length ? after(now) : savedFrom(0.9)(now)), own);
		return s;
	};
	/** The same with a list too low to be tried by itself, and the sheet saved with it in columns only (0.97, 0.91 and 0.88 are tried, or factors near them). */
	const besideAs = (after, own = {}) => {
		const s = page((now) => (s.held.atSettle.length ? after(now) : together(0.9)(now)), { list: BESIDE, ...own });
		return s;
	};
	/** A page of two sheets that the spaces could not save by themselves, however little is wanted beside what the list gives. */
	const gated = ({ factor, columns }) => (columns > 1 && factor < 1 ? { ...SAVED, sheets: 1 } : { ...THIN, sheets: 2 });
	const stands = () => THIN;
	const cannot = (s) => ({ ledger: Object.create(s.ledger, { redo: { value: (notes) => s.ledger.redo(notes.slice(0, 5)) && false } }) });
	const twice = settledAs(stands);
	/** Saved by no look, and once it is settled afresh as `after` says. */
	const unseen = (after, own = {}) => {
		const s = page((now) => (s.madeBy() === null ? THIN : after(now)), own);
		return s;
	};
	/** A page of chapters() that no look saves: settled afresh as these say, at 0.92 and at 0.85. */
	const parts = (first, second = 'stands', own = {}) => chapters({ ...more, ...own, stands: FOUR.stands, settled: { 'at 0.92': FOUR[first], 'at 0.85': FOUR[second] } });
	/** One whose looks and settles say by their factor which page of SEEN they leave. */
	const vouched = (look, after, own = {}) => chapters({
		...more, ...own, stands: FOUR.stands, look: ({ factor }) => SEEN[look(factor)],
		settled: new Proxy({}, { get: (none, at) => SEEN[after(Number.parseFloat(at.slice(3)))] }),
	});
	/** SECTIONS, whose twelve sheets a look says nothing of but where `look` names a page of SPARES, settled afresh as SPARED has it. */
	const spared = (first, second = 'stands', { look = 'stands', ...own } = {}) => chapters({ ...more, ...own, stands: SECTIONS, look: () => SPARES[look], settled: { 'at 0.92': SPARED[first], 'at 0.85': SPARED[second] } });
	const [poor, milder, between] = [() => 'worse', (factor) => (factor < 0.9 ? 'worse' : 'none'), (factor) => (factor <= 0.9 ? 'nine' : 'none')];
	const dear = { measures: DEAR };
	return [
		['saved by the list', page(listSaves, { list: LONG }), { more: runOf() }],
		['a list in vain, saved by a picture', page(pictureFrom(400), { list: LONG, picture: 500 }), { more: runOf() }],
		['a list that leaves a hole, saved by a picture', page((now) => (now.columns > 1 ? SAVED : pictureFrom(400)(now)), { list: LONG, picture: 500 }), { more: [runOf(0.5), runOf()] }],
		['a list whose numbers do not come to rest, and a picture in vain', page(({ columns }) => (columns > 1 ? SAVED : THIN), { list: LONG, picture: 700 }), { more: [UNSETTLED, runOf()] }],
		['a list and a picture in vain, saved by a factor', page(savedFrom(0.93), { list: LONG, picture: 700 }), { more: runOf() }],
		['a list and a picture in vain, and the least factor', page(stands, { list: LONG, picture: 700 }), { more: runOf() }],
		['a list in vain, and more than could go', page(() => ({ sheets: 2, held: 240, room: 0 }), { list: { ...LONG, high: 600 } }), { more: runOf() }],
		['a measure fails while the holes are asked of the list', page(pictureFrom(400), { list: LONG, picture: 500 }), { more: UNMEASURED }],
		['the look at the list in columns fails', page(listSaves, { list: LONG, picture: 500, failsFrom: 2 }), { more: runOf() }],
		['more than could go', page(() => ({ sheets: 2, held: 240, room: 0 })), {}],
		['no tokens', page(stands, { tokens: new Map() }), {}],
		['saved by a picture', page(pictureFrom(400), { picture: 500 }), { more: runOf() }],
		['a picture in vain, saved by a factor', page(savedFrom(0.93), { picture: 700 }), { more: runOf() }],
		['a picture in vain, and the least factor', page(stands, { picture: 700 }), { more: runOf() }],
		['a picture that leaves a hole, and the least factor in vain', page(({ tall }) => (tall < 700 ? SAVED : THIN), { picture: 700 }), { more: runOf(0.5) }],
		['saved by the reckoned factor', page(savedFrom(0.93)), {}],
		['saved by a middle', page(savedFrom(0.9)), {}],
		['saved by the least factor after three tries', page(savedFrom(0.86)), {}],
		['the least factor in vain, and the page too dear to be settled afresh all the same', page(stands), dear],
		['the least factor in vain, and the page waits', page(stands), { wait: true }],
		['settled afresh all the same, in vain', page(stands), {}],
		...[3, 4].map((failsFrom) => [`settled afresh all the same, the ${failsFrom}. layout fails`, page(stands, { failsFrom }), {}]),
		['settled afresh all the same, and saved by the milder factor', unseen(savedFrom(0.92)), {}],
		['settled afresh all the same, and saved by the least one', unseen(savedFrom(0.85)), {}],
		['settled afresh all the same, with a hole, twice', unseen(savedFrom(0.92)), { next: runOf(0.5) }],
		['settled afresh all the same, not firm', page(stands), { next: UNSETTLED }],
		['settled afresh all the same, a measure of its steps fails', page(stands), { next: UNMEASURED }],
		['settled afresh all the same, and the first settle cannot be made again', ...((s) => [s, cannot(s)])(page(stands))],
		['a sheet shorter without another that held little', parts('another'), {}],
		['a sheet shorter with the ends it had', parts('stands', 'none'), {}],
		['a sheet shorter with the ends it had, and shorter still from the least factor', parts('another', 'noneOfTwo'), {}],
		['a sheet shorter with a new one that holds little', parts('worse', 'worse'), {}],
		// (a way is left to ask past the page that the second settle leaves, or it would be answered as it stands)
		['a page kept that cannot be made again', ...((s) => [s, { ledger: lostRedo(s, 2) }])(parts('stands', 'another', { list: BESIDE }))],
		['a page kept that cannot be made again, nor can the first settle', ...((s) => [s, { ledger: lostRedo(s, 2, 3) }])(parts('another'))],
		// a page in reserve: it is the answer, or a better one is; and it is made again from its notes, or is not
		['a page in reserve is the answer', spared('two'), {}],
		['a page in reserve is the answer, made by the last settle', spared('stands', 'cheaper'), {}],
		['a page in reserve, and a better one after it', spared('two', 'better'), {}],
		['a page in reserve, and a better one after it that is kept', spared('two', 'keep'), {}],
		['a page in reserve that cannot be made again', ...((s) => [s, { ledger: lostRedo(s, 2) }])(spared('two'))],
		['a page in reserve that cannot be made again, nor can the first settle', ...((s) => [s, { ledger: lostRedo(s, 2, 3) }])(spared('two'))],
		['a page for the reserve that was not noted', ...((s) => [s, { ledger: unnoted(s, 2) }])(spared('two'))],
		['the looks show a page for the reserve, and the settle leaves it', spared('stands', 'two', { look: 'spares' }), dear],
		['the looks show a page for the reserve, and the settles leave none', spared('stands', 'stands', { look: 'spares' }), dear],
		['the least factor leaves no better page, and the page is too dear', vouched(poor, () => 'stands'), dear],
		['the least factor leaves no better page, and a hole is left', vouched(poor, () => 'stands'), { wait: true }],
		['the least factor leaves no better page, settled afresh all the same in vain', vouched(poor, () => 'stands'), {}],
		['the least factor leaves no better page, and one of those settles does', vouched(poor, (factor) => (factor > 0.9 ? 'stands' : 'asked')), {}],
		['a milder factor leaves a better page than the least one, and is the answer', vouched(milder, () => 'asked'), dear],
		['a milder factor leaves a better page, not once it is settled, and the time buys no more', vouched(milder, () => 'stands'), dear],
		['a milder factor leaves a better page, and two settles leave none that is', vouched(milder, () => 'worse'), {}],
		['saved at a second factor between the two', vouched(between, (factor) => (factor > 0.9 ? 'stands' : 'asked')), dear],
		['a second factor between the two, in vain', vouched(between, () => 'stands'), dear],
		['a second factor between the two, in vain, and the page of the first kept', vouched(between, (factor) => (factor > 0.9 ? 'none' : 'stands')), dear],
		...[2, 3, 4, 5, 6, 7].map((failsFrom) => [`between the two, the ${failsFrom}. layout fails`, vouched(between, () => 'stands', { failsFrom }), dear]),
		['a page kept that cannot be made again, and the way with the list not settled past it', ...((s) => [s, { ...dear, ledger: lostRedo(s, 2) }])(vouched(() => 'none', () => 'none', { list: BESIDE }))],
		...[1, 2, 3, 4, 5, 6, 7].map((failsFrom) => [`the ${failsFrom}. layout fails`, settledAs(stands, { failsFrom }), {}]),
		['settled afresh in vain, twice', twice, {}],
		// (after the hole at 0.89 half way to 1, at 0.945, and then at the least factor)
		['settled afresh with a hole, then saved half way to 1', settledAs(savedFrom(0.95)), { next: [runOf(0.5), runOf()] }],
		['settled afresh with a hole, half way to 1 in vain, then saved', page(savedFrom(0.9)), { next: [runOf(0.5), runOf(), runOf()] }],
		// (and where a hole is left, first at the least factor and half way to 1 last)
		['settled afresh with a hole, in vain, then saved half way to 1', settledAs(savedFrom(0.95)), { wait: true, next: [runOf(0.5), runOf(0.5), runOf()] }],
		['settled afresh with a hole, then saved, and nothing half way to 1', page(savedFrom(0.9)), { wait: true, next: [runOf(0.5), runOf()] }],
		['settled afresh with a hole, every time', settledAs(savedFrom(0.95)), { next: runOf(0.5) }],
		['settled afresh with a hole, and a measure fails half way to 1', page(savedFrom(0.9)), { next: [runOf(0.5), UNMEASURED] }],
		// (the look at 0.99 has the sheet back, and the one at the least factor has every end back: the page of the first settle is kept for that. Without its notes there is none to keep, and nothing is held against the look)
		['the sheet back, a look shows a lighter page, and the settle there leaves none', vouched((factor) => (factor < 0.9 ? 'clean' : 'asked'), (factor) => (factor < 0.9 ? 'stands' : 'asked')), dear],
		['the sheet back, a look shows a lighter page, and that is the answer', vouched((factor) => (factor < 0.9 ? 'clean' : 'asked'), (factor) => (factor < 0.9 ? 'clean' : 'asked')), dear],
		['the sheet back, a look shows a lighter page, and the one that is kept for it was not noted', ...((s) => [s, { ...dear, ledger: unnoted(s, 2) }])(vouched((factor) => (factor < 0.9 ? 'clean' : 'asked'), () => 'asked'))],
		['settled afresh, not firm', page(savedFrom(0.9)), { next: { ...runOf(), numbered: { firm: false } } }],
		['settled afresh, a measure of its steps fails', page(savedFrom(0.9)), { next: { turned: [], holes: null, numbered: null } }],
		['settled afresh with a piece turned, twice', page(savedFrom(0.9)), { next: TURNED }],
		['settled afresh in vain, and the first settle cannot be made again', ...((s) => [s, cannot(s)])(settledAs(stands))],
		// the spaces with the list in columns: after the spaces by themselves were in vain at the least factor, or settled afresh, or were more than could go
		['with the list, saved by the reckoned factor', page(together(0.93), { list: BESIDE }), dear],
		['with the list, saved by a middle', page(together(0.9), { list: BESIDE }), dear],
		['with the list, saved by the least factor after three tries', page(together(0.86), { list: BESIDE }), dear],
		['with the list, saved after a try of it by itself and of a picture', page(({ factor, columns }) => (columns > 1 && factor < 1 ? SAVED : THIN), { list: LONG, picture: 700 }), { ...dear, more: runOf() }],
		['with the list, saved after two settles from the spaces by themselves', page(together(0.93), { list: BESIDE }), {}],
		['with the list, saved where the spaces by themselves were more than could go', page(gated, { list: BESIDE }), {}],
		['with the list, saved after the spaces by themselves left a hole', page(({ factor }) => (factor <= 0.9 ? SAVED : THIN), { list: BESIDE }), { next: [runOf(0.5), runOf(), runOf(0.5), runOf()] }],
		['with the list, more than could go', page(() => ({ sheets: 2, held: 240, room: 0 }), { list: { ...BESIDE, high: 100 } }), {}],
		['with the list, the least factor in vain', page(stands, { list: BESIDE }), dear],
		...[3, 4, 5, 6, 7, 8].map((failsFrom) => [`with the list, the ${failsFrom}. layout fails`, besideAs(stands, { failsFrom }), dear]),
		['with the list, settled afresh in vain, twice', besideAs(stands), dear],
		['with the list, settled afresh with a hole, half way to 1 in vain, then saved', page(together(0.9), { list: BESIDE }), { ...dear, next: [runOf(0.5), runOf(), runOf()] }],
		['with the list, settled afresh with a hole, twice', page(together(0.9), { list: BESIDE }), { ...dear, next: runOf(0.5) }],
		['with the list, settled afresh with a piece turned, twice', page(together(0.9), { list: BESIDE }), { ...dear, next: TURNED }],
		['with the list, settled afresh, not firm', page(together(0.9), { list: BESIDE }), { ...dear, next: UNSETTLED }],
		['with the list, settled afresh, a measure of its steps fails', page(together(0.9), { list: BESIDE }), { ...dear, next: UNMEASURED }],
		['with the list, settled afresh in vain, and the first settle cannot be made again', ...((s) => [s, { ...cannot(s), ...dear }])(besideAs(stands))],
		// (160 px of one sheet before are more than the spaces could give by themselves: the settles all the same are the list's)
		['with the list, settled afresh all the same, in vain', page(() => ({ ...THIN, sheets: 2 }), { list: BESIDE }), {}],
		['with the list, settled afresh all the same, and saved', page((now) => (now.columns > 1 && now.factor === 0.92 ? { ...SAVED, sheets: 1 } : { ...THIN, sheets: 2 }), { list: BESIDE }), {}],
		['with the list, a sheet shorter with the end it had', page(({ factor, columns }) => (columns > 1 && factor < 1 ? { sheets: 2, held: 140, room: 0 } : THIN), { list: BESIDE }), dear],
		// what waits for the tries against holes, and what is asked after them
		['the way with the list waits', page(together(0.9), { list: BESIDE }), { wait: true }],
		['asked late, saved by a settle that no look vouches for', unseen(savedFrom(0.92)), { late: true }],
		['asked late, saved by the spaces with the list', page(together(0.93), { list: BESIDE }), { ...dear, late: true }],
		['asked late, and what a look vouches for was asked before', page(savedFrom(0.9)), { late: true }],
		['asked late, all in vain', page(stands, { list: LONG, picture: 700 }), { late: true, more: runOf() }],
	];
}

test('whichever way it ends, the page and the ledger are the settle\'s that stands: nothing of a try that saved no sheet is left, no tight closing line, no space taken from the block above them', () => {
	// lastsheet.js, THE CONTRACT: "It answers null where it did nothing, the page as it was"; "none left over from the page before"
	// (the try that saves the sheet stands whole: the list in columns or a picture drawn smaller, and with it the closing lines tight)
	const wide = (node, { foot }) => (node === foot ? { marginBottom: '40px' } : null);
	const pages = [
		['the closing lines as they are', {}],
		['tight since the settle that stands', { tight: true }],
		['a space of 40 px above them', { styles: wide }],
		['and tight', { styles: wide, tight: true }],
	];
	for (const [kind, more] of pages) {
		for (const tightens of [false, true]) {
			for (const [name, s, how] of waysOut(more)) {
				const about = `${name}; ${kind}${tightens ? '; tight once settled afresh' : ''}`;
				const before = asItStands(s);
				const answer = s.run({ ...how, tightens });
				assert.equal(s.steps().length, name === 'the 1. layout fails' ? 0 : 1, `${about}: told once`);
				// what the list's or a picture's try gave up with it: nothing where the closing lines were tight, else their own space, and one
				// of 40 px below the block above them
				// (by itself: the list or a picture on the page as it was settled; a list beside a factor stands in the page settled afresh)
				const stood = Boolean(answer && answer.factor === 1 && (answer.list || answer.picture));
				const gave = stood && !more.tight;
				assert.equal(s.foot.getAttribute('style'), gave && more.styles ? 'margin-bottom: 0 !important;' : null, `${about}: the space below the block above the closing lines`);
				if (s.list) assert.equal(s.list.getAttribute('data-pe-end-cols'), answer && answer.list ? '2' : null, `${about}: the list stands in columns where the answer says so, and nowhere else`);
				if (s.pic) assert.equal(s.pic.hasAttribute('data-pe-fitted'), Boolean(answer && answer.picture), `${about}: and a picture is drawn smaller where it does`);
				if (!answer) {
					assertUntouched(s, before, about);
					assert.equal(s.end.hasAttribute('data-pe-tight'), Boolean(more.tight), `${about}: tight as before`);
				} else {
					// the list is set in columns, or a picture drawn smaller, on the page as it was settled (one change, or five; the holes'
					// one, the mark of the closing lines and the space above them where they had them to give); else the page is the
					// settle's that followed, with the tokens where the answer names a factor
					const own = stood ? before.size + (answer.list ? 1 : 5) + 1 + (gave ? 1 + (more.styles ? 1 : 0) : 0) : s.mark + (answer.factor < 1 ? GIVING.length : 0) + (answer.list ? 1 : 0) + 2 + (tightens ? 1 : 0);
					assert.equal(s.ledger.size, own, `${about}: ${JSON.stringify({ ...answer, run: null })}`);
					assert.equal(s.end.hasAttribute('data-pe-tight'), stood ? true : tightens, `${about}: tight with the list or the picture that saved the sheet, else only where the settle that stands says so`);
				}
				// taken back to where the settle started and made again from the notes, it is that page once more
				const page = s.page();
				const notes = s.ledger.since(s.mark);
				s.ledger.rollback(s.mark);
				assert.equal(s.page(), s.fresh, about);
				assert.equal(s.ledger.redo(notes), true, about);
				assert.equal(s.page(), page, about);
			}
		}
	}
});

test('each layout of the seven a search and two settles take was made to fail, with the list in columns as without it and with a second factor looked for, and each ending of lastSheet() was seen', () => {
	// (the ground of the test above, so that a way out added to lastSheet() is missed here. The seven: the look at the
	// page as it stands, the least factor, the three tries, and the look after each settle. With the list in columns there are eight: the
	// least factor without it comes before them. Where the least factor saves nothing there are four: the first two and the look after each settle that is made all the same. With a second factor looked for there are seven
	// as well: the three tries are the reckoned factor and two between)
	const [said, both, dark] = [new Set(), new Set(), new Set()];
	const measures = [[], [], [], []];
	for (const [name, s, how] of waysOut({})) {
		s.run(how);
		for (const step of s.steps()) {
			// what saved the sheet, or why nothing did; why the spaces with the list did not, where they were asked; and what came of the settles that no look vouched for
			const words = [['picture', 'picture'], ['factor', 'factor'], ['list', 'list'], ['afresh', 'in the dark']].filter(([what]) => what in step).map(([, word]) => word);
			said.add(step.saved ? `${words.join(' and ')}${step.gone ? `, gone: ${step.gone}` : ''}` : step.why);
			if (step.both) both.add(step.both.why);
			for (const way of [step, step.both]) if (way && (way.untried || (way.afresh && way.afresh.why))) dark.add(way.untried ? 'untried' : way.afresh.why);
		}
		if (/layout fails/.test(name)) measures[name.startsWith('with the list') ? 1 : name.startsWith('settled afresh') ? 2 : name.startsWith('between') ? 3 : 0].push(s.said.filter((what) => what.startsWith('last')).length);
	}
	assert.deepEqual(measures, [[1, 2, 3, 4, 5, 6, 7], [3, 4, 5, 6, 7, 8], [3, 4], [2, 3, 4, 5, 6, 7]]);
	const cannot = 'settled afresh it saves no sheet, and the first settle could not be made again';
	const turned = 'it saves a sheet and turns a piece the page had not turned';
	const [dearer, lines, spent] = ['it saves a sheet and leaves another that holds little', 'settled afresh it ends on a few lines all the same', 'a page that would do is kept, and the time buys no more'];
	const settled = ['it saves a sheet and leaves a hole', 'settled afresh it does not end firm', 'settled afresh it saves no sheet'];
	const lighter = 'a look shows ends that hold more at a tighter factor'; // (of a page with the sheet back that was to be kept for that, and had no notes)
	assert.deepEqual([...said].sort(), [
		'list', 'picture', 'factor', 'factor and list', lighter, 'factor and in the dark', 'factor and list and in the dark', 'factor, gone: another', 'factor, gone: none', 'factor and list, gone: none', 'factor and in the dark, gone: another', 'factor and in the dark, gone: none',
		'a layout failed', 'more than the sheets before could give', 'no tokens', 'the least factor saves no sheet', 'the least factor leaves no better page', 'asked before the tries against holes', 'the first settle could not be made again',
		...settled, dearer, lines, turned, cannot,
	].sort());
	assert.deepEqual([...both].sort(), ['a layout failed', 'the least factor saves no sheet', spent, ...settled, turned, cannot].sort());
	assert.deepEqual([...dark].sort(), ['untried', 'a layout failed', dearer, lines, ...settled].sort());
});

test('what the step says after a list, a picture or both were tried in vain: the columns, the picture and its scale beside whatever came of the spaces', () => {
	// lastsheet.js, THE CONTRACT: "It logs the step 'last-sheet' with what it did and why not (`tried`: the list's columns, a picture that was
	// drawn smaller, each tried by itself and taken back; 'a layout failed' where a measure did, which is not the page saving nothing"
	// THE CONTRACT: "The `why` is what came of the spaces by themselves; `both: { why, factor, still }` beside it is what came of the spaces
	// with the list in columns, where that was asked."
	const stands = () => THIN;
	for (const given of [{ picture: 700 }, { list: LONG }, { list: LONG, picture: 700 }]) {
		const afresh = (after) => {
			const s = stage({ ...given, ends: (now) => (s.held.atSettle.length ? after(now) : savedFrom(0.93)(now)) });
			return s;
		};
		const lost = afresh(stands);
		const cannot = { ledger: Object.create(lost.ledger, { redo: { value: () => false } }) };
		// (what came of the spaces with the list, on a page that has one to set in columns)
		const both = (told) => (given.list ? { both: told } : {});
		const missed = { why: 'the least factor saves no sheet', factor: 0.85, still: 150 };
		// (too dear to be settled afresh all the same: said of each way)
		const [page, short] = [stage({ ...given, ends: stands }), stage({ ...given, ends: () => ({ ...THIN, sheets: 2 }) })];
		const cases = [
			[stage({ ...given, ends: savedFrom(0.93) }), {}, { saved: true, factor: 0.93, type: 0.986, to: 2, tokens: 38 }],
			[page, { measures: DEAR }, { saved: false, ...missed, ...dear(page), ...both({ ...missed, ...dear(page) }) }],
			// (settled afresh at both factors all the same: from the spaces by themselves, which are asked first)
			[stage({ ...given, ends: stands }), {}, { saved: false, ...missed, ...AFRESH, ...both(missed) }],
			[stage({ ...given, ends: stands, tokens: new Map() }), {}, { saved: false, why: 'no tokens' }],
			// (160 px of one sheet before are more than the spaces could give; less the 200 that the list's columns bring they are not)
			[short, { measures: DEAR }, { sheets: 2, saved: false, why: 'more than the sheets before could give', need: 160, ...both({ ...missed, ...dear(short, 2) }) }],
			[stage({ ...given, ends: () => ({ ...THIN, sheets: 2 }) }), {}, { sheets: 2, saved: false, why: 'more than the sheets before could give', need: 160, ...both({ ...missed, ...AFRESH }) }],
			// (the look at the page as it stands, the one after each try, the least factor: no measure after it, so nothing of the list)
			[stage({ ...given, ends: stands, failsFrom: 2 + Object.keys(given).length }), {}, { saved: false, why: 'a layout failed', factor: 0.85 }],
			// (given up after two settles afresh that a look vouched for: the reason and the factor are the last one's, the least factor; with the list the look saves nothing then, and the two settles all the same are its own)
			[afresh(stands), {}, { saved: false, why: 'settled afresh it saves no sheet', factor: 0.85, ...both({ ...missed, ...AFRESH }) }],
			[afresh(savedFrom(0.93)), { next: runOf(0.5) }, { saved: false, why: 'it saves a sheet and leaves a hole', factor: 0.85, ...both({ why: 'it saves a sheet and leaves a hole', factor: 0.85 }) }],
			[lost, cannot, { saved: false, why: 'settled afresh it saves no sheet, and the first settle could not be made again', factor: 0.85 }],
		];
		for (const [s, how, says] of cases) {
			s.run({ more: runOf(), ...how });
			// 139.33 px of 700 are asked of the picture: 150, less the 14.67 of the closing lines, and 4
			const tried = { ...(s.list ? { list: 2 } : {}), ...(s.pic ? { picture: s.log.el(s.pic), scale: 0.8 } : {}) };
			assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, tried, ...says }]);
		}
	}
});

test('a measure that failed while the list or a picture was tried is the reason the step gives, also where the spaces are then not asked at all', () => {
	// lastsheet.js, THE CONTRACT: "'a layout failed' where a measure did, which is not the page saving nothing"
	const page = { list: { ...LONG, high: 600 }, ends: ({ columns }) => ({ sheets: columns > 1 ? 1 : 2, held: 240, room: 0 }) };
	const pages = [{ ...page }, { ...page, ends: listSaves, tokens: new Map() }, { ends: ({ tall }) => ({ sheets: tall < 900 ? 1 : 2, held: 240, room: 0 }), picture: 900 }];
	const said = pages.map((one) => {
		const s = stage({ ...one, failsFrom: 2 });
		s.run({ more: runOf() });
		return s.steps()[0].why;
	});
	assert.deepEqual(said, ['a layout failed', 'a layout failed', 'a layout failed']);
});

test('a layout that fails is told with the factor it befell: that of the look that failed, and once the page is settled afresh that of the settle', () => {
	// lastsheet.js, THE CONTRACT: "'a layout failed' where a measure did, which is not the page saving nothing; `factor` beside a `why` is the factor of the settle the reason is said of, the last one made"; and > lastSheet: "the factor `why` is said
	// of: the last one settled afresh, or the one of a look that failed". Saved from 0.9 down: the least factor, 0.93, 0.89 and 0.91 are tried, 0.89 is settled with, and then looked at.
	const said = [2, 3, 4, 5, 6].map((failsFrom) => {
		const s = stage({ ends: savedFrom(0.9), failsFrom });
		assert.equal(s.run(), null);
		const [{ why, factor }] = s.steps();
		return [why, factor];
	});
	assert.deepEqual(said, [0.85, 0.93, 0.89, 0.91, 0.89].map((factor) => ['a layout failed', factor]));
});

// ---------------------------------------------------------------- the picture that may give (holes.js)

/** A page of three sheets with these pictures on it: { tag, attrs, sheet, height, width, in: attributes of the element around it }. */
function gallery(...pictures) {
	const placed = new Map();
	const s = stage({ ends: () => ({ sheets: 3, held: 100, room: 0 }), boxes: () => placed });
	const elements = pictures.map(({ tag = 'img', attrs = {}, sheet = 2, height = 400, width = 300, top = 100, inside = null }) => {
		const picture = h(s.doc, tag, attrs);
		const holder = inside ? h(s.doc, 'div', inside, picture) : picture;
		s.text.appendChild(holder);
		if (height) placed.set(picture, [boxOn(PITCH, sheet - 1, top, height, width)]);
		return picture;
	});
	const ask = (need) => s.inside((api) => tailPicture(s.ctx, api, need));
	return { ...s, placed, elements, ask };
}

test('the tallest picture of the sheet before the last gives: the gentlest scale', () => {
	const g = gallery({ height: 300 }, { height: 500, width: 250 }, { height: 480 });
	const found = g.ask(50);
	assertSame(found.pic, g.elements[1]);
	assert.deepEqual({ ...found, pic: null }, { pic: null, frame: null, width: 250, height: 500, least: 0.72, scale: 0.9, end: true });
});

test('a picture gives at least what is wanted of it, and hardly more', () => {
	for (let height = 60; height <= 900; height += 17) {
		for (let need = 1; need <= height * 0.28; need += 5) {
			const g = gallery({ height });
			const { scale } = g.ask(need);
			const after = Math.floor(height * scale);
			assert.ok(height - after >= need && height - after < need + height / 1000 + 1, `${need} px of ${height}: drawn ${after}`);
		}
	}
});

test('a picture no hole\'s repair would draw smaller gives nothing: on another sheet, under 60 px, in a formula, inside a drawing, a drawing of no known size', () => {
	const box = { viewBox: '0 0 24 24' };
	const cases = [
		{ sheet: 1 }, { sheet: 3 }, { height: 0 }, { height: 59.9 }, { tag: 'svg' }, { tag: 'svg', attrs: { viewBox: '0 0 0 0' } }, { tag: 'svg', attrs: box, inside: { class: 'katex' } }, { tag: 'canvas' },
	];
	for (const one of cases) assert.equal(gallery(one).ask(10), null, JSON.stringify(one));
	for (const inner of [false, true]) {
		const g = gallery({ tag: 'svg', attrs: box, height: 60 });
		if (inner) g.placed.set(g.elements[0].appendChild(h(g.doc, 'svg', box)), [boxOn(PITCH, 1, 100, 90)]);
		assertSame(g.ask(10).pic, g.elements[0], inner ? 'a drawing within a drawing goes with it' : 'a drawing of 60 px on that sheet gives');
	}
});

test('a picture a hole\'s repair has drawn smaller already gives nothing more, in a frame or out of one', () => {
	assert.equal(gallery({ attrs: { 'data-pe-fitted': '80' } }).ask(10), null);
	assert.equal(gallery({ inside: { 'data-pe-frame': '--pe-doc-h', 'data-pe-fitted': '80' } }).ask(10), null);
	const g = gallery({ height: 500, attrs: { 'data-pe-fitted': '80' } }, { height: 200 });
	assertSame(g.ask(10).pic, g.elements[1], 'the next one gives');
});

test('a frame of an animation held by a taller one beside it gives nothing, the tallest of a row alone does', () => {
	const row = (heights, tops = []) => {
		const placed = new Map();
		const s = stage({ ends: () => ({ sheets: 3, held: 100, room: 0 }), boxes: () => placed });
		const grid = s.text.appendChild(h(s.doc, 'div', { class: 'pe-anim-frames' }));
		const pictures = heights.map((height, at) => {
			const frame = grid.appendChild(h(s.doc, 'figure', { class: 'pe-anim-frame' }, h(s.doc, 'img', {})));
			placed.set(frame, [boxOn(PITCH, 1, tops[at] ?? 100, height + 20)]);
			placed.set(frame.childNodes[0], [boxOn(PITCH, 1, tops[at] ?? 100, height)]);
			return frame.childNodes[0];
		});
		return { found: s.inside((api) => tailPicture(s.ctx, api, 10)), pictures };
	};
	assert.equal(row([300, 300]).found, null, 'two alike: neither can make the row shorter');
	const taller = row([300, 400]);
	assertSame(taller.found.pic, taller.pictures[1]);
	const rows = row([300, 300], [100, 500]);
	assertSame(rows.found.pic, rows.pictures[0], 'one under the other they hold nothing of each other');
});

test('nothing is found where nothing is wanted, on a page of one sheet, or without a text', () => {
	const g = gallery({});
	for (const need of [0, -3, Number.NaN]) assert.equal(g.ask(need), null, String(need));
	assert.equal(g.inside((api) => tailPicture(g.ctx, { ...api, sheets: 1 }, 10)), null);
	assert.equal(g.inside((api) => tailPicture({ ...g.ctx, text: null }, api, 10)), null);
});

test('a picture is drawn smaller in whole px through the ledger, and taken back to the letter', () => {
	const g = gallery({ height: 333, width: 517, attrs: { style: 'width:80%' } });
	const [pic] = g.elements;
	const before = { page: g.page(), size: g.ledger.size };
	drawSmaller(g.ctx, { pic, frame: null, width: 517, height: 333 }, 0.7777);
	assert.equal(pic.style.cssText, 'width: 402px !important; height: 258px !important; max-width: none !important; max-height: none !important;');
	assert.equal(pic.getAttribute('data-pe-fitted'), '78');
	g.ledger.rollback(before.size);
	assertUntouched(g, before);
	assert.equal(pic.getAttribute('style'), 'width:80%');
});

// ---------------------------------------------------------------- promises the code does not keep

test('the room at the foot of the sheet before is never read larger than it is: a text that goes on over the edge', () => {
	// the text before the closing lines runs over: its lines reach 990 px down the sheet before, the text above it 800
	const s = stage({
		ends: () => ({ sheets: 3, held: 100, room: 200 }),
		picture: 500,
		boxes: (now, { end, foot, doc }) => {
			const over = end.previousElementSibling === foot ? doc.createElement('i') : end.previousElementSibling;
			return new Map([[over.childNodes[0], [boxOn(PITCH, now.sheets - 2, TOP + 900, 90), boxOn(PITCH, now.sheets - 1, TOP, 40)]]]);
		},
	});
	s.text.insertBefore(h(s.doc, 'p', {}, 'A text that begins on the sheet before and ends on the last one.'), s.end);
	s.run();
	assert.ok(s.steps()[0].room <= 10, `${s.steps()[0].room} px read, 10 there`);
});

test('the room at the foot of the sheet before is never read larger than it is: a picture that ends the sheet', () => {
	// the last text ends 400 px down, the picture under it reaches 950
	const s = stage({ ends: () => ({ sheets: 3, held: 100, room: 600 }), picture: 550, boxes: (now, { pic }) => new Map([[pic, [boxOn(PITCH, now.sheets - 2, TOP + 400, 550)]]]) });
	s.run();
	assert.ok(s.steps()[0].room <= 50, `${s.steps()[0].room} px read, 50 there`);
});

test('the code in the title block could make no room (it stands beside the title): the page\'s own picture gives', () => {
	const g = gallery({ tag: 'svg', attrs: { viewBox: '0 0 57 57' }, height: 111, width: 111, top: 0, inside: { class: 'pe-mast-qr' } }, { height: 105 });
	assertSame(g.ask(10).pic, g.elements[1]);
});

test('without a logbook nothing is tried, a picture neither', () => {
	const s = stage({ ends: pictureFrom(400), picture: 500, logbook: false });
	const before = asItStands(s);
	assert.equal(s.run({ more: runOf() }), null);
	assert.deepEqual(s.said, ['last at 1']);
	assertUntouched(s, before);
});

test('a measure that failed is not said to have saved no sheet', () => {
	const s = stage({ ends: savedFrom(0.93), failsFrom: 2 });
	s.run();
	assert.doesNotMatch(s.steps()[0].why, /saves no sheet/);
	const later = stage({ ends: savedFrom(0.93), failsFrom: 4 });
	later.run();
	assert.doesNotMatch(later.steps()[0].why, /saves no sheet/);
});

test('a picture that was tried and saved nothing is said in the step', () => {
	const s = stage({ ends: () => ({ sheets: 3, held: 120, room: 20 }), picture: 500 });
	s.run({ more: runOf() });
	assert.equal(s.said[1], 'more, picture 410', 'it was tried');
	assert.ok(s.steps().some((step) => JSON.stringify(step).includes('picture')), JSON.stringify(s.steps()));
});

test('a token of two lengths is left alone however they are written', () => {
	const s = stage({ ends: savedFrom(0.93), tokens: new Map([['--pe-gap', '9pt'], ['--pe-box-pad', 'calc(1pt + 2px) calc(2pt)']]) });
	s.run();
	assert.equal(s.held.atSettle[0].tokens, '--pe-gap: calc(9pt * 0.93);');
});

test('the room at the foot of the sheet before is never read larger than it is: the page\'s own last text goes on over the edge', () => {
	// lastsheet.js > readEnd: "0 where it cannot be read, so the reckoning asks for more, never for less". A site may
	// leave the closing lines out (`forms: { colophon: false }`, furniture/colophon.js); lastsheet-settle.test.mjs has
	// what comes of it on a page that is laid out.
	const s = stage({
		ends: () => ({ sheets: 3, held: 60, room: 200 }),
		picture: 500,
		boxes: (now, { text }) => {
			const last = text.lastElementChild;
			return new Map([
				[last, [boxOn(PITCH, now.sheets - 2, TOP + 900, 100), boxOn(PITCH, now.sheets - 1, TOP, 60)]],
				[last.childNodes[0], [boxOn(PITCH, now.sheets - 2, TOP + 900, 90), boxOn(PITCH, now.sheets - 1, TOP, 60)]],
			]);
		},
	});
	s.text.removeChild(s.end);
	s.text.appendChild(h(s.doc, 'p', {}, 'The page\'s last text, which begins on the sheet before.'));
	s.run({ more: runOf() });
	assert.equal(s.steps()[0].held, 60);
	assert.ok(s.steps()[0].room <= 10, `${s.steps()[0].room} px read, 10 there`);
});

test('a page given up is told with the reason of the factor it names', () => {
	// lastsheet.js, THE CONTRACT: "It logs the step 'last-sheet' with what it did and why not"
	const s = stage({ ends: ({ factor }) => (factor === 1 || s.held.atSettle.length === 1 ? THIN : SAVED) });
	assert.equal(s.run({ next: [runOf(), runOf(0.5)] }), null);
	assert.deepEqual(settledWith(s), [0.93, 0.85]);
	const [{ why, factor }] = s.steps();
	assert.equal(why, factor === FACTOR_LEAST ? 'it saves a sheet and leaves a hole' : 'settled afresh it saves no sheet', `${factor}: ${why}`);
});

/**
 * A page with a note of two texts, 100 and `second` px high, 12 px apart in 9 px of padding, that goes on over an edge between them: its first text ends 50 px above the foot of sheet `sheet`. css/print/_admonitions.scss: a long
 * note may break, and box-decoration-break: clone draws its padding on both sides of the edge. `whole(now)`: how far down which sheet the note ends in one piece, [sheet, px], or null where it goes on over the edge. The note
 * stands before the page's end, 27 px above it, or, `part`, before a section behind a break the page asks for. The rest is what stage() takes.
 */
function noteOver({ sheet, second = 40, whole, part = false, ...own }) {
	let note = null;
	let next = null;
	const s = stage({
		...own, tight: true,
		styles: (node, { end }) => {
			if (node === note) return { boxDecorationBreak: 'clone', paddingTop: '9px', paddingBottom: '9px' };
			if (node === next) return { breakBefore: 'page' };
			return note && node === note.children[0] ? { marginBottom: '12px' } : node === end ? { marginTop: '27px' } : null;
		},
		boxes: (now, { foot }) => {
			if (!note) return new Map();
			const at = whole(now);
			const [col, down] = at ? [at[0] - 1, at[1]] : [sheet - 1, 0];
			const texts = at ? [[boxOn(PITCH, col, TOP + down - 161 - second, 100)], [boxOn(PITCH, col, TOP + down - 9 - second, second)]] : [[boxOn(PITCH, col, TOP + H - 150, 100)], [boxOn(PITCH, col + 1, TOP + 9, second)]];
			const boxes = at ? [boxOn(PITCH, col, TOP + down - 170 - second, 170 + second)] : [boxOn(PITCH, col, TOP + H - 159, 159), boxOn(PITCH, col + 1, TOP, 18 + second)];
			const [head, line] = [40, 80].map((from) => [boxOn(PITCH, now.sheets - 1, TOP + from - 40, 30)]);
			return new Map([
				[note, boxes], ...texts.flatMap((rects, k) => [[note.children[k], rects], [note.children[k].childNodes[0], rects]]),
				...(next ? [[next, head], [next.childNodes[0], head], [foot, line], [foot.childNodes[0], line]] : []),
			]);
		},
	});
	const before = part ? s.foot : s.end;
	note = s.text.insertBefore(h(s.doc, 'aside', {}, h(s.doc, 'p', {}, 'The first text.'), h(s.doc, 'p', {}, 'The second.')), before);
	if (part) next = s.text.insertBefore(h(s.doc, 'h2', { id: 'next' }, 'The next part'), before);
	return s;
}

test('a note that goes on over the edge is not asked for the padding it draws a second time there: whole again it has it once', () => {
	// lastsheet.js > wanted: "What the page must give for its last sheet to come back". The note's first text ends 50 px above the foot, and 9 + 40 (its second text) + 9 + 27 + 40 px stand on the last sheet.
	// Back under the first text they take 12 + 40 + 9 + 27 + 40 of those 50: 78 px are wanted.
	assert.equal(wantedOf(noteOver({ sheet: 2, whole: () => null, ends: () => ({ sheets: 3, held: 125, room: 50 }), picture: 500 })), 78);
});

test('nor is that padding taken for what the spaces gave: the factor is reckoned without it, for the page\'s own end and for a part\'s', () => {
	// lastsheet.js > lastSheet: "What a box over the edge drew a second time went with the edge, given by nothing". The same note, and the page's end 905 px down the second sheet at the least factor: it came up by 1125 - 905 = 220 px, of
	// which 50 were free before and 9 went with the edge, and the 12 above the second text came with it. 78 and the 10 to spare of those 173 are 1 - 0.15 * 88 / 173 = 0.9237. (Of 182 they would be 0.9275, half a percent milder.)
	const own = noteOver({ sheet: 2, whole: ({ sheets }) => (sheets < 3 ? [2, 838] : null), ends: ({ factor }) => (factor < 1 ? { sheets: 2, held: 905, room: 0 } : { sheets: 3, held: 125, room: 50 }) });
	assert.equal(own.run().factor, 0.92);
	assert.deepEqual(own.steps().map(({ held, room, above, again }) => [held, room, above, again]), [[125, 50, 12, 9]]);
	// A part that ends with the note, its second text 140 px: 158 px down the second sheet, 158 - 9 - 50 + 12 = 111 wanted. Whole it ends 905 px down the first, 253 px higher: 206 given, 1 - 0.15 * 121 / 206 = 0.9119. (Of 215: 0.9156)
	const part = noteOver({ sheet: 1, second: 140, part: true, whole: ({ sheets }) => (sheets < 3 ? [1, 905] : null), ends: ({ factor }) => ({ sheets: factor < 1 ? 2 : 3, held: 900, room: 0 }) });
	assert.equal(part.run().factor, 0.91);
	assert.deepEqual(part.steps().map((step) => [step.part, step.held, step.room, step.above, step.again]), [[2, 158, 50, 12, 9]]);
});

test('how much stronger than needed the answer may be on a page that gives little, or all at once: 0.05, 0.07, 0.06', () => {
	// (No promise of the comments, which say reckoned; the bound of 0.03 holds from 60 px on, by the test of the whole
	// range above. Below that the 10 px left to spare are a larger share of what the page gives: 45 px in all at the
	// least factor, 30 px. And a page that gives all at once is reckoned as one that gives evenly: a reckoned factor
	// that holds ends the search, with tries left, since each try is a layout of the whole page. Pinned so that a
	// change of the search that makes the answers stronger is seen.)
	for (const at of THRESHOLDS) {
		for (const [ends, most] of [[savedFrom(at), 0.06], [evenly(at, 45), 0.05], [evenly(at, 30), 0.07]]) {
			const { factor } = stage({ ends }).run({ tightens: true });
			assert.ok(factor >= at - most - 1e-9, `saved from ${at} down: ${factor}`);
		}
	}
});

// ---------------------------------------------------------------- holes that nothing closed: fewerHoles()

/** What a page of holed() comes to at a factor whose settle does not end firm, and at one whose steps number nothing: a measure failed in them. */
const NOT_FIRM = 'not firm';
const FAILED = 'failed';

/** What a page of holed() comes to where a picture above a block gave for a hole of it (holes.js > A PICTURE ABOVE THE BLOCK GIVES): `at` as there, and the marks of its pictures. */
const gave = (at, ...marks) => Object.assign([...at], { closed: [{ sheet: 1, gave: 0.9 }], marks });
/** The same where a hole's own picture was drawn smaller. */
const drawnTo = (at, ...marks) => Object.assign([...at], { closed: [{ sheet: 1, scale: 0.9 }], marks });

/** The root's own style with every token that gives at `factor`: its own value, once times it (the type and the leadings times a fifth of it). */
function tokensAt(factor) {
	const own = tokensOf();
	const type = Math.round(typeFactor(factor) * 1000) / 1000;
	return `${GIVING.map((name) => `${name}: calc(${own.get(name)} * ${SPACES.includes(name) ? factor : type})`).join('; ')};`;
}

/**
 * fewerHoles() for a stage's page, with stand-ins for the settle's steps: { ask, after, runs, restored, spaces }. `at`: what the
 * page comes to at each factor (holed()); `factor`: the one that stands. ask(how) calls it, `how` over what it is given. A settle
 * changes the page in every way a ledger knows, and in one of its own (its factor on the foot and in a line before it):
 * `after` has the page as each left it, `runs` what each said; `during(factor)` is what happens meanwhile. Where an asking has set the list in columns, both have
 * the page with the list in one column as well: after['0.92, one column']. What the caller
 * keeps beside the page is a word here: stood() says which settle's it is, `restored` is what restore() was given. `spaces()`:
 * what the steps 'spaces' said; `marks(factor)`: how many pictures the page at that factor has drawn smaller.
 */
function asker(s, at, { factor = 1, during = () => {} } = {}) {
	const ended = (page) => {
		if (page === FAILED) return { turned: [], holes: null, numbered: null };
		if (page === NOT_FIRM) return { ...runOf(), numbered: { firm: false } };
		const { closed = [], turned = [] } = page;
		const run = runOf(...page.slice(1));
		return { ...run, turned, holes: { ...run.holes, closed } };
	};
	const [after, runs, restored] = [{}, {}, []];
	let whose = 'of the settle that stood';
	/** Writes the pictures of a page that stand smaller, each with its mark: those of the page that stands at once, any other's with its settle. */
	const marked = (page) => ((page && page.marks) || []).forEach((mark) => s.ledger.insert(h(s.doc, 'img', { 'data-pe-fitted': String(mark) }), s.text, s.foot));
	marked(at[factor]);
	const ask = (how = {}) => {
		const set = setIn(s) > 1;
		const answer = fewerHoles(s.ctx, s.measureOnce, {
			mark: s.mark,
			run: ended(at[factor]),
			factor,
			settle: (givers) => {
				const now = s.factorNow();
				const one = set && setIn(s) === 1;
				const page = comesTo(at, now, one);
				const which = one ? `${now}, one column` : now;
				s.said.push(`settle at ${now}${s.changedNow()}${givers === false ? ', none borrowed' : ''}`);
				s.held.atSettle.push({ page: s.page(), tokens: s.html.style.cssText });
				s.firstSettle();
				s.ledger.attr(s.foot, 'data-pe-at', String(which));
				s.ledger.insert(h(s.doc, 'span', {}, `Made by the settle at ${which}.`), s.text, s.foot);
				marked(page);
				whose = `of the settle at ${which}`;
				after[which] = s.page();
				runs[which] = ended(page);
				during(now);
				return runs[which];
			},
			stood: () => whose,
			restore: (kept) => restored.push(kept),
			...how,
		});
		s.guard.done();
		return answer;
	};
	return { ask, after, runs, restored, marks: (now) => ((at[now] && at[now].marks) || []).length, spaces: () => s.log.read().steps.filter((step) => step.name === 'spaces').map((step) => step.data) };
}

/**
 * A page that ended with holes left, by what it comes to at each factor: `at` is { 1: [its sheets, the share of a sheet that each
 * hole left empties, ...], 0.92: ..., 0.85: ... }, or gave() or drawnTo() of one, or NOT_FIRM or FAILED for one of the smaller. `factor`: the page stands with its
 * spaces at that factor, as lastSheet() leaves one it saved so, and `at[factor]` is what stands. `set`: the page has a list of addresses, and an asking has set it in so many
 * columns; at.one is what the page comes to with it back in one column, { 0.92: ..., 0.85: ... }, as with the columns where it says nothing. The rest is what stage() takes.
 */
function holed(at, { factor = 1, during, set = 0, ...own } = {}) {
	const list = set ? { list: { may: set, high: 200 } } : {};
	const ends = ({ factor: now, columns }) => {
		const page = comesTo(at, now, set > 0 && columns === 1);
		return { sheets: page[0], held: page.held || 500, room: 0 };
	};
	const s = drawnAt(factor, stage({ ...own, ...list, ends }));
	if (set) s.ledger.attr(s.list, 'data-pe-end-cols', String(set));
	return { ...s, ...asker(s, at, { factor, during }) };
}

/** What a page of holed() comes to whose last sheet holds `held` px of its 1000: `at` as there. One that is given without holds 500, which is no end of a few lines. */
const endsOn = (held, at) => Object.assign(at, { held });

/** What a page of holed() comes to at a factor, with the list that an asking set in columns back in one or not. */
const comesTo = (at, now, one) => (one && at.one && at.one[now]) || at[now];

/** How many columns a stage's list stands in where an asking has set it so; 1 where none has, or where the list's own maker did. */
const setIn = (s) => (s.list && s.list.hasAttribute('data-pe-end-may') ? Number(s.list.getAttribute('data-pe-end-cols')) || 1 : 1);

/** A stage's page as a settle from its spaces at `factor` leaves it: the tokens first, then what the first settle writes. */
function drawnAt(factor, s) {
	if (factor === 1) return s;
	s.ledger.rollback(s.mark);
	for (const [name, value] of tokensAt(factor).split('; ').map((one) => one.replace(/;$/, '').split(': '))) s.ledger.style(s.html, name, value);
	s.firstSettle();
	return s;
}

/** A stage whose text is said to have `elements` elements, as the engine counts them. */
function weighing(s, elements) {
	const { querySelectorAll } = s.text;
	s.text.querySelectorAll = (selector) => (selector === '*' ? { length: elements } : querySelectorAll.call(s.text, selector));
	return s;
}

/** What a settle of a stage's page writes with the factor before it, in changes of the ledger: the tokens, the first settle's own, and asker()'s two. */
const WROTE = GIVING.length + (({ ledger, mark }) => ledger.size - mark)(stage({ ends: () => THIN })) + 2;

/** The page's ledger, but for its redo(): the first `times` things it is asked to make again it stops halfway, as at a node that is gone (ledger.js). */
function halfRedo(s, times) {
	let n = 0;
	return Object.create(s.ledger, { redo: { value: (notes) => {
		n += 1;
		return n <= times ? s.ledger.redo(notes.slice(0, 4)) && false : s.ledger.redo(notes);
	} } });
}

test('holes: not asked, nothing measured, nothing said: none left, something on a landscape sheet, an estimate for a count, no text, a ledger that cannot make a logbook again, no factor under the one that stands', () => {
	const cases = {
		'no hole left': [{ run: runOf() }],
		'a run that did not look for holes': [{ run: { ...runOf(), holes: null } }],
		'no run': [{ run: null }],
		'a table turned': [{ turned: ['#part/table[1]'] }],
		'two things turned': [{ turned: 2 }],
		'the least factor stands': [{ factor: FACTOR_LEAST }],
		'an estimate': [{}, (s) => (s.ctx.caps = { ...s.ctx.caps, exactCount: false })],
		'no text': [{}, (s) => (s.ctx.text = null)],
		'a ledger without redo': [{}, (s) => (s.ctx.ledger = Object.create(s.ledger, { redo: { value: undefined } }))],
		'a ledger without since': [{}, (s) => (s.ctx.ledger = Object.create(s.ledger, { since: { value: undefined } }))],
	};
	for (const [name, [how, change = () => {}]] of Object.entries(cases)) {
		const s = holed({ 1: [3, 0.4], 0.92: [3], 0.85: [3] });
		const before = asItStands(s);
		change(s);
		assert.equal(s.ask(how), null, name);
		assert.deepEqual([s.said, s.spaces(), s.restored], [[], [], []], name);
		assertUntouched(s, before, name);
	}
	// (the ground of the table: the same page is asked as it is, and an empty list of what was turned means nothing was)
	for (const turned of [[], undefined, false, 0]) assert.equal(holed({ 1: [3, 0.4], 0.92: [3] }).ask({ turned }).factor, 0.92, JSON.stringify(turned));
});

test('holes: a page of over 40000 elements is said to be too heavy, with their number, and nothing is measured', () => {
	for (const [length, factor] of [[40001, null], [40000, 0.92]]) {
		const s = holed({ 1: [3, 0.4, 0.3], 0.92: [3] });
		const before = asItStands(s);
		const { querySelectorAll } = s.text;
		s.text.querySelectorAll = (selector) => (selector === '*' ? { length } : querySelectorAll.call(s.text, selector));
		const answer = s.ask();
		delete s.text.querySelectorAll;
		assert.equal(answer && answer.factor, factor, `${length} elements`);
		if (answer) continue;
		assert.deepEqual([s.said, s.spaces()], [[], [{ holes: 2, kept: false, why: 'too heavy', elements: 40001 }]]);
		assertUntouched(s, before);
	}
});

test('holes: without a logbook of the settle that stands nothing is tried and nothing measured: it was off, or one change of it cannot be made again', () => {
	const off = holed({ 1: [3, 0.4] }, { logbook: false });
	const undone = holed({ 1: [3, 0.4] });
	undone.ledger.undo(() => {});
	for (const s of [off, undone]) {
		const before = asItStands(s);
		assert.equal(s.ask(), null);
		assert.deepEqual([s.said, s.spaces()], [[], [{ holes: 1, kept: false, why: 'no logbook of the settle that stands' }]]);
		assertUntouched(s, before);
	}
});

test('holes: the spaces at 0.92 first, and a page without a hole ends the tries: one look at the page that stands, one settle, one look at what it left', () => {
	const s = holed({ 1: [3, 0.4, 0.3], 0.92: [2], 0.85: [1] });
	const answer = s.ask();
	assert.deepEqual(s.said, ['spaces at 1', 'settle at 0.92', 'spaces at 0.92'], '0.85 would do too, on a sheet less: it is not tried');
	assertSame(answer.run, s.runs[0.92], 'the run of the page settled afresh');
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: 0.92, from: 3, to: 2, holes: 0 });
	assert.equal(s.page(), s.after[0.92], 'and its page');
	assert.deepEqual(s.restored, [], 'what the caller keeps beside the page is that settle\'s already');
});

test('holes: where 0.92 leaves one, 0.85 is tried as well, and is kept where it leaves fewer still', () => {
	for (const milder of [[3, 0.4, 0.3], [3, 0.3]]) {
		const s = holed({ 1: [3, 0.4, 0.3], 0.92: milder, 0.85: [3] });
		const answer = s.ask();
		assert.deepEqual(s.said, ['spaces at 1', 'settle at 0.92', 'spaces at 0.92', 'settle at 0.85', 'spaces at 0.85']);
		assertSame(answer.run, s.runs[0.85]);
		assert.deepEqual({ ...answer, run: null }, { run: null, factor: 0.85, from: 3, to: 3, holes: 0 });
		assert.equal(s.page(), s.after[0.85]);
		assert.deepEqual(s.restored, []);
	}
	assert.deepEqual([...HOLE_FACTORS], [0.92, FACTOR_LEAST], 'the two there are');
	assert.throws(() => HOLE_FACTORS.push(0.8), TypeError);
});

test('holes: which factors are tried under the one that stands: those of the list that lie 0.02 under it or more', () => {
	// lastsheet.js, THE CONTRACT: "a factor in HOLE_FACTORS under the one that stands by FACTOR_STEP or more". 0.94 - 0.02 is 0.92, and
	// 0.87 - 0.02 is 0.85: both to the last figure, and 0.935 and 0.865 are the half percents under them.
	const cases = [[1, [0.92, 0.85]], [0.96, [0.92, 0.85]], [0.94, [0.92, 0.85]], [0.935, [0.85]], [0.93, [0.85]], [0.92, [0.85]], [0.87, [0.85]], [0.865, []], [0.86, []], [0.85, []]];
	for (const [factor, tried] of cases) {
		const s = holed({ 0.92: [3, 0.4], 0.85: [3, 0.4], [factor]: [3, 0.4] }, { factor });
		const before = asItStands(s);
		assert.equal(s.ask(), null, `under ${factor}`);
		assert.deepEqual(settledWith(s), tried, `under ${factor}`);
		assert.deepEqual([s.said.length, s.spaces().length], tried.length ? [1 + 2 * tried.length, 1] : [0, 0], `under ${factor}: a look at the page that stands and one after each settle, or nothing at all`);
		assertUntouched(s, before, `under ${factor}`);
	}
});

test('holes: each settle starts from where the first one did, with every token its own value times the factor: nothing of the page that stood is there, nor of the try before', () => {
	// lastsheet.js > fewerHoles: "the tokens' own values are read off the page without a factor on it: the one that stands may have one"
	for (const [factor, tried] of [[1, [0.92, 0.85]], [0.96, [0.92, 0.85]], [0.93, [0.85]]]) {
		const s = holed({ [factor]: [3, 0.4], 0.92: [3, 0.4], 0.85: [3] }, { factor });
		assert.equal(s.html.style.cssText, factor === 1 ? '' : tokensAt(factor));
		assert.equal(s.ask().factor, 0.85);
		assert.deepEqual(s.held.atSettle.map(({ tokens }) => tokens), tried.map(tokensAt), `under ${factor}: no calc of a calc`);
		for (const { page } of s.held.atSettle) assert.equal(page.replace(/ style="--pe-gap: [^"]*"/, ''), s.fresh, `under ${factor}`);
		// the factor is a change like any other: the mark takes it back with what the settle wrote
		assert.equal(s.ledger.size, s.mark + WROTE);
		s.ledger.rollback(s.mark);
		assert.deepEqual([s.page() === s.fresh, s.html.getAttribute('style')], [true, null]);
	}
});

test('holes: better is fewer of them on no more sheets: as many is not better, on fewer sheets neither, where the page ends on a sheet that is full enough; on a sheet more none is', () => {
	// (three sheets and two holes stand: what 0.92 comes to, and whether it is kept. 0.85 comes to what stood)
	const cases = [
		[[3, 0.4], true],
		[[2, 0.4], true],
		[[3], true],
		[[3, 0.4, 0.3], false],
		[[2, 0.1, 0.1], false],
		[[3, 0.4, 0.3, 0.3], false],
		[[2, 0.4, 0.3, 0.3], false],
		[[4, 0.4], false],
		[[4], false],
	];
	for (const [milder, kept] of cases) {
		const s = holed({ 1: [3, 0.4, 0.3], 0.92: milder, 0.85: [3, 0.4, 0.3] });
		const before = asItStands(s);
		const answer = s.ask();
		const about = `${milder[0]} sheets, ${milder.length - 1} holes`;
		assert.equal(answer ? answer.factor : null, kept ? 0.92 : null, about);
		if (kept) assert.deepEqual([answer.from, answer.to, answer.holes], [3, milder[0], milder.length - 1], about);
		else assertUntouched(s, before, about);
	}
});

test('holes: what counts is how many are left, not how large they are', () => {
	// lastsheet.js, THE CONTRACT: "Better is: fewer holes left". Two of 0.3 for one of 0.7 is better by that, and the other way round is not.
	assert.equal(holed({ 1: [3, 0.3, 0.3], 0.92: [3, 0.7], 0.85: [3, 0.3, 0.3] }).ask().holes, 1);
	assert.equal(holed({ 1: [3, 0.7], 0.92: [3, 0.3, 0.3], 0.85: [3, 0.7] }).ask(), null);
});

test('holes: with as many of them left a try is kept only where the page that stands ends on a few lines and the try is the better page: on fewer sheets, held to cost less by a quarter of a sheet, with no more left empty by its holes and nothing turned', () => {
	// lastsheet.js, WITH AS MANY HOLES: "so a try that leaves as many of them is kept where it is the better page (WHICH PAGE IS BETTER, held against the page the try is compared with: fewer sheets, cheaper by WORTH or more, and no more left empty by
	// its holes)"; THE CONTRACT: "or as many holes on the better page, where the page the try is held against ends on a few lines". An end counts twice the square of (300 - px) / 250, in sheets: 250 px 0.08, 175 px 0.5, 143.75 px 0.78125, 112.5 px 1.125,
	// 81.25 px 1.53125, 50 px two sheets, and more than 300 px nothing.
	const [turned, one] = [Object.assign([9, 0.4], { turned: [{}] }), [9, 0.4]];
	const cases = [
		// [the page that stands, what 0.92 comes to, whether it is kept, why]
		[endsOn(175, [10, 0.4]), one, true, '9 sheets against 10.5'],
		[endsOn(175, [10, 0.4]), endsOn(112.5, [9, 0.4]), true, '10.125 against 10.5: one end of a few lines for another'],
		[endsOn(175, [10, 0.4]), endsOn(81.25, [9, 0.4]), false, '10.53 against 10.5'],
		[endsOn(143.75, [10, 0.4]), endsOn(81.25, [9, 0.4]), true, '10.53125 against 10.78125: a quarter of a sheet, to the last figure'],
		[endsOn(143.75, [10, 0.4]), endsOn(81.2, [9, 0.4]), false, 'a hair less than a quarter'],
		[endsOn(50, [10, 0.4]), [10, 0.4], false, '10 against 12, and no sheet fewer'],
		// "Of the sheets it saves ONE counts in that"
		[endsOn(175, [10, 0.4]), endsOn(60, [6, 0.4]), false, '6 + 1.8432, and three sheets more for those beyond the first, against 10.5'],
		[endsOn(175, [10, 0.4]), endsOn(175, [6, 0.4]), true, '6 + 0.5 + 3 against 10.5'],
		// "ends on a few lines": at most a quarter of its sheet
		[endsOn(250, [10, 0.4]), one, true, 'a quarter of a sheet is a few lines'],
		[endsOn(251, [10, 0.4]), one, false, 'and more than a quarter is none, though it counts in the price: 9 against 10.08'],
		[[10, 0.4], one, false, 'nor half a sheet'],
		// "no more left empty by its holes": 0.05 of a sheet is no price (HOLES_SLACK)
		[endsOn(175, [10, 0.4]), [9, 0.44], true, '0.04 of a sheet more left empty'],
		[endsOn(175, [10, 0.4]), [9, 0.45], true, '0.05, to the last figure: "but for this much"'],
		[endsOn(175, [10, 0.4]), [9, 0.46], false, '0.06 of a sheet more'],
		[endsOn(175, [10, 0.4, 0.3]), [9, 0.35, 0.35], true, 'two holes for two'],
		[endsOn(175, [10, 0.4, 0.3]), [9, 0.3, 0.3, 0.1], false, 'three for two, and as much left empty'],
		[endsOn(175, [10, 0.4]), turned, false, 'a piece on a landscape sheet'],
	];
	for (const [stands, milder, kept, why] of cases) {
		const s = holed({ 1: stands, 0.92: milder, 0.85: stands });
		const before = asItStands(s);
		const answer = s.ask();
		// (a hole is left either way: 0.85 is tried as well, which comes to what stood)
		assert.deepEqual(s.said, ['spaces at 1', 'settle at 0.92', 'spaces at 0.92', 'settle at 0.85', 'spaces at 0.85'], why);
		const tried = [[0.92, milder], [0.85, stands]].map(([factor, page]) => ({ factor, sheets: page[0], holes: page.length - 1, ...(page === turned ? { turned: 1 } : {}) }));
		assert.deepEqual(s.spaces(), [{ holes: stands.length - 1, sheets: 10, tried, ...(kept ? { kept: 0.92 } : { kept: false, why: 'no page with fewer holes' }) }], why);
		if (!kept) {
			assert.equal(answer, null, why);
			assertUntouched(s, before, why);
			continue;
		}
		assert.deepEqual({ ...answer, run: null }, { run: null, factor: 0.92, from: 10, to: milder[0], holes: stands.length - 1 }, why);
		assertSame(answer.run, s.runs[0.92], why);
		assert.deepEqual([s.page() === s.after[0.92], s.restored], [true, ['of the settle at 0.92']], `${why}: made again from its notes`);
	}
});

test('holes: and a try is held against the best page there is, not against the one that stood: whether that one ends on a few lines, its sheets, its price and what it leaves empty', () => {
	// lastsheet.js, WITH AS MANY HOLES: "held against the page the try is compared with". The prices as above; 100 px count 1.28
	const cases = [
		// [the page that stands, at 0.92, at 0.85, the factor kept, why]
		[endsOn(175, [10, 0.4, 0.3]), endsOn(112.5, [9, 0.4, 0.3]), [8, 0.4, 0.3], 0.85, '10.5, then 10.125, then 8'],
		[endsOn(143.75, [10, 0.4, 0.3]), endsOn(175, [8, 0.4, 0.3]), endsOn(100, [7, 0.4, 0.3]), 0.92, '8.28 is no quarter of a sheet less than 8.5; than the page that stood it is, with two sheets more in its price: 10.28 against 10.78'],
		[endsOn(143.75, [10, 0.4, 0.3]), endsOn(175, [8, 0.4, 0.3]), endsOn(112.5, [7, 0.4, 0.3]), 0.85, '8.125 is'],
		[endsOn(175, [10, 0.4, 0.3]), endsOn(112.5, [9, 0.4, 0.3]), [9, 0.4, 0.3], 0.92, '9 against 10.125, on as many sheets as that one'],
		[[10, 0.4, 0.3], endsOn(175, [10, 0.4]), [9, 0.4], 0.85, 'the page that stood ends on half a sheet, and the one with a hole less on a few lines'],
		[endsOn(175, [10, 0.4, 0.3]), [9, 0.4, 0.3], [8, 0.4, 0.3], 0.92, 'the page that stood ended on a few lines, and this one does not'],
		[endsOn(175, [10, 0.4]), endsOn(112.5, [9, 0.44]), [8, 0.48], 0.85, 'each leaves 0.04 of a sheet more empty than the one before it'],
		// (fewer holes come first, on no more sheets than the page that stood had, whatever the pages cost)
		[endsOn(175, [10, 0.4, 0.3]), endsOn(112.5, [9, 0.4, 0.3]), endsOn(50, [10, 0.4]), 0.85, 'a hole less, on a sheet more than the best page and an end that holds less'],
	];
	for (const [stands, milder, last, kept, why] of cases) {
		const s = holed({ 1: stands, 0.92: milder, 0.85: last });
		const answer = s.ask();
		const page = kept === 0.92 ? milder : last;
		assert.deepEqual({ ...answer, run: null }, { run: null, factor: kept, from: 10, to: page[0], holes: page.length - 1 }, why);
		assertSame(answer.run, s.runs[kept], why);
		assert.deepEqual([s.page() === s.after[kept], s.restored], [true, kept === 0.92 ? ['of the settle at 0.92'] : []], why);
		assert.deepEqual(settledWith(s), [0.92, 0.85], why);
	}
});

test('holes: past a page without a hole that ends on a few lines the smaller factor is tried as well, for that end; the tries stop at one with no end that holds little', () => {
	// lastsheet.js, WITH AS MANY HOLES: "And past a page without a hole that still ends on a few lines, the factors under that page's are tried as well"; THE CONTRACT: "The tries end with a page that has no hole left, none closed by a picture of another block,
	// and no end that holds little". Three sheets and a hole stand, and end on half a sheet
	const cases = [
		// [at 0.92, at 0.85, the factor kept, whether 0.85 is tried, why]
		[endsOn(250, [3]), [2], 0.85, true, 'a quarter of a sheet is a few lines: 3.08 against 2'],
		[endsOn(251, [3]), [2], 0.92, false, 'more than a quarter is not'],
		[endsOn(175, [3]), endsOn(112.5, [2]), 0.85, true, '3.5 against 3.125'],
		[endsOn(175, [3]), endsOn(81.25, [2]), 0.92, true, '3.5 against 3.53'],
		[endsOn(175, [3]), [3], 0.92, true, 'no sheet fewer'],
		[endsOn(175, [3]), [2, 0.3], 0.92, true, 'a hole'],
		[endsOn(175, [3]), Object.assign([2], { turned: [{}] }), 0.92, true, 'a piece on a landscape sheet'],
		[endsOn(175, [3]), NOT_FIRM, 0.92, true, 'a settle that does not end firm'],
	];
	for (const [milder, last, kept, goesOn, why] of cases) {
		const s = holed({ 1: [3, 0.4], 0.92: milder, 0.85: last });
		const answer = s.ask();
		// (nothing is borrowed on that page, so a picture above a block may give for a hole of the next as well)
		assert.deepEqual(s.said.filter((what) => what.startsWith('settle')), ['settle at 0.92', ...(goesOn ? ['settle at 0.85'] : [])], why);
		assert.deepEqual([answer.factor, answer.to, answer.holes, s.page() === s.after[kept], s.restored], [kept, (kept === 0.92 ? milder : last)[0], 0, true, goesOn && kept === 0.92 ? ['of the settle at 0.92'] : []], why);
		const [{ tried, ...step }] = s.spaces();
		assert.deepEqual([step, tried.map(({ factor }) => factor)], [{ holes: 1, sheets: 3, kept }, goesOn ? [0.92, 0.85] : [0.92]], why);
	}
	// a page without a hole that only a picture above a block holds so is held against that picture's rule, whatever it ends on: without such pictures, and a sheet less is better
	const borrows = holed({ 1: [3, 0.4], 0.92: Object.assign(gave([3], 80), { held: 175 }), 0.85: endsOn(81.25, [2]) });
	assert.deepEqual([borrows.ask().factor, borrows.said.filter((what) => what.startsWith('settle'))], [0.85, ['settle at 0.92', 'settle at 0.85, none borrowed']]);
});

test('holes: with a list in columns those tries are of a smaller factor with the list as that page has it: none of a milder factor, and none with another number of columns', () => {
	// lastsheet.js > fewerHoles: "Past a page without a hole a try is made only for an end that holds little: with smaller spaces yet, and the list as that page has it. One column takes more room, and a milder factor gives no sheet."
	const two = [3, 0.4, 0.3];
	const thin = () => endsOn(175, [3]);
	const tries = ['0.92 in 2: 3 sheets, 2 left', '0.85 in 2: 3 sheets, 2 left', '0.92 in 1: 3 sheets, 0 left', '0.85 in 1: 3 sheets, 2 left'];
	const cases = [
		// [name, the page at 0.92 and 0.85 with the columns, with one, the tries, the factor and the columns that stand, whether that page is made again]. A page of one sheet would be the better one wherever it were asked
		['without a hole at 0.92 with the columns: 0.85 with them, and neither with one', thin(), two, [1], [1], ['0.92 in 2: 3 sheets, 0 left', tries[1]], [0.92, 2], true],
		['and that is the better page', thin(), [2], [1], [1], ['0.92 in 2: 3 sheets, 0 left', '0.85 in 2: 2 sheets, 0 left'], [0.85, 2], false],
		['without a hole at 0.85 with the columns: no factor is smaller, and 0.92 with one column is milder', two, thin(), [1], [1], [tries[0], '0.85 in 2: 3 sheets, 0 left'], [0.85, 2], false],
		['nor is it where 0.92 with the columns was better than the page that stood', [3, 0.4], thin(), [1], [1], ['0.92 in 2: 3 sheets, 1 left', '0.85 in 2: 3 sheets, 0 left'], [0.85, 2], false],
		['without a hole at 0.92 in one column: 0.85 in one as well', two, two, thin(), two, tries, [0.92, 1], true],
		['and that is the better page', two, two, thin(), [2], [...tries.slice(0, 3), '0.85 in 1: 2 sheets, 0 left'], [0.85, 1], false],
		['with no end of a few lines the tries stop there', two, two, [3], [1], tries.slice(0, 3), [0.92, 1], false],
	];
	for (const [name, milder, least, milderOne, leastOne, tried, [factor, list], again] of cases) {
		const s = holed({ 1: two, 0.92: milder, 0.85: least, one: { 0.92: milderOne, 0.85: leastOne } }, { set: 2 });
		const answer = s.ask();
		const which = list === 1 ? `${factor}, one column` : factor;
		assert.deepEqual([triesOf(s.spaces()[0]), answer.factor, answer.list, answer.holes], [tried, factor, list, 0], name);
		assert.deepEqual([s.page() === s.after[which], s.restored], [true, again ? [`of the settle at ${which}`] : []], name);
	}
	// (a try that is left out so costs none of those the time buys: on ten sheets with 12000 elements two settles of 100 measures are bought, lastsheet.js > settlesFor, and one column at 0.85 is the third)
	const s = weighing(holed({ 1: [10, 0.4, 0.3], 0.92: NOT_FIRM, 0.85: endsOn(175, [10]), one: { 0.92: [8], 0.85: [8] } }, { set: 2 }), 12000);
	assert.deepEqual([s.ask({ measures: 66 }).list, triesOf(s.spaces()[0])], [2, ['0.92 in 2: not firm', '0.85 in 2: 10 sheets, 0 left']]);
});

test('holes: an earlier part\'s end of a few lines counts as the page\'s own does: for a try with as many holes, and past a page without one', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "The ends are the earlier parts' (holes.js > thinEnds) and the page's own". The page ends on half a sheet, its first part 100 px into its second sheet (1.28 sheets in the price), or on 300, which is no few lines
	const [stands, full, short] = [[[2, 100], [8, 500]], [[2, 300], [8, 500]], [[1, 900], [8, 500]]];
	const asked = (page, at, looks) => {
		const s = chapters({ stands: page, look: ({ factor }) => looks[factor] });
		const { ask, after, spaces } = asker(s, at);
		const answer = ask();
		return [answer && [answer.factor, answer.to], spaces()[0].tried.map(({ factor }) => factor), !answer || s.page() === after[answer.factor]];
	};
	const one = [9, 0.4];
	assert.deepEqual(asked(stands, { 1: [10, 0.4], 0.92: one, 0.85: one }, { 0.92: short, 0.85: short }), [[0.92, 9], [0.92, 0.85], true], '9 against 11.28');
	assert.deepEqual(asked(full, { 1: [10, 0.4], 0.92: one, 0.85: one }, { 0.92: short, 0.85: short }), [null, [0.92, 0.85], true], 'no end of a few lines');
	// without a hole: on, for the part that ends on 100 px, and not for one that ends on 300
	assert.deepEqual(asked(full, { 1: [10, 0.4], 0.92: [10], 0.85: [9] }, { 0.92: stands, 0.85: short }), [[0.85, 9], [0.92, 0.85], true]);
	assert.deepEqual(asked(full, { 1: [10, 0.4], 0.92: [10], 0.85: [9] }, { 0.92: full, 0.85: short }), [[0.92, 10], [0.92], true]);
});

test('holes: a settle that does not end firm is neither looked at nor kept, and the next factor is tried', () => {
	const s = holed({ 1: [3, 0.4], 0.92: NOT_FIRM, 0.85: [3] });
	assert.deepEqual([s.ask().factor, s.said], [0.85, ['spaces at 1', 'settle at 0.92', 'settle at 0.85', 'spaces at 0.85']]);
	const none = holed({ 1: [3, 0.4], 0.92: NOT_FIRM, 0.85: NOT_FIRM });
	const before = asItStands(none);
	assert.equal(none.ask(), null);
	assert.deepEqual(none.said, ['spaces at 1', 'settle at 0.92', 'settle at 0.85']);
	assertUntouched(none, before);
	// (a better page found before it is kept)
	const later = holed({ 1: [3, 0.4, 0.3], 0.92: [3, 0.4], 0.85: NOT_FIRM });
	assert.equal(later.ask().factor, 0.92);
	assert.equal(later.page(), later.after[0.92]);
});

test('holes: a layout that fails ends the tries: at the look at the page that stands, in the steps of a settle, or at the look after them', () => {
	const first = ['spaces at 1', 'settle at 0.92'];
	const cases = [
		['the look at the page that stands', holed({ 1: [3, 0.4], 0.92: [3] }, { failsFrom: 1 }), first.slice(0, 1)],
		['the steps at 0.92', holed({ 1: [3, 0.4], 0.92: FAILED, 0.85: [3] }), first],
		['the look after them', holed({ 1: [3, 0.4], 0.92: [3], 0.85: [3] }, { failsFrom: 2 }), [...first, 'spaces at 0.92']],
		['the steps at 0.85', holed({ 1: [3, 0.4], 0.92: [3, 0.4], 0.85: FAILED }), [...first, 'spaces at 0.92', 'settle at 0.85']],
		['the look after those', holed({ 1: [3, 0.4], 0.92: [3, 0.4], 0.85: [3] }, { failsFrom: 3 }), [...first, 'spaces at 0.92', 'settle at 0.85', 'spaces at 0.85']],
	];
	for (const [name, s, said] of cases) {
		const before = asItStands(s);
		assert.equal(s.ask(), null, name);
		assert.deepEqual([s.said, s.spaces()[0].why], [said, 'a layout failed'], name);
		assertUntouched(s, before, name);
	}
	// (steps that answer nothing at all are steps that failed)
	const nothing = holed({ 1: [3, 0.4], 0.92: [3], 0.85: [3] });
	const before = asItStands(nothing);
	let settles = 0;
	assert.equal(nothing.ask({ settle: () => {
		settles += 1;
		return null;
	} }), null);
	assert.deepEqual([settles, nothing.said, nothing.spaces()[0].why], [1, ['spaces at 1'], 'a layout failed']);
	assertUntouched(nothing, before);
	// a better page found before the layout that failed is kept
	for (const found of [holed({ 1: [3, 0.4, 0.3], 0.92: [3, 0.4], 0.85: FAILED }), holed({ 1: [3, 0.4, 0.3], 0.92: [3, 0.4], 0.85: [3] }, { failsFrom: 3 })]) {
		assert.equal(found.ask().factor, 0.92);
		assert.equal(found.page(), found.after[0.92]);
	}
});

test('holes: the milder page stands unless the stronger leaves fewer still: it is made again from its notes to the letter, and once, with it, what the caller kept of that settle', () => {
	// lastsheet.js, THE CONTRACT: "Equal is not better: the milder page stands"; "a page that is kept after a later one was tried is made
	// again from its notes, and what was kept of it with it". Three sheets and three holes stand, 0.92 comes to two sheets and one.
	const cases = [
		[[2, 0.4], false], // as many
		[[1, 0.1], false], // as many, smaller, and on a sheet less
		[[2, 0.4, 0.3], false],
		[[3, 0.4, 0.3, 0.3], false],
		[[4], false], // none, on a sheet more than the page that stood
		[[3], true], // none, on as many as that had: a sheet more than at 0.92 is no matter
		[[2], true],
	];
	for (const [last, stronger] of cases) {
		const s = holed({ 1: [3, 0.4, 0.3, 0.3], 0.92: [2, 0.4], 0.85: last });
		const answer = s.ask();
		const about = `${last[0]} sheets, ${last.length - 1} holes at 0.85`;
		const kept = stronger ? 0.85 : 0.92;
		assert.deepEqual({ ...answer, run: null }, { run: null, factor: kept, from: 3, to: stronger ? last[0] : 2, holes: stronger ? 0 : 1 }, about);
		assertSame(answer.run, s.runs[kept], about);
		assert.equal(s.page(), s.after[kept], about);
		assert.deepEqual(s.said, ['spaces at 1', 'settle at 0.92', 'spaces at 0.92', 'settle at 0.85', 'spaces at 0.85'], `${about}: nothing is settled or measured to make a page again`);
		assert.deepEqual(s.restored, stronger ? [] : ['of the settle at 0.92'], about);
		assert.equal(s.ledger.size, s.mark + WROTE, `${about}: change for change`);
	}
	// (a caller that keeps nothing beside the page: it is made again all the same)
	const alone = holed({ 1: [3, 0.4, 0.3], 0.92: [3, 0.4], 0.85: [3, 0.4] });
	assert.equal(alone.ask({ stood: undefined, restore: undefined }).factor, 0.92);
	assert.equal(alone.page(), alone.after[0.92]);
});

test('holes: nothing better, and the page that stood is there again to the letter, its ledger as large as before; what the caller kept of it is the caller\'s to put back', () => {
	const s = holed({ 1: [3, 0.4, 0.3], 0.92: [3, 0.4, 0.3], 0.85: [4, 0.4] });
	const before = asItStands(s);
	const notes = s.ledger.since(s.mark).length;
	assert.equal(s.ask(), null);
	assert.deepEqual(s.said, ['spaces at 1', 'settle at 0.92', 'spaces at 0.92', 'settle at 0.85', 'spaces at 0.85'], 'and nothing is measured to put it back');
	assertUntouched(s, before);
	assert.equal(s.html.getAttribute('style'), null, 'no token is left on the root');
	assert.equal(s.ledger.since(s.mark).length, notes, 'its notes stand for the next count');
	assert.deepEqual(s.restored, [], 'settle.js has it back where null is answered');
});

test('holes: after a last sheet that the spaces saved: the page lastSheet() left is settled afresh at 0.85, once, or has its own factor again, once', () => {
	// (the two steps one after the other, as settle.js asks them. Three sheets, a hole of 0.4 on the second; from 0.93 down two, and the hole
	// is there still: as large as before, it does not count against the sheet)
	for (const [at, factor] of [[[2, 0.4], null], [[2], 0.85]]) {
		const s = stage({ ends: savedFrom(0.93) });
		const saved = s.run({ first: runOf(0.4), next: runOf(0.4) });
		assert.deepEqual([saved.factor, saved.to, s.html.style.cssText], [0.93, 2, tokensAt(0.93)]);
		const before = asItStands(s);
		s.said.length = 0;
		const { ask, after, spaces } = asker(s, { 0.93: [2, 0.4], 0.85: at }, { factor: saved.factor });
		const answer = ask({ run: saved.run });
		assert.deepEqual(s.said, ['spaces at 0.93', 'settle at 0.85', 'spaces at 0.85'], '0.92 is too near to 0.93 to be worth a settle');
		assert.equal(s.held.atSettle.at(-1).tokens, tokensAt(0.85));
		assert.equal(answer ? answer.factor : null, factor);
		assert.equal(spaces()[0].sheets, 2, 'held against the page the last sheet was saved on, not the one before');
		if (answer) assert.deepEqual([s.page() === after[0.85], s.html.style.cssText], [true, tokensAt(0.85)]);
		else {
			assertUntouched(s, before);
			assert.equal(s.html.style.cssText, tokensAt(0.93));
		}
	}
});

test('holes: a list that an asking of this settle set in columns stands so in the page handed to every settle, in the page that is kept, and in the one that is made again, but for the tries with it in one column, which come after those; where the page that stood cannot be made again, the list goes with it', () => {
	// lastsheet.js > fewerHoles, THE LIST IN THE TRIES: "The list of addresses that the last sheet's asking set in columns stands so in a try: the page a try is held against has it so"; "So the factors whose page with the list in
	// columns is no better are settled once more with the list in one column, as far as the time buys settles (settlesFor). Every factor with the columns first"
	const [none, one, two] = [[3], [3, 0.4], [3, 0.4, 0.3]];
	const cases = [
		// [how it ends, what the page comes to at 0.92 and at 0.85 whatever its list, the tries in their order (set: with the list in its columns), the page that stands: of that try, or as it stood (null)]
		['kept at the first factor', none, none, [[0.92, 'set']], 0],
		// (0.85 with the columns was the best there was when it was tried, and is not tried again)
		['kept at the second, after 0.92 once more in one column: made again from its notes', two, one, [[0.92, 'set'], [0.85, 'set'], [0.92, 1]], 1],
		['kept at the first, after the second with the columns and without: made again from its notes', one, one, [[0.92, 'set'], [0.85, 'set'], [0.85, 1]], 0],
		['nothing better: the page that stood is made again', two, two, [[0.92, 'set'], [0.85, 'set'], [0.92, 1], [0.85, 1]], null],
	];
	// (a list in two columns on a page whose spaces are its own, one in three where the spaces had saved an earlier part's end)
	for (const [factor, set] of [[1, 2], [0.96, 3]]) {
		for (const [name, milder, last, tried, stands] of cases) {
			const s = holed({ [factor]: two, 0.92: milder, 0.85: last }, { factor, set });
			const before = asItStands(s);
			const about = `${name}, under ${factor}`;
			const answer = s.ask();
			const kept = stands === null ? null : tried[stands][0];
			assert.deepEqual(answer && [answer.factor, answer.list], kept && [kept, set], about);
			assert.deepEqual(s.held.atSettle.map(({ page, tokens }) => [bare(page), tokens]), tried.map(([at, columns]) => [columns === 1 ? s.fresh : freshIn(s, set), tokensAt(at)]), `${about}: the page of the settle's start with the factor and the list, and nothing else`);
			assert.deepEqual(s.said.filter((what) => what.startsWith('spaces')), [[factor, 'set'], ...tried].map(([at, columns]) => `spaces at ${at}${columns === 1 ? '' : `, list in ${set}`}`), about);
			assert.equal(s.list.getAttribute('data-pe-end-cols'), String(set), about);
			if (answer) assert.deepEqual([s.page() === s.after[kept], s.ledger.size], [true, s.mark + WROTE + 1], `${about}: what the settle left, and one change more, the list's`);
			else assertUntouched(s, before, about);
			// taken back to the settle's start the list says again what it may stand in, and no more
			s.ledger.rollback(s.mark);
			assert.equal(s.page(), s.fresh, about);
		}
		// (never seen: the page that stood cannot be made again. It is settled once more as it was first, its list in one column)
		const s = holed({ [factor]: two, 0.92: two, 0.85: two, 1: two }, { factor, set });
		s.ctx.ledger = halfRedo(s, 1);
		assert.equal(s.ask().factor, 1);
		assert.deepEqual([settledWith(s), s.held.atSettle[4].page === s.fresh, s.list.hasAttribute('data-pe-end-cols')], [[0.92, 0.85, 0.92, 0.85, 1], true, false]);
	}
	// a list that its own maker set in columns is written by no try, nor is one that stands in one column; and no factor is tried twice then, and nothing said of a list
	for (const [list, columns] of [[{ may: null, columns: 2 }, '2'], [{ may: 2 }, null]]) {
		const s = holed({ 1: two, 0.92: two, 0.85: one }, { list });
		const written = [];
		s.ctx.ledger = Object.create(s.ledger, { attr: { value: (el, name, value) => {
			if (el === s.list) written.push([name, value]);
			return s.ledger.attr(el, name, value);
		} } });
		const { run, ...answer } = s.ask();
		assert.deepEqual(answer, { factor: 0.85, from: 3, to: 3, holes: 1 });
		assert.deepEqual([written, s.list.getAttribute('data-pe-end-cols')], [[], columns]);
		assert.deepEqual(s.spaces(), [{ holes: 2, sheets: 3, tried: [{ factor: 0.92, sheets: 3, holes: 2 }, { factor: 0.85, sheets: 3, holes: 1 }], kept: 0.85 }]);
	}
});

/** The tries of a page of holed() whose list an asking had set in columns, as the step 'spaces' told them: '0.92 in 2: 3 sheets, 1 left'. */
const triesOf = ({ tried }) => tried.map(({ factor, list, sheets, holes, firm, turned }) => `${factor} in ${list}: ${firm === false ? 'not firm' : `${sheets} sheets, ${holes} left${turned ? `, ${turned} turned` : ''}`}`);

test('holes: every factor is tried with the list in the columns an asking had set it in, then in one column those whose page so was no better: the first page without a hole ends the tries, and the step and the answer say how many columns the list stands in', () => {
	// lastsheet.js > fewerHoles, THE LIST IN THE TRIES: "But the columns can be what makes the hole (...). So the factors whose page with the list in columns is no better are settled once more with the list in one column, (...) Every factor with
	// the columns first: that is the page the last sheet was saved on, and one a picture may then save a further sheet of."
	const [none, one, two] = [[3], [3, 0.4], [3, 0.4, 0.3]];
	const cases = [
		// [name, the page at 0.92 and 0.85 with the columns, with one, the tries, the factor and the columns that stand, the page: a try that stands as its settle left it, or one made again from its notes]
		['the columns do', none, none, two, two, ['0.92 in 2: 3 sheets, 0 left'], [0.92, 2]],
		['one column does what the columns do not', two, two, none, none, ['0.92 in 2: 3 sheets, 2 left', '0.85 in 2: 3 sheets, 2 left', '0.92 in 1: 3 sheets, 0 left'], [0.92, 1]],
		['and the least factor with the columns is asked before it', two, none, none, none, ['0.92 in 2: 3 sheets, 2 left', '0.85 in 2: 3 sheets, 0 left'], [0.85, 2]],
		['at the least factor alone', two, two, two, none, ['0.92 in 2: 3 sheets, 2 left', '0.85 in 2: 3 sheets, 2 left', '0.92 in 1: 3 sheets, 2 left', '0.85 in 1: 3 sheets, 0 left'], [0.85, 1]],
		// (with the columns 0.92 left fewer than there were: one column is not asked at it, and is at 0.85, whose page was no better than that)
		['one column at the factor the columns were no better at', one, one, none, none, ['0.92 in 2: 3 sheets, 1 left', '0.85 in 2: 3 sheets, 1 left', '0.85 in 1: 3 sheets, 0 left'], [0.85, 1]],
		['nor where it is no better either', one, two, none, two, ['0.92 in 2: 3 sheets, 1 left', '0.85 in 2: 3 sheets, 2 left', '0.85 in 1: 3 sheets, 2 left'], [0.92, 2], 'made again'],
		['both better, each than the one before', [3, 0.4, 0.3], [3, 0.4], none, none, ['0.92 in 2: 3 sheets, 2 left', '0.85 in 2: 3 sheets, 1 left', '0.92 in 1: 3 sheets, 0 left'], [0.92, 1]],
		// (fewer holes on no more sheets than the page that stood, with the columns or without: a sheet more is no better page)
		['a sheet longer in one column', two, two, [4], [4], ['0.92 in 2: 3 sheets, 2 left', '0.85 in 2: 3 sheets, 2 left', '0.92 in 1: 4 sheets, 0 left', '0.85 in 1: 4 sheets, 0 left'], null],
		['the milder in one column, after the least one was tried so', two, two, one, two, ['0.92 in 2: 3 sheets, 2 left', '0.85 in 2: 3 sheets, 2 left', '0.92 in 1: 3 sheets, 1 left', '0.85 in 1: 3 sheets, 2 left'], [0.92, 1], 'made again'],
		// a try that does not end firm is a try like any other; what turns a piece is no better page
		['not firm with the columns', NOT_FIRM, NOT_FIRM, none, two, ['0.92 in 2: not firm', '0.85 in 2: not firm', '0.92 in 1: 3 sheets, 0 left'], [0.92, 1]],
		['a piece turned with the columns', Object.assign([3], { turned: [{}] }), two, none, two, ['0.92 in 2: 3 sheets, 0 left, 1 turned', '0.85 in 2: 3 sheets, 2 left', '0.92 in 1: 3 sheets, 0 left'], [0.92, 1]],
	];
	for (const [name, milder, least, milderOne, leastOne, tried, stands, again = null] of cases) {
		const s = holed({ 1: two, 0.92: milder, 0.85: least, one: { 0.92: milderOne, 0.85: leastOne } }, { set: 2 });
		const before = asItStands(s);
		const answer = s.ask();
		const [step] = s.spaces();
		assert.deepEqual(triesOf(step), tried, name);
		if (!stands) {
			assert.deepEqual([answer, step.kept, 'list' in step], [null, false, false], name);
			assertUntouched(s, before, name);
			continue;
		}
		const [factor, list] = stands;
		const which = list === 1 ? `${factor}, one column` : factor;
		assert.deepEqual([answer.factor, answer.list, step.kept, step.list], [factor, list, factor, list], name);
		assertSame(answer.run, s.runs[which], name);
		assert.equal(s.page(), s.after[which], `${name}: the page is that of the settle it answers, to the letter`);
		assert.equal(s.list.getAttribute('data-pe-end-cols'), list === 1 ? null : '2', name);
		assert.equal(s.ledger.size, s.mark + WROTE + (list === 1 ? 0 : 1), name);
		assert.deepEqual(s.restored, again ? [`of the settle at ${which}`] : [], name);
	}
	// where a picture above a block had given for a hole, and none is left, the tries go the same way: without such pictures
	const picture = holed({ 1: gave([3], 80), 0.92: one, 0.85: one, one: { 0.92: [2] } }, { set: 2 });
	assert.deepEqual([picture.ask().list, triesOf(picture.spaces()[0])], [1, ['0.92 in 2: 3 sheets, 1 left', '0.85 in 2: 3 sheets, 1 left', '0.92 in 1: 2 sheets, 0 left']]);
	assert.deepEqual(picture.said.filter((what) => what.startsWith('settle')), ['settle at 0.92, list in 2, none borrowed', 'settle at 0.85, list in 2, none borrowed', 'settle at 0.92, none borrowed']);
	// (and past a page without a hole that such a picture gave for: that is not the end of the tries, whatever the last sheet holds. One column at 0.85, whose page with the columns was no better, does without the picture)
	const past = holed({ 1: two, 0.92: gave([3], 80), 0.85: one, one: { 0.92: [2], 0.85: [3] } }, { set: 2 });
	assert.deepEqual([past.ask().list, triesOf(past.spaces()[0]), past.spaces()[0].kept], [1, ['0.92 in 2: 3 sheets, 0 left', '0.85 in 2: 3 sheets, 1 left', '0.85 in 1: 3 sheets, 0 left'], 0.85]);
	assert.deepEqual(past.said.filter((what) => what.startsWith('settle')), ['settle at 0.92, list in 2', 'settle at 0.85, list in 2, none borrowed', 'settle at 0.85, none borrowed']);
});

test('holes: the tries with the list in one column are bought of the same time, after every factor it buys was tried with the columns: one settle, two, three or all four', () => {
	// lastsheet.js > fewerHoles: "the factors whose page with the list in columns is no better are settled once more with the list in one column, as far as the time buys settles (settlesFor)". On ten sheets with 12000 elements a measure costs 12 ms:
	// 2400 ms buy one settle of 200 measures (2400) or of 101 (1212: 1.98), two of 100 (1200) or of 67 (804: 2.99), three of 66 (792: 3.03) or of 51 (612: 3.92), four of 50 (600)
	const all = ['0.92 in 2: 10 sheets, 2 left', '0.85 in 2: 10 sheets, 2 left', '0.92 in 1: 10 sheets, 2 left', '0.85 in 1: 10 sheets, 2 left'];
	const two = [10, 0.4, 0.3];
	for (const [measures, buys] of [[5000, 1], [200, 1], [101, 1], [100, 2], [67, 2], [66, 3], [51, 3], [50, 4], [10, 4], [undefined, 4]]) {
		const s = weighing(holed({ 1: two, 0.92: two, 0.85: two }, { set: 2 }), 12000);
		const before = asItStands(s);
		assert.equal(s.ask(measures === undefined ? {} : { measures }), null);
		const [step] = s.spaces();
		assert.deepEqual(triesOf(step), all.slice(0, buys), `${measures} measures`);
		// (what is said to be left out is a factor: the least one, where the time buys one settle)
		assert.deepEqual([step.untried, step.cost], buys === 1 ? [[0.85], measures * 12] : [undefined, undefined], `${measures} measures`);
		assertUntouched(s, before);
	}
	// a factor that is passed over costs nothing: with the columns 0.92 was better than the page that stood, and the third settle is 0.85's with one column
	const s = weighing(holed({ 1: two, 0.92: [10, 0.4], 0.85: two, one: { 0.85: [10] } }, { set: 2 }), 12000);
	assert.deepEqual([s.ask({ measures: 66 }).factor, triesOf(s.spaces()[0])], [0.85, ['0.92 in 2: 10 sheets, 1 left', '0.85 in 2: 10 sheets, 2 left', '0.85 in 1: 10 sheets, 0 left']]);
	// and a try that does not end firm costs one like any other
	const loose = weighing(holed({ 1: two, 0.92: NOT_FIRM, 0.85: NOT_FIRM, one: { 0.92: two, 0.85: [10] } }, { set: 2 }), 12000);
	assert.deepEqual([loose.ask({ measures: 66 }), triesOf(loose.spaces()[0])], [null, ['0.92 in 2: not firm', '0.85 in 2: not firm', '0.92 in 1: 10 sheets, 2 left']]);
	// under a page whose spaces stand at 0.96 or at 0.92 the tries are those of the factors under it
	const under = holed({ 0.92: two, 0.85: two, one: { 0.85: [10] } }, { set: 2, factor: 0.92 });
	assert.deepEqual([under.ask().list, triesOf(under.spaces()[0])], [1, ['0.85 in 2: 10 sheets, 2 left', '0.85 in 1: 10 sheets, 0 left']]);
});

test('what a settle is reckoned to cost: for every measure 3 ms, a tenth for every sheet, and one for every 1500 elements', () => {
	// lastsheet.js > MEASURE_ELEMENTS: "17 ms a measure on 62 sheets with 13 000 elements, 21 on 14 sheets with 30 000, 12 on 21 sheets with 9 600, 6 on
	// 22 sheets with 4 000, 3 on 2 sheets with 230". What the sum gives for them, by hand:
	const fitted = [
		[62, 13000, 17, 3 + 6.2 + 26 / 3], // 17.87
		[14, 30000, 21, 3 + 1.4 + 20], // 24.4
		[21, 9600, 12, 3 + 2.1 + 6.4], // 11.5
		[22, 4000, 6, 3 + 2.2 + 8 / 3], // 7.87
		[2, 230, 3, 3 + 0.2 + 23 / 150], // 3.35
	];
	for (const [sheets, elements, measured, one] of fitted) {
		const about = `${sheets} sheets, ${elements} elements`;
		for (const measures of [1, 2, 7, 60]) assert.ok(Math.abs(settleCost(measures, elements, sheets) - measures * one) < 1e-9, `${about}, ${measures} measures: ${settleCost(measures, elements, sheets)}`);
		assert.ok(one > measured * 0.9 && one < measured * 1.35, `${about}: ${one} reckoned for ${measured} measured`);
	}
});

test('what a settle is reckoned to cost, whatever is given: a page of nothing costs its measures, no measure costs nothing, and nothing counts as less than none', () => {
	assert.equal(settleCost(1, 0, 0), 3);
	assert.equal(settleCost(5, 0, 0), 15);
	assert.equal(settleCost(1, 1500, 0), 4);
	assert.equal(settleCost(1, 0, 10), 4);
	assert.equal(settleCost(2, 3000, 20), 14);
	// (what is not there, not a number or under nothing counts as none of it)
	for (const none of [0, -0, -1, -1e9, Number.NaN, undefined, null]) {
		assert.equal(settleCost(none, 13000, 62), 0, `${none} measures`);
		assert.equal(settleCost(10, none, 10), 40, `${none} elements`);
		assert.equal(settleCost(10, 1500, none), 40, `${none} sheets`);
		assert.equal(settleCost(none, none, none), 0);
	}
	assert.equal(settleCost(), 0);
	// (the same sum every time it is asked)
	assert.equal(settleCost(37, 8123, 19), settleCost(37, 8123, 19));
});

test('how many factors a cost lets through: as many as 2400 ms buy, to the ms, never none and never more than there are', () => {
	assert.equal(HOLE_TIME, 2400);
	const cases = [[0, 2], [1, 2], [1199, 2], [1200, 2], [1201, 1], [2399, 1], [2400, 1], [2401, 1], [1e9, 1], [Infinity, 1], [1200.0001, 1], [0.0001, 2]];
	for (const [cost, factors] of cases) assert.equal(factorsFor(cost), factors, `${cost} ms`);
	// (a cost that is none, or no number: nothing is known against the tries)
	for (const none of [Number.NaN, undefined, null, -1, -1e9, -0]) assert.equal(factorsFor(none), HOLE_FACTORS.length, String(none));
	assert.equal(factorsFor(), HOLE_FACTORS.length);
	let last = HOLE_FACTORS.length;
	for (let cost = 0; cost <= 5000; cost += 1) {
		const factors = factorsFor(cost);
		assert.ok(Number.isInteger(factors) && factors >= 1 && factors <= last, `${cost} ms: ${factors} after ${last}`);
		assert.ok(factors === 1 || factors * cost <= HOLE_TIME, `${cost} ms: ${factors} tries`);
		last = factors;
	}
});

/** What the step says of a page too heavy for every factor: those left out, and the ms one settle of it is reckoned to cost. */
const HEAVY = (cost) => ({ untried: [0.85], cost });

test('holes: how many factors are tried is reckoned from the page: its measures, its elements and its sheets, one of any more than 2400 ms buy leaves 0.85 untried; the first is always made', () => {
	// lastsheet.js, HOLES THAT NOTHING CLOSED: "it is asked (...) at as many factors as HOLE_TIME buys at what a settle of the page is reckoned
	// to cost (settleCost), one at least". On 10 sheets with 12000 elements a measure costs 3 + 1 + 8 = 12 ms, and a hundred of them 1200:
	// two settles of that are 2400.
	const cases = [
		[{ measures: 100 }, 12000, 10, null],
		[{ measures: 99 }, 12000, 10, null],
		[{ measures: 101 }, 12000, 10, 1212],
		[{ measures: 100 }, 12015, 10, 1201],
		[{ measures: 100 }, 12001, 10, 1200], // 1200.07, in whole ms
		[{ measures: 100 }, 12000, 11, 1210],
		[{ measures: 100 }, 12000, 9, null],
		[{ measures: 200 }, 12000, 10, 2400],
		[{ measures: 201 }, 12000, 10, 2412],
		[{ measures: 5000 }, 40000, 10, 153333], // (one factor, whatever it costs)
		[{ measures: 39 }, 40000, 10, null], // 30.67 ms a measure: 1196
		[{ measures: 40 }, 40000, 10, 1227],
		[{ measures: 0 }, 40000, 10, null],
		[{}, 40000, 10, null], // "without it every factor is tried"
	];
	for (const [how, elements, sheets, cost] of cases) {
		const about = `${JSON.stringify(how)}, ${elements} elements, ${sheets} sheets`;
		const tried = cost === null ? [0.92, 0.85] : [0.92];
		// (0.85 leaves no hole, so it is kept where it is tried; where it is not, the page at 0.92 stands as its settle left it)
		const s = weighing(holed({ 1: [sheets, 0.4, 0.3], 0.92: [sheets, 0.4], 0.85: [sheets] }), elements);
		assert.equal(s.ask(how).factor, tried.at(-1), about);
		assert.deepEqual([settledWith(s), s.restored], [tried, []], about);
		assert.equal(s.page(), s.after[tried.at(-1)], about);
		const comes = [{ factor: 0.92, sheets, holes: 1 }, { factor: 0.85, sheets, holes: 0 }];
		assert.deepEqual(s.spaces(), [{ holes: 2, sheets, ...(cost === null ? {} : HEAVY(cost)), tried: comes.slice(0, tried.length), kept: tried.at(-1) }], about);
		// a first try in vain on a page that heavy is the only one, and the page is put back
		const vain = weighing(holed({ 1: [sheets, 0.4], 0.92: [sheets, 0.4], 0.85: [sheets, 0.4] }), elements);
		const before = asItStands(vain);
		assert.equal(vain.ask(how), null, about);
		assert.deepEqual(settledWith(vain), tried, about);
		assertUntouched(vain, before, about);
		const [step] = vain.spaces();
		assert.deepEqual([step.untried, step.cost, step.kept, step.why], [...(cost === null ? [undefined, undefined] : [[0.85], cost]), false, 'no page with fewer holes'], about);
	}
});

test('holes: the sheets the cost is reckoned with are those of the page that stands, not of a try', () => {
	// (100 measures of 12000 elements: 1200 ms on ten sheets, 1210 on eleven)
	const [light, heavy] = [[10, 11], [11, 10]].map(([stands, tries]) => {
		const s = weighing(holed({ 1: [stands, 0.4, 0.3], 0.92: [tries, 0.4], 0.85: [stands] }), 12000);
		s.ask({ measures: 100 });
		return s;
	});
	assert.deepEqual([settledWith(light), settledWith(heavy)], [[0.92, 0.85], [0.92]]);
	assert.deepEqual([light.spaces()[0].cost, heavy.spaces()[0].cost], [undefined, 1210]);
});

test('holes: the one factor under a last sheet that the spaces saved is tried however heavy the page is, and nothing is said to be untried', () => {
	// lastsheet.js, HOLES THAT NOTHING CLOSED: "one at least"
	for (const factor of [0.935, 0.92, 0.87]) {
		const s = weighing(holed({ 0.85: [3], [factor]: [3, 0.4] }, { factor }), 40000);
		assert.equal(s.ask({ measures: 5000 }).factor, 0.85, `under ${factor}`);
		assert.deepEqual(s.spaces(), [{ holes: 1, sheets: 3, tried: [{ factor: 0.85, sheets: 3, holes: 0 }], kept: 0.85 }], `under ${factor}`);
	}
	// (where both lie under it, the milder is the one)
	const both = weighing(holed({ 0.96: [3, 0.4], 0.92: [3], 0.85: [3] }, { factor: 0.96 }), 40000);
	assert.equal(both.ask({ measures: 5000 }).factor, 0.92);
	// 5000 times 3 + 0.3 + 26.67 ms
	assert.deepEqual(both.spaces(), [{ holes: 1, sheets: 3, ...HEAVY(149833), tried: [{ factor: 0.92, sheets: 3, holes: 0 }], kept: 0.92 }]);
});

test('holes: a try that does not end firm is a try like any other: on a page that heavy it is the only one', () => {
	// lastsheet.js, THE CONTRACT: "A try that does not end firm is a try like any other: it is not kept, and the next factor is tried where there is one."
	for (const [measures, tried, says] of [[100, [0.92, 0.85], {}], [101, [0.92], HEAVY(1212)]]) {
		const s = weighing(holed({ 1: [10, 0.4], 0.92: NOT_FIRM, 0.85: [10] }), 12000);
		const before = asItStands(s);
		const answer = s.ask({ measures });
		assert.deepEqual([answer && answer.factor, settledWith(s)], [tried.length > 1 ? 0.85 : null, tried]);
		const [first, second] = [{ factor: 0.92, firm: false }, { factor: 0.85, sheets: 10, holes: 0 }];
		assert.deepEqual(s.spaces(), [{ holes: 1, sheets: 10, ...says, ...(tried.length > 1 ? { tried: [first, second], kept: 0.85 } : { tried: [first], kept: false, why: 'no page with fewer holes' }) }]);
		if (!answer) assertUntouched(s, before);
	}
});

/** Runs `run` with Date.now() and the window's performance.now() as `now` gives them (null: a window without a clock). */
function underClock(s, now, run) {
	const { now: own } = Date;
	if (now === null) s.ctx.win = Object.create(s.win, { performance: { value: undefined } });
	else [s.win.performance.now, Date.now] = [now, now];
	try {
		return run();
	} finally {
		Date.now = own;
	}
}

test('holes: no clock decides: with the clocks an hour on at every reading, running backwards, standing still or not there, the same factors are tried, the same page is kept and the same is said', () => {
	// lastsheet.js, HOLES THAT NOTHING CLOSED: "never read off a clock: the same page must be the same page on a quick machine and a slow one"
	const HOUR = 3600000;
	const running = (step) => {
		let at = 1e12;
		return () => (at += step);
	};
	const pages = {
		'light, both in vain': [{ 1: [10, 0.4], 0.92: [10, 0.4], 0.85: [10, 0.4] }, 100],
		'light, the second kept': [{ 1: [10, 0.4, 0.3], 0.92: [10, 0.4], 0.85: [10] }, 100],
		'light, the first kept after the second': [{ 1: [10, 0.4, 0.3], 0.92: [10, 0.4], 0.85: [10, 0.4] }, 100],
		'light, the first not firm': [{ 1: [10, 0.4], 0.92: NOT_FIRM, 0.85: [10] }, 100],
		'heavy, the first in vain': [{ 1: [10, 0.4], 0.92: [10, 0.4], 0.85: [10] }, 101],
		'heavy, the first kept': [{ 1: [10, 0.4, 0.3], 0.92: [10, 0.4], 0.85: [10] }, 101],
	};
	for (const [name, [at, measures]] of Object.entries(pages)) {
		const outcomes = [() => 5000, running(HOUR), running(-HOUR), running(0.001), null].map((now) => {
			const s = weighing(holed(at), 12000);
			const answer = underClock(s, now, () => s.ask({ measures }));
			return { answer: answer && { ...answer, run: null }, page: s.page(), size: s.ledger.size, said: s.said, spaces: s.spaces(), restored: s.restored };
		});
		assert.equal(outcomes[0].said.filter((what) => what.startsWith('settle')).length, measures > 100 ? 1 : 2, name);
		for (const other of outcomes.slice(1)) assert.deepEqual(other, outcomes[0], name);
	}
});

test('holes: a better page that cannot be made again after a later try is let go: the page that stood is there, to the letter, and nothing of either try', () => {
	// (never seen: the notes name nodes that stand. The redo stops at its fifth change here, and what it made by then has to go as well)
	const s = holed({ 1: [3, 0.4, 0.3], 0.92: [3, 0.4], 0.85: [3, 0.4] });
	const before = asItStands(s);
	s.ctx.ledger = halfRedo(s, 1);
	assert.equal(s.ask(), null);
	assertUntouched(s, before);
	assert.deepEqual([s.restored, s.spaces()[0].kept], [[], false], 'what was kept beside it goes with it');
	assert.equal(s.said.length, 5, 'and nothing is settled for it');
});

test('holes: a page that stood and cannot be made again is settled once more from where the settle started, without a factor', () => {
	// (as lastSheet() does. With a better page that could not be made again before it, or none)
	for (const [milder, times] of [[[3, 0.4, 0.3], 1], [[3, 0.4], 2]]) {
		for (const factor of [1, 0.96]) {
			const s = holed({ 1: [3, 0.4, 0.3], 0.96: [3, 0.4, 0.3], 0.92: milder, 0.85: [3, 0.4, 0.3] }, { factor });
			s.ctx.ledger = halfRedo(s, times);
			const answer = s.ask();
			assert.deepEqual(settledWith(s), [0.92, 0.85, 1]);
			assert.equal(s.held.atSettle[2].page, s.fresh, 'nothing of the half that was made again, and no token');
			assertSame(answer.run, s.runs[1]);
			assert.deepEqual({ ...answer, run: null }, { run: null, factor: 1, from: 3, to: 3, holes: 2 });
			assert.equal(s.page(), s.after[1]);
			assert.deepEqual([s.spaces()[0].kept, s.spaces()[0].why, s.restored], [false, 'the settle that stood could not be made again', []]);
		}
	}
});

test('holes: a better page whose changes were not all noted is not kept: no later try could be taken back to it, and no later count could make it again', () => {
	const s = holed({ 1: [3, 0.4], 0.92: [3], 0.85: [3] });
	const before = asItStands(s);
	let asked = 0;
	s.ctx.ledger = Object.create(s.ledger, { since: { value: (mark) => ((asked += 1) === 1 ? s.ledger.since(mark) : null) } });
	assert.equal(s.ask(), null);
	assert.deepEqual([asked, settledWith(s)], [3, [0.92, 0.85]]);
	assertUntouched(s, before);
});

// ---------------------------------------------------------------- no new bare end, in the tries against holes

/** What became of the try at 0.92 against holes, 0.85 leaving the page as it stood: what the step says of it, and whether its page is kept. */
function tryOf(stands, milder, how = {}) {
	const s = holed({ 1: stands, 0.92: milder, 0.85: stands });
	const before = asItStands(s);
	const answer = s.ask(how);
	if (!answer) assertUntouched(s, before);
	else assert.deepEqual([answer.factor, answer.to], [0.92, milder[0]]);
	return [s.spaces()[0].tried[0], answer !== null];
}

test('holes: a try with as many of them and a new bare end is no better page, however little it is held to cost, and tells how many bare ends it has', () => {
	// lastsheet.js, NO NEW BARE END: "is never the better one for a sheet, nor in the tries against holes"; "the try tells how many it has (`bare`) and is no better page"; THE CONTRACT: "With as many holes, never a page with a new bare end"
	const row = (more = {}) => ({ factor: 0.92, sheets: 9, holes: 1, ...more });
	// 100 px count 1.28 of a sheet: 11.28 stand, and 9 + 2 are left, cheaper by a quarter; 9 + 1.984 at 51 px
	assert.deepEqual([50, 50.1].map((px) => tryOf(endsOn(100, [10, 0.4]), endsOn(px, [9, 0.4]))), [[row({ bare: 1 }), false], [row(), true]]);
	// "A bare end in the place of one that was as good as bare ... is taken": 80 px, 1.5488
	assert.deepEqual([80, 80.1].map((px) => tryOf(endsOn(px, [10, 0.4]), endsOn(50, [9, 0.4]))), [[row(), true], [row({ bare: 1 }), false]]);
	// (more holes are no better page for that alone, and it is told all the same)
	assert.deepEqual(tryOf(endsOn(100, [10, 0.4]), endsOn(20, [9, 0.4, 0.3])), [row({ holes: 2, bare: 1 }), false]);
	assert.deepEqual(tryOf([10, 0.4], endsOn(20, [9, 0.4])), [row({ bare: 1 }), false], 'the page that stands ends on half a sheet');
});

test('holes: a try that leaves one fewer is kept with a new bare end, and says nothing of it: the last sheet of the page that is kept is asked about next', () => {
	// lastsheet.js, NO NEW BARE END: "Only a hole CLOSED is kept with such an end (fewerHoles: the hole is the worse of the two, and the last sheet of the page that is kept is asked about next, which may bring the lines back)."; "A try that leaves a hole fewer is kept with such an end"
	// (that next asking is settle.js's: such pages, made again from first to last, are in told-again.test.mjs, the one of two pictures, and in settle-again-holes.test.mjs, the page kept for its hole with a line alone)
	for (const stands of [[10, 0.4], endsOn(100, [10, 0.4]), endsOn(80.1, [10, 0.4])]) {
		assert.deepEqual(tryOf(stands, endsOn(20, [10])), [{ factor: 0.92, sheets: 10, holes: 0 }, true]);
		assert.deepEqual(tryOf(stands, endsOn(50, [9])), [{ factor: 0.92, sheets: 9, holes: 0 }, true]);
	}
	assert.deepEqual(tryOf([10, 0.4, 0.3], endsOn(20, [10, 0.4])), [{ factor: 0.92, sheets: 10, holes: 1 }, true], 'one of two');
	// What comes after it is held against the page that is kept: with as many holes as that one it brings the lines back or it is no page, and one bare end for another is taken
	const next = (last) => {
		const s = holed({ 1: [10, 0.4, 0.3], 0.92: endsOn(20, [10, 0.4]), 0.85: last });
		const { factor } = s.ask();
		return [factor, s.spaces()[0].tried[1].bare];
	};
	assert.deepEqual([next([9, 0.4]), next(endsOn(20, [9, 0.4])), next(endsOn(100, [9, 0.4]))], [[0.85, undefined], [0.85, undefined], [0.85, undefined]]);
	// and past one that ends on 100 px, no line as good as bare: a line there is a new one
	const past = holed({ 1: [10, 0.4, 0.3], 0.92: endsOn(100, [10, 0.4]), 0.85: endsOn(50, [9, 0.4]) });
	assert.deepEqual([past.ask().factor, past.spaces()[0].tried], [0.92, [{ factor: 0.92, sheets: 10, holes: 1 }, { factor: 0.85, sheets: 9, holes: 1, bare: 1 }]]);
});

test('holes: a hole closed for a line alone at the end of an earlier part is no better page, but only where that is a new one: one bare end for another is taken wherever the two stand, and the page\'s own last sheet may end on a line with it', () => {
	// lastsheet.js, NO NEW BARE END: "a page that has more ends of SHORT_FULL or less (`bare`) than the page it is held against has ends of BARE_NEAR or less (`near` ...)"; "Only a hole CLOSED is kept with such an end, and only where the end is the page's own last sheet"; "A line or two alone at the end of an EARLIER PART is asked about by
	// nobody after the tries, so a hole closed for that is no better page."; "A bare end in the place of one that was as good as bare is the same page with a sheet fewer, and is taken."
	const page = (...held) => held.map((px) => [3, px]);
	/** What becomes of a page of three parts with a hole left where 0.92 closes it and leaves those ends, and 0.85 as they were: the factor that is kept, and the bare ends the try tells. The ends are the two earlier parts' and the page's own. */
	const closed = (stands, left) => {
		const s = chapters({ stands: page(...stands), settled: { 'at 0.92': page(...left) } });
		const [answer, , tried] = triedAfter(s, { run: runOf(0.4), factor: 1 }, null, [[]]);
		return [answer && answer[0], tried[0].bare];
	};
	const [kept, refused] = [[0.92, undefined], (bare) => [null, bare]];
	assert.deepEqual([closed([900, 900, 900], [900, 40, 900]), closed([900, 900, 900], [900, 900, 40]), closed([900, 900, 900], [900, 40, 40])], [refused(1), kept, refused(2)], 'none stood: at a part\'s end, at the page\'s own, at both');
	// (60 px are as good as bare. At the page's own end: a part's line is one for one, and a new one with the page's own beside it)
	assert.deepEqual([closed([900, 900, 60], [900, 40, 900]), closed([900, 900, 60], [900, 900, 40]), closed([900, 900, 60], [900, 40, 40])], [kept, kept, refused(2)], 'the page\'s own was as good as bare');
	// (at a part's end: a line there is none new, nor is one on the page's own last sheet, alone or beside it; two at the parts' ends are)
	assert.deepEqual([closed([900, 60, 900], [40, 900, 900]), closed([900, 60, 900], [900, 900, 40]), closed([900, 60, 900], [900, 40, 40]), closed([900, 60, 900], [40, 40, 900])], [kept, kept, kept, refused(2)], 'a part\'s was');
	// The page that the first try left is what the second is held against, its parts' ends with it: 0.92 closes one hole of two and has a part's end at 60 px or at 90, 0.85 closes the other with two lines, one of them at a part's end
	const next = (first) => {
		const s = chapters({ stands: page(900, 900, 900), settled: { 'at 0.92': page(900, first, 200), 'at 0.85': page(900, 40, 40) } });
		const [answer, , tried] = triedAfter(s, { run: runOf(0.4, 0.3), factor: 1 }, null, [[0.4], []]);
		return [answer[0], tried.map((one) => one.bare)];
	};
	assert.deepEqual([next(60), next(90)], [[0.85, [undefined, undefined]], [0.92, [undefined, 2]]]);
});

test('holes: a try without a borrowed picture is asked for no price, but it is no better page with a new bare end: neither for a sheet fewer nor for a picture back at its size', () => {
	// lastsheet.js, NO NEW BARE END: "nor in the tries against holes for a picture back at its size"
	// (a picture of another block stands at 90 hundredths of its size, and no hole is left. Every settle leaves the page without it)
	const went = (held, page) => {
		const s = holed({ 1: endsOn(held, gave([10], 90)), 0.92: page, 0.85: endsOn(held, [11]) });
		const answer = s.ask();
		assert.ok(s.said.includes('settle at 0.92, none borrowed'), 'the ground');
		return [s.spaces()[0].tried[0].bare, answer !== null];
	};
	// a sheet fewer, and the picture back on as many
	assert.deepEqual([went(500, endsOn(50, [9])), went(500, endsOn(50.1, [9]))], [[1, false], [undefined, true]]);
	assert.deepEqual([went(500, endsOn(50, [10])), went(500, endsOn(50.1, [10]))], [[1, false], [undefined, true]]);
	// a page that ends on three lines loses nothing by it
	assert.deepEqual([went(80, endsOn(50, [9])), went(80.1, endsOn(50, [9])), went(80, endsOn(50, [10]))], [[undefined, true], [1, false], [undefined, true]]);
	// (no price: 9 + 1.6928 at 70 px where 10 stand, a page dearer by far, is taken for the sheet)
	assert.deepEqual(went(500, endsOn(70, [9])), [undefined, true]);
});

// ---------------------------------------------------------------- nothing settled twice

/** A row of what an asking about the last sheet wrote down of a page that it settled afresh (> writtenDown). */
const written = (factor, sheets, holes, more = {}) => ({ factor, list: 1, sheets, holes, empty: 0, turned: 0, price: null, bare: 0, ...more });

test('holes: a try at a factor that the page was settled at for its last sheet is told as known and not made where that page is no better: whatever the reason', () => {
	// lastsheet.js, NOTHING SETTLED TWICE: "A try at such a factor whose page is no better than the one it is held against is not made again; it is told as `known: true`, and what it would have cost is left for the next factor"
	const few = (...holes) => endsOn(100, [10, ...holes]); // 10 + 1.28, one end that is asked about
	const cases = [
		// [the page that stands, what was written down of 0.92, what is told of that try, why it is no better]
		[[10, 0.4], { factor: 0.92, list: 1, firm: false }, { firm: false }, 'it did not end firm'],
		[[10, 0.4], written(0.92, 9, 0, { turned: 1 }), { sheets: 9, holes: 0, turned: 1 }, 'a piece turned'],
		[[10, 0.4], written(0.92, 11, 0), { sheets: 11, holes: 0 }, 'a hole fewer, and a sheet more'],
		[[10, 0.4], written(0.92, 9, 1, { empty: 40, price: 9 }), { sheets: 9, holes: 1 }, 'as many holes, and the page ends on half a sheet'],
		[few(0.4), written(0.92, 9, 2, { empty: 40, price: 9 }), { sheets: 9, holes: 2 }, 'a hole more'],
		[few(0.4), written(0.92, 10, 1, { empty: 40, price: 10 }), { sheets: 10, holes: 1 }, 'no sheet fewer'],
		[few(0.4), written(0.92, 9, 1, { empty: 40, price: 11.031 }), { sheets: 9, holes: 1 }, 'not cheaper by a quarter of a sheet: 11.03 is'],
		[few(0.4), written(0.92, 9, 1, { empty: 40 }), { sheets: 9, holes: 1 }, 'held to no price: it had no sheet fewer than the page that was asked about first'],
		[few(0.4), written(0.92, 9, 1, { empty: 46, price: 9 }), { sheets: 9, holes: 1 }, 'six hundredths of a sheet more left empty'],
		[few(0.4), written(0.92, 9, 1, { empty: 40, price: 9, bare: 1 }), { sheets: 9, holes: 1 }, 'a new bare end'],
	];
	for (const [stands, row, says, why] of cases) {
		// (the page of 0.92 would be found out: it is as the row says nowhere, and no settle is to make it)
		const s = holed({ 1: stands, 0.92: [1], 0.85: stands });
		const before = asItStands(s);
		assert.equal(s.ask({ known: [row] }), null, why);
		assert.deepEqual(settledWith(s), [0.85], why);
		assert.deepEqual(s.spaces(), [{ holes: 1, sheets: 10, tried: [{ factor: 0.92, ...says, known: true }, { factor: 0.85, sheets: 10, holes: 1 }], kept: false, why: 'no page with fewer holes' }], why);
		assertUntouched(s, before, why);
	}
	// known at both: nothing is settled, and the page is made again from its notes all the same
	const both = holed({ 1: [10, 0.4], 0.92: [1], 0.85: [1] });
	const before = asItStands(both);
	assert.equal(both.ask({ known: [written(0.92, 10, 1), written(0.85, 11, 1)] }), null);
	assert.deepEqual([settledWith(both), both.spaces()[0].tried], [[], [{ factor: 0.92, sheets: 10, holes: 1, known: true }, { factor: 0.85, sheets: 11, holes: 1, known: true }]]);
	assertUntouched(both, before);
});

test('holes: a page that would be kept is settled once more, for its run and its notes: one with a hole fewer whatever its bare ends, or with as many on the better page', () => {
	// lastsheet.js, NOTHING SETTLED TWICE: "A page that would be kept is settled once more, for its run and its notes."; NO NEW BARE END: "A try that leaves a hole fewer is kept with such an end"
	const few = (...holes) => endsOn(100, [10, ...holes]);
	const cases = [
		[[10, 0.4], [10], written(0.92, 10, 0), 'a hole fewer'],
		[[10, 0.4, 0.3], [9, 0.4], written(0.92, 9, 1, { empty: 40, price: 9 }), 'one of two'],
		[[10, 0.4], endsOn(20, [9]), written(0.92, 9, 0, { price: 11, bare: 1 }), 'with a new bare end'],
		[few(0.4), [9, 0.4], written(0.92, 9, 1, { empty: 40, price: 9 }), 'as many, on the better page'],
		[few(0.4), endsOn(51, [9, 0.45]), written(0.92, 9, 1, { empty: 45, price: 11.03 }), 'cheaper by a quarter of a sheet, and five hundredths more left empty, to the last figure'],
		[endsOn(80, [10, 0.4]), endsOn(50, [9, 0.4]), written(0.92, 9, 1, { empty: 40, price: 11, bare: 1 }), 'a bare end in the place of one that was as good as bare'],
	];
	for (const [stands, page, row, why] of cases) {
		const s = holed({ 1: stands, 0.92: page, 0.85: [11, 0.4, 0.4, 0.4] });
		const { factor, run, to } = s.ask({ known: [row] });
		assert.deepEqual([factor, to, settledWith(s)[0]], [0.92, page[0], 0.92], why);
		assertSame(run, s.runs[0.92], why);
		assert.deepEqual(s.spaces()[0].tried[0], { factor: 0.92, sheets: page[0], holes: page.length - 1 }, `${why}: told as any try`);
	}
	// (what is known is held against the best page there is by then, as a try is: one hole is fewer than the two that stood, and not than the one of the page that 0.92 left)
	const s = holed({ 1: [10, 0.4, 0.3], 0.92: [10, 0.4], 0.85: [1] });
	assert.equal(s.ask({ known: [written(0.85, 9, 1)] }).factor, 0.92);
	assert.deepEqual([settledWith(s), s.spaces()[0].tried[1]], [[0.92], { factor: 0.85, sheets: 9, holes: 1, known: true }]);
});

test('holes: what is known is found by the factor in half percents and by the columns that the list stood in, both', () => {
	// lastsheet.js, NOTHING SETTLED TWICE: "`known`: the factor, the list's columns ..."; > fewerHoles: "at this very factor with the list as it is here"
	const at = (...rows) => {
		const s = holed({ 1: [10, 0.4], 0.92: [10, 0.4], 0.85: [10, 0.4] });
		s.ask({ known: rows });
		return settledWith(s);
	};
	assert.deepEqual([at(written(0.92, 10, 1)), at(written(0.85, 10, 1)), at(written(0.925, 10, 1)), at(written(0.915, 10, 1), written(0.9, 10, 1))], [[0.85], [0.92], [0.92, 0.85], [0.92, 0.85]]);
	assert.deepEqual(at(written(1 - 0.08, 10, 1), written(0.05 * 17, 10, 1)), [], 'whatever sum the factor came from');
	// a list that an asking set in two columns: the tries with it so, and then the same factors with it in one
	const listed = (...rows) => {
		const s = holed({ 1: [10, 0.4], 0.92: [10, 0.4], 0.85: [10, 0.4] }, { set: 2 });
		s.ask({ known: rows });
		return s.said.filter((what) => what.startsWith('settle'));
	};
	const all = listed();
	assert.equal(all.length, 4, 'the ground: two factors, each with the list in two columns and in one');
	assert.deepEqual([listed(written(0.92, 10, 1, { list: 2 })), listed(written(0.92, 10, 1)), listed(written(0.85, 10, 1, { list: 3 }))].map((tries) => tries.length), [3, 3, 4]);
	assert.deepEqual(listed(written(0.92, 10, 1, { list: 2 })), all.filter((one, nth) => nth !== 0));
	assert.deepEqual(listed(written(0.92, 10, 1)), all.filter((one, nth) => nth !== 2));
	const both = holed({ 1: [10, 0.4], 0.92: [10, 0.4], 0.85: [10, 0.4] }, { set: 2 });
	both.ask({ known: [written(0.92, 10, 1, { list: 2 }), written(0.85, 11, 1)] });
	assert.deepEqual(both.spaces()[0].tried, [{ factor: 0.92, list: 2, sheets: 10, holes: 1, known: true }, { factor: 0.85, list: 2, sheets: 10, holes: 1 }, { factor: 0.92, list: 1, sheets: 10, holes: 1 }, { factor: 0.85, list: 1, sheets: 11, holes: 1, known: true }]);
});

test('holes: the time buys settles and not factors: past a factor that is known to be no better the next one is settled in its place', () => {
	// lastsheet.js, NOTHING SETTLED TWICE: "what it would have cost is left for the next factor: the time buys SETTLES, not factors"; THE CONTRACT: "as many as factorsFor(settleCost(...)) buys settles of, the factors that `known` has settled already not counted"
	// (200 measures of a text of 12000 elements on ten sheets: the time buys one settle)
	const page = () => weighing(holed({ 1: [10, 0.4], 0.92: [10, 0.4], 0.85: [9] }), 12000);
	const cost = Math.round(settleCost(200, 12000, 10));
	assert.equal(factorsFor(settleCost(200, 12000, 10)), 1, 'the ground');
	const none = page();
	assert.equal(none.ask({ measures: 200 }), null);
	assert.deepEqual([settledWith(none), none.spaces()[0].untried, none.spaces()[0].cost], [[0.92], [0.85], cost]);
	for (const rows of [[], [written(0.9, 10, 1)]]) {
		const other = page();
		assert.equal(other.ask({ measures: 200, known: rows }), null);
		assert.deepEqual(other.spaces(), none.spaces(), 'and so where nothing is known of the two');
	}
	const known = page();
	assert.equal(known.ask({ measures: 200, known: [written(0.92, 10, 1)] }).factor, 0.85);
	assert.deepEqual([settledWith(known), known.spaces()], [[0.85], [{ holes: 1, sheets: 10, tried: [{ factor: 0.92, sheets: 10, holes: 1, known: true }, { factor: 0.85, sheets: 9, holes: 0 }], kept: 0.85 }]], 'and nothing is left untried');
	// (the list in one column is bought of the same time: with 0.92 known in two columns the one settle is the one at 0.85)
	const listed = weighing(holed({ 1: [10, 0.4], 0.92: [10, 0.4], 0.85: [10, 0.4] }, { set: 2 }), 12000);
	assert.equal(listed.ask({ measures: 200, known: [written(0.92, 10, 1, { list: 2 })] }), null);
	assert.deepEqual(listed.said.filter((what) => what.startsWith('settle')).length, 1);
});

test('holes: a factor that the time buys no settle of is said to be untried also where the one that it buys went to a page that was known', () => {
	// lastsheet.js, THE CONTRACT: "`untried` and `cost` where the page was too heavy for every factor: the factors left out and what one settle of it is reckoned to cost"
	// (0.92 is known, with a hole fewer, and is settled once more, for its run and its notes: that is the one settle that the time buys, and 0.85 is not made)
	const s = weighing(holed({ 1: [10, 0.4, 0.3], 0.92: endsOn(175, [10, 0.4]), 0.85: [9] }), 12000);
	assert.equal(s.ask({ measures: 200, known: [written(0.92, 10, 1)] }).factor, 0.92);
	const [step] = s.spaces();
	assert.deepEqual([settledWith(s), step.tried.length], [[0.92], 1]);
	assert.deepEqual([step.untried, step.cost], [[0.85], Math.round(settleCost(200, 12000, 10))]);
});

test('holes: a factor that is known costs nothing and is told, also behind one that takes the settle that the time buys', () => {
	// lastsheet.js, THE CONTRACT: "the factors that `known` has settled already not counted": 0.92 takes the one settle that the time buys, and 0.85, which the asking about the last sheet had settled the page at, costs nothing
	const s = weighing(holed({ 1: [10, 0.4], 0.92: [10, 0.4], 0.85: [10, 0.4] }), 12000);
	assert.equal(s.ask({ measures: 200, known: [written(0.85, 10, 1)] }), null);
	assert.deepEqual(settledWith(s), [0.92]);
	assert.deepEqual(s.spaces(), [{ holes: 1, sheets: 10, tried: [{ factor: 0.92, sheets: 10, holes: 1 }, { factor: 0.85, sheets: 10, holes: 1, known: true }], kept: false, why: 'no page with fewer holes' }]);
});

test('holes: a try without a borrowed picture is another page than the one that was settled for the last sheet, and is made whatever is known', () => {
	// lastsheet.js > fewerHoles: `free`: "The tries are settled without such pictures then"; NOTHING SETTLED TWICE is of "a settle from the settle's start with a factor and the list's columns written", which may borrow
	const s = holed({ 1: gave([10], 90), 0.92: [10], 0.85: [10] });
	assert.equal(s.ask({ known: [written(0.92, 11, 1), written(0.85, 11, 1)] }).factor, 0.92);
	assert.deepEqual([s.said.filter((what) => what.startsWith('settle')), s.spaces()[0].tried], [['settle at 0.92, none borrowed'], [{ factor: 0.92, sheets: 10, holes: 0 }]]);
	// past a page that such a picture gave for in a try the next is made without it too: 0.92 was settled here, and 0.85 is known
	const past = holed({ 1: [10, 0.4], 0.92: gave([10], 90), 0.85: [9] });
	assert.equal(past.ask({ known: [written(0.85, 11, 1)] }).factor, 0.85);
	assert.deepEqual(past.said.filter((what) => what.startsWith('settle')), ['settle at 0.92', 'settle at 0.85, none borrowed']);
});

/**
 * A page that ended with holes, or without one by a picture above a block, by its seed: the factor it stands at, what it comes to at each other, the columns its list was set in, how many settles the time buys, and what an asking about its last sheet wrote down of it (the very pages that
 * the tries would make).
 */
function drawnHoles(seed) {
	const next = lotOf(seed + 500000);
	const pick = (list) => list[Math.floor(next() * list.length)];
	const holes = (count) => Array.from({ length: count }, () => pick([0.3, 0.32, 0.35, 0.4, 0.45, 0.6]));
	const factor = pick([1, 1, 1, 0.96, 0.94, 0.92, 0.9, 0.87]);
	const sheets = 2 + Math.floor(next() * 8);
	const dress = (page) => {
		const how = next();
		endsOn(pick([20, 50, 51, 60, 80, 81, 100, 150, 200, 240, 250, 251, 290, 300, 500, 500, 900]), page);
		if (how < 0.25) return Object.assign(page, { closed: [{ sheet: 1, gave: 0.9 }, ...(next() < 0.3 ? [{ sheet: 2, parted: true }] : [])], marks: [pick([60, 80, 90, 95]), ...(next() < 0.4 ? [pick([70, 97])] : [])] });
		if (how < 0.45) return Object.assign(page, { closed: [{ sheet: 1, scale: 0.9 }, ...(next() < 0.3 ? [{ sheet: 2, released: true }] : [])], marks: [pick([60, 80, 90, 96, 99])] });
		return page;
	};
	const stands = dress([sheets, ...holes(pick([0, 1, 1, 1, 2, 2, 3]))]);
	const other = () => {
		if (next() < 0.08) return NOT_FIRM;
		const page = dress([Math.max(1, sheets + pick([0, 0, 0, -1, -1, -1, -2, -3, 1])), ...holes(pick([0, 0, 0, 1, 1, stands.length - 1, stands.length - 1, 2, 3]))]);
		return next() < 0.08 ? Object.assign(page, { turned: ['#a'] }) : page;
	};
	const at = { [factor]: stands, 0.92: factor === 0.92 ? stands : other(), 0.85: other(), one: { 0.92: other(), 0.85: other() } };
	const set = pick([0, 0, 2, 3]);
	const known = [0.92, 0.85].flatMap((one) => (set ? [set, 1] : [1]).flatMap((list) => {
		if (next() < 0.6) return [];
		const page = comesTo(at, one, set > 0 && list === 1);
		if (page === NOT_FIRM) return [{ factor: one, list, firm: false }];
		return [written(one, page[0], page.length - 1, { list, empty: hundredthsOf(page), turned: (page.turned || []).length, price: page[0] < sheets + 1 ? page[0] + shortOf(page) : null, bare: fewOn(page, 50) ? 1 : 0 })];
	}));
	return { factor, stands, at, set, known: next() < 0.2 ? null : known, measures: pick([undefined, undefined, 5000, 200, 100, 66, 50]) };
}
const hundredthsOf = (page) => Math.round(100 * page.slice(1).reduce((sum, share) => sum + share, 0));
/** Whether a page of holed() ends on so many px at the most, and how short that end is, in sheets. */
const fewOn = (page, px) => page[0] >= 2 && page.held <= px;
const shortOf = (page) => (page[0] < 2 || page.held >= 300 ? 0 : page.held <= 50 ? 2 : 2 * ((300 - page.held) / 250) ** 2);

/** What comes of the tries against the holes of such a page, from the header and with nothing of the module but what the time buys: { said, tried, untried, answer, did }, null where it is not asked. */
function triesByTheHeader({ factor, stands, at, set, measures = 0, known }) {
	const lent = (page) => (page.closed || []).some((hole) => 'gave' in hole);
	const without = (page) => page.length === 1 && lent(page);
	const under = [0.92, 0.85].filter((one) => one <= factor - 0.02 + 1e-9);
	if ((stands.length === 1 && !lent(stands)) || !under.length) return null;
	const tag = (columns) => (columns > 1 ? `, list in ${columns}` : '');
	const said = [`spaces at ${factor}${tag(set)}`];
	const did = { known: 0, 'known, and made again': 0, bare: 0, 'a hole fewer, with a bare end': 0, 'as many holes': 0, untried: 0 };
	const cost = settleCost(measures, 12000, stands[0]);
	const time = cost > 0 ? Math.max(1, Math.floor(2400 / cost)) : Infinity;
	const has = (one) => (known || []).some((row) => row.factor === one);
	// (as many factors as the time buys settles of, those that are known not counted: "`untried` and `cost` where the page was too heavy for every factor: the factors left out")
	const factors = under.filter((one, nth) => has(one) || under.slice(0, nth).filter((before) => !has(before)).length < time);
	const leftOut = new Set(under.filter((one) => !factors.includes(one)));
	const lost = (page) => Math.round(100 * (page.marks || []).reduce((sum, mark) => sum + Math.max(0, 1 - mark / 100), 0));
	const parted = (page) => (page.closed || []).filter((hole) => hole.released || hole.parted).length;
	const cheaperBy = (page, than) => page[0] < than[0] && !(fewOn(page, 50) && !fewOn(than, 80)) && page[0] + shortOf(page) + Math.max(than[0] - page[0] - 1, 0) <= than[0] + shortOf(than) - 0.25 + 1e-12;
	const [tried, good] = [[], []];
	let [best, left] = [null, time];
	for (const [one, columns] of [...(set ? factors.map((each) => [each, set]) : []), ...factors.map((each) => [each, 1])]) {
		if (set && columns === 1 && good.includes(one)) continue;
		if (best && best.page.length === 1 && !lent(best.page) && !(one < best.factor && columns === best.columns)) continue;
		const ref = best ? best.page : stands;
		const free = without(ref);
		const page = comesTo(at, one, set > 0 && columns === 1);
		const row = { factor: one, ...(set ? { list: columns } : {}), ...(page === NOT_FIRM ? { firm: false } : { sheets: page[0], holes: page.length - 1, ...(page.turned ? { turned: 1 } : {}) }) };
		const bare = page !== NOT_FIRM && page.length >= ref.length && fewOn(page, 50) && !fewOn(ref, 80);
		const asMany = page !== NOT_FIRM && page.length === ref.length && fewOn(ref, 250) && cheaperBy(page, ref) && hundredthsOf(page) <= hundredthsOf(ref) + 5;
		const isBetter = page !== NOT_FIRM && !page.turned && page[0] <= stands[0] && !bare && (free
			? page.length === 1 && (page[0] < ref[0] || (page[0] === ref[0] && parted(page) <= parted(ref) && lost(page) < lost(ref) - 3))
			: page.length < ref.length || asMany);
		const was = !free && (known || []).some((each) => each.factor === one && each.list === columns);
		if (was && !isBetter) { did.known += 1; tried.push({ ...row, known: true }); continue; }
		if (left < 1) { leftOut.add(one); continue; }
		left -= 1;
		if (was) did['known, and made again'] += 1;
		said.push(`settle at ${one}${tag(columns)}${free ? ', none borrowed' : ''}`);
		if (page !== NOT_FIRM) said.push(`spaces at ${one}${tag(columns)}`);
		tried.push({ ...row, ...(bare ? { bare: 1 } : {}) });
		did.bare += bare ? 1 : 0;
		if (!isBetter) continue;
		if (!free && asMany) did['as many holes'] += 1;
		if (!free && page.length < ref.length && fewOn(page, 50) && !fewOn(ref, 80)) did['a hole fewer, with a bare end'] += 1;
		best = { page, factor: one, columns };
		if (columns > 1) good.push(one);
		if (page.length === 1 && !lent(page) && !fewOn(page, 250)) break;
	}
	const untried = under.filter((one) => leftOut.has(one) && !tried.some((row) => row.factor === one));
	did.untried = untried.length;
	return { said, tried, did, untried: untried.length ? { untried, cost: Math.round(cost) } : {}, answer: best && { factor: best.factor, to: best.page[0], holes: best.page.length - 1, ...(set ? { list: best.columns } : {}) } };
}

test('holes: the tries, on pages drawn by lot: every settle in its order, what is told of each try and the page that is kept are those that the header gives, worked out apart from the module, whatever is known of the page', () => {
	// lastsheet.js > fewerHoles, WITH AS MANY HOLES, NOTHING SETTLED TWICE, NO NEW BARE END, THE LIST IN THE TRIES and what the time buys, at once: triesByTheHeader() has them, and is held against the module on pages nobody chose
	const played = {};
	let [asked, kept] = [0, 0];
	for (let seed = 1; seed <= 900; seed += 1) {
		const page = drawnHoles(seed);
		const s = weighing(holed(page.at, { factor: page.factor, ...(page.set ? { set: page.set } : {}) }), 12000);
		const before = asItStands(s);
		const says = triesByTheHeader(page);
		const answer = s.ask({ ...(page.measures === undefined ? {} : { measures: page.measures }), ...(page.known ? { known: page.known } : {}) });
		const about = `page ${seed}`;
		if (!says) {
			assert.deepEqual([answer, s.said], [null, []], about);
			continue;
		}
		asked += 1;
		assert.deepEqual(s.said, says.said, about);
		const [step] = s.spaces();
		assert.deepEqual(step, { holes: page.stands.length - 1, sheets: page.stands[0], ...says.untried, tried: says.tried, ...(says.answer ? { kept: says.answer.factor, ...(page.set ? { list: says.answer.list } : {}) } : { kept: false, why: 'no page with fewer holes' }) }, about);
		if (says.answer) {
			const { run, ...rest } = answer;
			assert.deepEqual(rest, { ...says.answer, from: page.stands[0] }, about);
			assert.equal(s.page(), s.after[page.set && says.answer.list === 1 ? `${says.answer.factor}, one column` : says.answer.factor], about);
			kept += 1;
		} else {
			assert.equal(answer, null, about);
			assertUntouched(s, before, about);
		}
		for (const [what, times] of Object.entries(says.did)) played[what] = (played[what] || 0) + (times ? 1 : 0);
	}
	assert.ok(asked > 500 && kept > 200 && Object.values(played).every((times) => times >= 10), `the ground: ${asked} asked, ${kept} kept, ${JSON.stringify(played)}`);
});

// ---------------------------------------------------------------- no hole left, and a picture above a block gave for one

test('holes: with none left a page is asked about only where a picture above a block gave for one: not for a hole\'s own picture, not for the spaces of a sheet or a box let break, and not where the run does not say what closed it', () => {
	const at = { 1: gave([3], 90), 0.92: [3], 0.85: [3] };
	const closedBy = (closed) => ({ ...runOf(), holes: { before: 1, closed, left: [] } });
	for (const closed of [[], [{ sheet: 1, scale: 0.9 }], [{ sheet: 1, squeeze: 0.8 }, { sheet: 2, released: true }], [{ sheet: 1, gave: undefined }], undefined, null]) {
		const s = holed(at);
		const before = asItStands(s);
		assert.equal(s.ask({ run: closedBy(closed) }), null, JSON.stringify(closed));
		assert.deepEqual([s.said, s.spaces()], [[], []], JSON.stringify(closed));
		assertUntouched(s, before);
	}
	for (const closed of [[{ sheet: 1, gave: 0.9 }], [{ sheet: 1, squeeze: 0.8 }, { sheet: 2, gave: 0.72 }, { sheet: 3, scale: 0.9 }]]) assert.equal(holed(at).ask({ run: closedBy(closed) }).factor, 0.92, JSON.stringify(closed));
});

test('holes: a page that only such a picture keeps without one is settled afresh without any; one with a hole left may ask them again', () => {
	/** What is asked for on a page at each factor of its tries: a settle that may ask such pictures, or one that may not. */
	const tries = (at) => {
		const s = holed(at);
		s.ask();
		assert.deepEqual(s.said.filter((what) => !what.startsWith('settle')), ['spaces at 1', ...settledWith(s).map((factor) => `spaces at ${factor}`)], 'one look at the page that stands, and one after each settle');
		return s.said.filter((what) => what.startsWith('settle')).map((what) => what.slice(10));
	};
	assert.deepEqual(tries({ 1: gave([3], 90), 0.92: [3, 0.3], 0.85: [3, 0.3] }), ['0.92, none borrowed', '0.85, none borrowed']);
	assert.deepEqual(tries({ 1: [3, 0.4], 0.92: [3, 0.4], 0.85: [3, 0.4] }), ['0.92', '0.85']);
	// (a picture gave for one hole, and another is left)
	assert.deepEqual(tries({ 1: gave([3, 0.4], 90), 0.92: gave([3, 0.4], 90), 0.85: [3] }), ['0.92', '0.85']);
	// a hole stands, and at 0.92 such a picture closes it: 0.85 is asked whether it does without. Where one of two holes is left there, it is asked as before
	assert.deepEqual(tries({ 1: [3, 0.4], 0.92: gave([3], 80), 0.85: [3, 0.3] }), ['0.92', '0.85, none borrowed']);
	assert.deepEqual(tries({ 1: [3, 0.4, 0.3], 0.92: gave([3, 0.3], 80), 0.85: [3] }), ['0.92', '0.85']);
});

test('holes: without such a picture a page is better that has a sheet less, or as many and its pictures drawn smaller by less, by more than three hundredths of a size in all; never one with a hole, on a sheet more, or with a piece turned', () => {
	const turned = (at) => Object.assign([...at], { turned: ['#part/table[1]'] });
	// (three sheets stand, their pictures at 90 and 74 hundredths: 36 are lost. What 0.92 comes to, and whether it is kept; 0.85 comes to a hole)
	const cases = [
		[[3], true], // every picture whole
		[drawnTo([3], 68), true], // 32
		[drawnTo([3], 84, 84), true], // 16 of each
		[drawnTo([3], 67), false], // 33
		[drawnTo([3], 90, 74), false],
		[drawnTo([3], 72, 72), false],
		[drawnTo([2], 72, 72, 72), true], // a sheet less, whatever they lose
		[[4], false],
		[[3, 0.1], false],
		[[2, 0.1], false],
		[turned([3]), false],
		[turned([2]), false],
	];
	for (const [milder, kept] of cases) {
		const s = holed({ 1: gave([3], 90, 74), 0.92: milder, 0.85: [3, 0.3] });
		const before = asItStands(s);
		const answer = s.ask();
		const about = JSON.stringify([...milder, milder.marks, milder.turned]);
		assert.equal(answer ? answer.factor : null, kept ? 0.92 : null, about);
		if (!kept) assertUntouched(s, before, about);
		else {
			assertSame(answer.run, s.runs[0.92], about);
			assert.deepEqual([{ ...answer, run: null }, s.page() === s.after[0.92]], [{ run: null, factor: 0.92, from: 3, to: milder[0], holes: 0 }, true], about);
		}
	}
});

test('holes: how much its pictures lose is read off their marks on the page, those the run says nothing of with them; a mark that says no number, or more than the whole, loses nothing', () => {
	// (the run says of one picture that it gave a tenth: the others were drawn smaller for the last sheet, or before)
	const kept = (stands, milder) => {
		const answer = holed({ 1: gave([3], ...stands), 0.92: drawnTo([3], ...milder), 0.85: [3, 0.3] }).ask();
		return answer !== null;
	};
	assert.deepEqual([kept([95, 80], [84]), kept([90], [84])], [true, false], '25 hundredths for 16, and 10');
	assert.deepEqual([kept([80, '', 'whole', 120], [84]), kept([80], [82, 120, ''])], [true, false], '20 for 16, and for 18');
});

test('holes: the tries end at the first better page that such a picture does not hold up, though the next would take a sheet less', () => {
	for (const [stands, milder] of [[gave([3], 80), [3]], [gave([3], 80), drawnTo([3], 90)], [[3, 0.4], drawnTo([3], 72)]]) {
		const s = holed({ 1: stands, 0.92: milder, 0.85: [2] });
		assert.equal(s.ask().factor, 0.92);
		assert.deepEqual([settledWith(s), s.page() === s.after[0.92], s.restored], [[0.92], true, []]);
	}
});

test('holes: where at 0.92 such a picture closes the last hole, 0.85 is held against that page, not against the one that stood: a sheet less, or its pictures larger; else the page at 0.92 is made again', () => {
	// (four sheets and a hole stand. At 0.92 there are three, without one, and the pictures lose 20 hundredths)
	const cases = [
		[[3], true],
		[drawnTo([3], 84), true],
		[drawnTo([3], 83), false],
		[drawnTo([3], 72), false],
		[drawnTo([2], 72), true],
		[[4], false], // no hole, whole pictures, and a sheet more than at 0.92
		[[3, 0.1], false],
		[NOT_FIRM, false],
		[FAILED, false],
	];
	for (const [last, stronger] of cases) {
		const s = holed({ 1: [4, 0.4], 0.92: gave([3], 80), 0.85: last });
		const answer = s.ask();
		const about = JSON.stringify([last, last.marks]);
		const kept = stronger ? 0.85 : 0.92;
		assert.deepEqual({ ...answer, run: null }, { run: null, factor: kept, from: 4, to: stronger ? last[0] : 3, holes: 0 }, about);
		assertSame(answer.run, s.runs[kept], about);
		assert.deepEqual([s.page() === s.after[kept], s.restored], [true, stronger ? [] : ['of the settle at 0.92']], about);
	}
});

test('holes: a page that stood by such a picture and cannot be made again is settled once more as it was first, such pictures with it', () => {
	const s = holed({ 1: gave([3], 80), 0.92: [3, 0.4], 0.85: [3, 0.4] });
	s.ctx.ledger = halfRedo(s, 1);
	const answer = s.ask();
	assert.deepEqual(s.said.filter((what) => what.startsWith('settle')), ['settle at 0.92, none borrowed', 'settle at 0.85, none borrowed', 'settle at 1']);
	assertSame(answer.run, s.runs[1]);
	assert.deepEqual([{ ...answer, run: null }, s.page() === s.after[1]], [{ run: null, factor: 1, from: 3, to: 3, holes: 0 }, true]);
});

test('holes: three hundredths of a size are no better page, whichever three they are', () => {
	const kept = [];
	for (let mark = 60; mark <= 97; mark += 1) if (holed({ 1: gave([3], mark), 0.92: drawnTo([3], mark + 3), 0.85: [3, 0.3] }).ask()) kept.push(mark);
	assert.deepEqual(kept, []);
});

/**
 * Every way out of fewerHoles() that says something: [how it ends, the page, the factor of the settle that stands then (null: the page
 * as it stood; 1: settled once more), what the step 'spaces' says beside the two holes of the page].
 */
function waysOfHoles() {
	const stands = [3, 0.4, 0.3];
	const [none, one, two] = [[3], [3, 0.4], stands];
	const page = (milder, last, own) => holed({ 1: stands, 0.92: milder, 0.85: last }, own);
	// (no hole left, for a picture above a block that gave a fifth of its size)
	const borrowed = (milder, last, own) => holed({ 1: gave([3], 80), 0.92: milder, 0.85: last }, own);
	const said = (milder, last) => [[0.92, milder], [0.85, last]].filter(([, at]) => at).map(([factor, at]) => (at === NOT_FIRM ? { factor, firm: false } : { factor, sheets: at[0], holes: at.length - 1 }));
	const cannot = (s, times) => {
		s.ctx.ledger = halfRedo(s, times);
		return s;
	};
	// (15000 elements on three sheets, 100 measures: 13.3 ms each)
	const heavy = (s) => ({ ...weighing(s, 15000), ask: (how) => s.ask({ measures: 100, ...how }) });
	return [
		['kept at the first factor', page(none, none), 0.92, { sheets: 3, tried: said(none), kept: 0.92 }],
		['kept at the second', page(two, none), 0.85, { sheets: 3, tried: said(two, none), kept: 0.85 }],
		['kept at the second, the first better too', page(one, [2]), 0.85, { sheets: 3, tried: said(one, [2]), kept: 0.85 }],
		['kept at the first after the second was tried', page(one, one), 0.92, { sheets: 3, tried: said(one, one), kept: 0.92 }],
		['kept at the first, the second not firm', page(one, NOT_FIRM), 0.92, { sheets: 3, tried: said(one, NOT_FIRM), kept: 0.92 }],
		['kept at the first, a layout failed at the second', page(one, none, { failsFrom: 3 }), 0.92, { sheets: 3, tried: said(one, NOT_FIRM), kept: 0.92 }],
		['nothing better', page(two, [4]), null, { sheets: 3, tried: said(two, [4]), kept: false, why: 'no page with fewer holes' }],
		['neither ends firm', page(NOT_FIRM, NOT_FIRM), null, { sheets: 3, tried: said(NOT_FIRM, NOT_FIRM), kept: false, why: 'no page with fewer holes' }],
		['no tokens', page(none, none, { tokens: new Map() }), null, { sheets: 3, tried: [], kept: false, why: 'no tokens' }],
		// (the page that stands was not looked at: its sheets are not known)
		['the first look fails', page(none, none, { failsFrom: 1 }), null, { kept: false, why: 'a layout failed' }],
		['the look after the first settle fails', page(none, none, { failsFrom: 2 }), null, { sheets: 3, tried: said(NOT_FIRM), kept: false, why: 'a layout failed' }],
		['no logbook', page(none, none, { logbook: false }), null, { kept: false, why: 'no logbook of the settle that stands' }],
		['the page that stood cannot be made again', cannot(page(two, two), 1), 1, { sheets: 3, tried: said(two, two), kept: false, why: 'the settle that stood could not be made again' }],
		['too heavy for both, kept at the first', heavy(page(one, none)), 0.92, { sheets: 3, ...HEAVY(1330), tried: said(one), kept: 0.92 }],
		['too heavy for both, the first no better', heavy(page(two, none)), null, { sheets: 3, ...HEAVY(1330), tried: said(two), kept: false, why: 'no page with fewer holes' }],
		['too heavy for both, the first not firm', heavy(page(NOT_FIRM, none)), null, { sheets: 3, ...HEAVY(1330), tried: said(NOT_FIRM), kept: false, why: 'no page with fewer holes' }],
		['too heavy for both, a layout failed', heavy(page(FAILED, none)), null, { sheets: 3, ...HEAVY(1330), tried: said(NOT_FIRM), kept: false, why: 'a layout failed' }],
		['kept at the second, a picture above gave at the first', page(gave(none, 80), none), 0.85, { sheets: 3, tried: said(none, none), kept: 0.85 }],
		['kept at the first, for which a picture above gave, after the second was tried', page(gave(none, 80), one), 0.92, { sheets: 3, tried: said(none, one), kept: 0.92 }],
		['a picture above gave: kept at the first factor', borrowed(none, none), 0.92, { holes: 0, sheets: 3, tried: said(none), kept: 0.92 }],
		['a picture above gave: kept at the second', borrowed(one, [2]), 0.85, { holes: 0, sheets: 3, tried: said(one, [2]), kept: 0.85 }],
		['a picture above gave: not kept', borrowed(one, [4]), null, { holes: 0, sheets: 3, tried: said(one, [4]), kept: false }],
		['a picture above gave: no logbook', borrowed(none, none, { logbook: false }), null, { holes: 0, kept: false, why: 'no logbook of the settle that stands' }],
		['a picture above gave: too heavy for both', heavy(borrowed(one, none)), null, { holes: 0, sheets: 3, ...HEAVY(1330), tried: said(one), kept: false }],
		['too heavy for both, and the page that stood cannot be made again', heavy(cannot(page(two, none), 1)), 1, { sheets: 3, ...HEAVY(1330), tried: said(two), kept: false, why: 'the settle that stood could not be made again' }],
	];
}

test('holes: the step says what was tried and what came of it: the holes and the sheets of the page that stood, those at each factor, and the one that is kept or why none is', () => {
	// lastsheet.js, THE CONTRACT: "It logs the step 'spaces': { holes, sheets, tried: [{ factor, list, sheets, holes, turned }], kept } (...; `kept`:
	// the factor, or false with `why`"
	for (const [name, s, , says] of waysOfHoles()) {
		s.ask();
		// (why nothing is kept is said on any page: in words a row gives, or in some)
		const told = s.spaces().map(({ why, ...step }) => (says.kept === false && !says.why && why ? step : { ...step, ...(why ? { why } : {}) }));
		assert.deepEqual(told, [{ holes: 2, ...says }], name);
	}
});

test('holes: whichever way it ends, the page and the ledger are those of the settle that stands, and can be made again from its notes', () => {
	for (const [name, s, stands] of waysOfHoles()) {
		const before = asItStands(s);
		const answer = s.ask();
		assert.equal(answer ? answer.factor : null, stands, name);
		if (!answer) assertUntouched(s, before, name);
		else {
			assert.equal(s.page(), s.after[stands], name);
			assert.equal(s.ledger.size, s.mark + WROTE + s.marks(stands) - (stands === 1 ? GIVING.length : 0), name);
		}
		const page = s.page();
		const notes = s.ledger.since(s.mark);
		s.ledger.rollback(s.mark);
		assert.equal(s.page(), s.fresh, `${name}: taken back`);
		if (name.endsWith('no logbook')) continue;
		assert.equal(s.ledger.redo(notes), true, name);
		assert.equal(s.page(), page, `${name}: made again`);
	}
});

test('holes: what throws inside a settle goes through to settle.js, which takes the page back to its mark', () => {
	const s = holed({ 1: [3, 0.4], 0.92: [3], 0.85: [3] }, { during: () => {
		throw new Error('the settle broke');
	} });
	assert.throws(() => s.ask(), /broke/);
	s.ledger.rollback(s.mark);
	assert.equal(s.page(), s.fresh);
});

// ---------------------------------------------------------------- the list back in one column: listBack()

/**
 * listBack() for a page whose spaces stand at 0.92 and whose list an asking had set in columns before: { answer, s, before }. `was` and `now`: how the page ends with the list so and with it in one column; `first` the run that
 * stands and `next` what the holes and the numbers asked again say (null: they failed); `own`: more of the stage; `how`: over what listBack() is given.
 */
function askedBack({ was, now, first = runOf(), next = runOf(), columns = 2, own = {}, change = () => {}, how = {} }) {
	const s = drawnAt(0.92, stage({ list: { may: columns, high: 200 }, ...own, ends: (up) => (up.columns > 1 ? was : now) }));
	if (setIn(s) === 1 && s.list && s.list.hasAttribute('data-pe-end-may')) s.ledger.attr(s.list, 'data-pe-end-cols', String(columns));
	change(s);
	const before = asItStands(s);
	const answer = listBack(s.ctx, s.measureOnce, {
		first,
		more: () => {
			s.said.push(`more${s.changedNow()}`);
			s.ledger.attr(s.foot, 'data-pe-more', '');
			return next;
		},
		...how,
	});
	s.guard.done();
	return { answer, s, before };
}

test('the list of addresses is taken back to one column where the page has no more sheets for it, does not end on a few lines that it did not end on before, and has no more holes; the step says so', () => {
	// lastsheet.js, THE LIST IN THE TRIES AGAINST HOLES, AND BACK IN ONE COLUMN: "The list is then taken back to one column once, the holes and the numbers are asked again as after any change near the page's end, and it stays so where the page has no
	// more sheets for it, does not end on a few lines that it did not end on before, and has no more holes (listBack)"
	const [full, few] = [{ sheets: 3, held: 500, room: 0 }, { sheets: 3, held: 100, room: 0 }];
	const back = {
		'the page as it was': { was: full, now: full },
		'lower on its last sheet': { was: full, now: { ...full, held: 900 } },
		'a sheet fewer': { was: full, now: { ...full, sheets: 2 } },
		'a sheet fewer, in three columns': { was: full, now: { ...full, sheets: 2 }, columns: 3 },
		// ("a last sheet that holds little is no reason against it where the page ended so with the list in columns as well")
		'on a few lines, as it did': { was: few, now: { ...few, held: 150 } },
		'on a little more than a quarter of a sheet': { was: full, now: { ...full, held: H / 4 + 0.5 } },
		'on one sheet, as short as it is': { was: { sheets: 1, held: 300, room: 0 }, now: { sheets: 1, held: 200, room: 0 } },
		// (an end that is found on no last sheet holds nothing that could be called little)
		'its end on no sheet': { was: full, now: { ...full, held: 0 } },
		'its holes as they were': { was: full, now: full, first: runOf(0.4, 0.3), next: runOf(0.4, 0.3) },
		'a hole fewer': { was: full, now: full, first: runOf(0.4, 0.3), next: runOf(0.4) },
		'a hole larger by a twentieth of a sheet': { was: full, now: full, first: runOf(0.3), next: runOf(0.35) },
	};
	for (const [name, page] of Object.entries(back)) {
		const next = page.next || runOf();
		const { answer, s, before } = askedBack({ ...page, next });
		assertSame(answer && answer.run, next, name);
		assert.deepEqual({ ...answer, run: null }, { run: null, to: page.now.sheets }, name);
		assert.deepEqual(s.said, [`last at 0.92, list in ${page.columns || 2}`, 'more', 'last at 0.92'], name);
		assert.deepEqual(s.steps(), [{ sheets: page.was.sheets, list: 1, back: true, to: page.now.sheets }], name);
		assert.equal(s.list.hasAttribute('data-pe-end-cols'), false, name);
		assert.equal(s.list.getAttribute('data-pe-end-may'), String(page.columns || 2), `${name}: it says what it may stand in as it did`);
		assert.deepEqual([s.ledger.size, s.html.style.cssText], [before.size + 2, tokensAt(0.92)], `${name}: the list's columns and what asking the holes wrote are all that changed`);
	}
	const kept = {
		'a sheet more': { was: full, now: { ...full, sheets: 4 } },
		'a sheet more, a few lines on it as before': { was: few, now: { ...few, sheets: 4 } },
		'on a few lines, which it was not': { was: full, now: few },
		'on a few lines of a second sheet': { was: { ...full, sheets: 2 }, now: { ...few, sheets: 2 } },
		'on a quarter of a sheet, which it was not': { was: { ...full, held: H / 4 + 0.5 }, now: { ...full, held: H / 4 } },
		// (by their number: the two leave no more empty than the one did)
		'a hole more': { was: full, now: full, first: runOf(0.4), next: runOf(0.2, 0.2) },
		'one where there was none, as small as the slack': { was: full, now: full, next: runOf(0.05) },
		// (and by what they leave empty: as many)
		'a hole larger by more than a twentieth': { was: full, now: full, first: runOf(0.3), next: runOf(0.36) },
		'numbers that do not come to rest': { was: full, now: full, next: UNSETTLED, until: 2 },
		'a measure that fails while the holes are asked': { was: full, now: full, next: UNMEASURED, until: 2 },
		'no run at all': { was: full, now: full, next: null, until: 2 },
		'a look after them that fails': { was: full, now: full, own: { failsFrom: 2 } },
		'a first look that fails': { was: full, now: full, own: { failsFrom: 1 }, until: 1 },
	};
	for (const [name, { until = 3, ...page }] of Object.entries(kept)) {
		const { answer, s, before } = askedBack(page);
		assert.equal(answer, null, name);
		assert.deepEqual(s.said, ['last at 0.92, list in 2', 'more', 'last at 0.92'].slice(0, until), name);
		assert.deepEqual(s.steps(), [], `${name}: nothing is said`);
		assertUntouched(s, before, name);
		assert.equal(s.list.getAttribute('data-pe-end-cols'), '2', name);
	}
});

test('what a page may leave empty beyond the page that stood is five hundredths of a sheet to the last one, whatever its holes were: with the list in columns, settled afresh, with as many holes, and with the list back in one column', () => {
	// lastsheet.js > HOLES_SLACK: "the page that saves it may leave no more of its sheets' feet empty than the page before did (the holes its settle left, their shares of a sheet summed), but for this much, in hundredths of a sheet ... In WHOLE
	// hundredths, as the holes tell their shares (emptiness): as sums of fractions 0.35 + 0.05 is 0.39999999999999997, and a hole of 0.40 where one of 0.35 stood was turned down while 0.45 for 0.40 was let through."
	const full = { sheets: 3, held: 500, room: 0 };
	const ways = {
		'the list in columns': (was, now) => stage({ ends: listSaves, list: LIST }).run({ first: runOf(...was), more: runOf(...now) }),
		'a settle afresh': (was, now) => stage({ ends: savedFrom(0.93) }).run({ first: runOf(...was), next: runOf(...now) }),
		'a try with as many holes': (was, now) => holed({ 1: endsOn(100, [4, ...was]), 0.92: [3, ...now], 0.85: endsOn(100, [4, ...was]) }).ask(),
		'the list back in one column': (was, now) => askedBack({ was: full, now: full, first: runOf(...was), next: runOf(...now) }).answer,
	};
	const holes = Array.from({ length: 36 }, (_, at) => 25 + at); // from a quarter of a sheet to 60 hundredths
	/** Which of them are turned down where one hole is larger by `more` hundredths, beside others that stay as they are. */
	const turnedDown = (more, ...beside) => Object.values(ways).map((ask) => holes.filter((was) => !ask([was / 100, ...beside], [(was + more) / 100, ...beside])));
	assert.deepEqual([turnedDown(6), turnedDown(5), turnedDown(4)], [[holes, holes, holes, holes], [[], [], [], []], [[], [], [], []]], 'a hundredth over it, just that much, and a hundredth less');
	// (the sum of them is what counts, and the sum is rounded, not cut off: 0.1 + 0.2 is 0.30000000000000004, and 0.57 times a hundred 56.99999999999999)
	assert.deepEqual([turnedDown(6, 0.1, 0.2), turnedDown(5, 0.1, 0.2), turnedDown(5, 0.07)], [[holes, holes, holes, holes], [[], [], [], []], [[], [], [], []]], 'two or three holes together');
	// nor is what is less by any number of them ever turned down
	assert.deepEqual([turnedDown(0), turnedDown(-20)], [[[], [], [], []], [[], [], [], []]]);
});

test('nothing is asked about a list that stands in one column or that its own maker set in columns, without the step that asks the holes again, on an estimate for a count or without a text', () => {
	// lastsheet.js > listBack: "The list of addresses back in one column, where it stands in columns and need not"; > listSet: "Such a list carries LIST_MAY and LIST_COLUMNS; the list's own maker writes one of the two, never both"
	const full = { was: { sheets: 3, held: 500, room: 0 }, now: { sheets: 3, held: 500, room: 0 } };
	const pages = {
		'no list': { own: { list: null } },
		'a list in one column': { change: (s) => s.ledger.attr(s.list, 'data-pe-end-cols', null) },
		'one its maker set in columns': { own: { list: { may: null, columns: 2 } } },
		'no step that asks the holes again': { how: { more: null } },
		'none given': { how: { more: undefined } },
		'an estimate for a count': { change: (s) => (s.ctx.caps = { ...s.ctx.caps, exactCount: false }) },
		'no text': { change: (s) => (s.ctx.text = null) },
	};
	for (const [name, page] of Object.entries(pages)) {
		const { answer, s, before } = askedBack({ ...full, ...page });
		assert.deepEqual([answer, s.said, s.steps()], [null, [], []], name);
		assertUntouched(s, before, name);
	}
	// (the ground: the page of them all is asked, and its list taken back)
	assert.equal(askedBack(full).answer.to, 3);
});

// ---------------------------------------------------------------- a page whose spaces have given: lastSheet() with `spaces: false`

/** What the step says of a page whose spaces have given and that neither its list nor a picture saves. */
const GIVEN = Object.freeze({ saved: false, why: 'the spaces have given already' });

/** A page kept by fewerHoles(): its spaces at `factor`, the rest as stage() takes it. */
const spaced = (factor, own) => drawnAt(factor, stage(own));

/** The style a picture of 400 by 500 px is given at 0.821 of its size, 410 px high. */
const AT_410 = 'width: 328px !important; height: 410px !important; max-width: none !important; max-height: none !important;';

test('the spaces have given: a picture gives for the last sheet as on any page, beside the tight closing lines, and what it writes is all that changes: the spaces stay as they are drawn', () => {
	// lastsheet.js, THE CONTRACT: "a picture alone may give for it; nothing is settled afresh". 120 px held and 20 free: 100 wanted, 89.33 asked
	// of the picture beside the 14.67 of the closing lines, 0.821 of its 500 px, as on the page whose spaces may give.
	for (const factor of HOLE_FACTORS) {
		const s = spaced(factor, { ends: pictureFrom(400), picture: 500, width: 400 });
		const before = asItStands(s);
		const next = runOf();
		const answer = s.run({ spaces: false, more: next });
		assert.deepEqual(s.said, [`last at ${factor}`, 'more, picture 410', `last at ${factor}, picture 410`], 'one look, the holes and the numbers, one look');
		assertSame(answer.run, next);
		assert.deepEqual({ ...answer, run: null }, { run: null, factor: 1, picture: 0.821, from: 3, to: 2 });
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 120, room: 20, saved: true, picture: s.log.el(s.pic), scale: 0.821, to: 2 }]);
		assert.equal(s.html.style.cssText, tokensAt(factor), 'the spaces on the root');
		// the page but for the picture's size and mark, the closing lines' mark and what the holes wrote is the page as it stood
		const page = s.page();
		const parts = [` style="${AT_410}"`, ' data-pe-fitted="82"', ' data-pe-tight=""', ' data-pe-more=""'];
		for (const part of parts) assert.equal(page.split(part).length, 2, `once: ${part}`);
		assert.equal(parts.reduce((text, part) => text.replace(part, ''), page), before.page);
		assert.equal(s.ledger.size, before.size + 7, 'a change for each of them: four of the picture\'s style');
		// it can be made again from its notes, for the next count; and what the picture wrote can be taken back alone
		const notes = s.ledger.since(s.mark);
		s.ledger.rollback(before.size);
		assertUntouched(s, before);
		s.ledger.rollback(s.mark);
		assert.equal(s.page(), s.fresh);
		assert.equal(s.ledger.redo(notes), true);
		assert.equal(s.page(), page);
	}
});

test('the spaces have given: the list gives for the last sheet as on any page, before a picture, and the spaces stay as they are drawn; it is taken back by the ledger alone, without a logbook', () => {
	// lastsheet.js, THE CONTRACT: "the page's own last sheet is asked about and the list or a picture alone may give for it; nothing is settled
	// afresh, `settle` is not called and no logbook is needed"
	for (const factor of HOLE_FACTORS) {
		for (const logbook of [true, false]) {
			const s = spaced(factor, { ends: (now) => (now.tall < 500 ? SAVED : listSaves(now)), list: LIST, picture: 500, logbook });
			const before = asItStands(s);
			const next = runOf();
			const answer = s.run({ spaces: false, more: next });
			assert.deepEqual(s.said, [`last at ${factor}`, 'more, list in 2', `last at ${factor}, list in 2`], 'one look, the holes and the numbers, one look');
			assertSame(answer.run, next);
			assert.deepEqual({ ...answer, run: null }, { run: null, factor: 1, list: 2, from: 3, to: 2 });
			assert.deepEqual(s.steps(), [{ sheets: 3, held: 120, room: 20, saved: true, list: 2, to: 2 }]);
			assert.equal(s.html.style.cssText, tokensAt(factor), 'the spaces on the root');
			const page = s.page();
			const parts = [' data-pe-end-cols="2"', ' data-pe-tight=""', ' data-pe-more=""'];
			for (const part of parts) assert.equal(page.split(part).length, 2, `once: ${part}`);
			assert.equal(parts.reduce((text, part) => text.replace(part, ''), page), before.page, 'the picture at its own size, and all else as it stood');
			assert.equal(s.ledger.size, before.size + 3);
			s.ledger.rollback(before.size);
			assertUntouched(s, before);
		}
	}
});

test('the spaces have given: a list tried in vain stands in one column again, then a picture is asked, and the step tells both beside the why; no factor is tried', () => {
	const [set, looked] = ['more, list in 2', 'last at 0.85, list in 2'];
	const either = (now) => (now.columns > 1 || (now.tall > 0 && now.tall < 700) ? SAVED : THIN);
	const cases = [
		['a list alone, no sheet fewer', { list: LONG }, () => THIN, runOf(), [set, looked]],
		['a list alone, not firm', { list: LONG }, either, UNSETTLED, [set]],
		['a list and a picture, no sheet fewer', { list: LONG, picture: 700 }, () => THIN, runOf(), [set, looked, 'more, picture 560', 'last at 0.85, picture 560']],
		['a list and a picture, neither firm', { list: LONG, picture: 700 }, either, UNSETTLED, [set, 'more, picture 560']],
		// (150 px are held: 139.33 of 490 is more than the 0.28 a picture may give)
		['a list, and a picture too small to give', { list: LONG, picture: 490 }, () => THIN, runOf(), [set, looked]],
	];
	for (const [name, own, ends, more, said] of cases) {
		const s = spaced(0.85, { ends, ...own });
		const before = asItStands(s);
		assert.equal(s.run({ spaces: false, more }), null, name);
		assert.deepEqual(s.said, ['last at 0.85', ...said], name);
		const tried = { list: 2, ...(own.picture === 700 ? { picture: s.log.el(s.pic), scale: 0.8 } : {}) };
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, tried, ...GIVEN }], name);
		assertUntouched(s, before, name);
		assert.equal(s.html.style.cssText, tokensAt(0.85), name);
	}
	// and where the picture gives after it, the answer is the picture's, and the list stands in one column
	const s = spaced(0.85, { ends: pictureFrom(400), list: LIST, picture: 500 });
	const answer = s.run({ spaces: false, more: runOf() });
	assert.deepEqual({ ...answer, run: null }, { run: null, factor: 1, picture: 0.821, from: 3, to: 2 });
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 120, room: 20, tried: { list: 2 }, saved: true, picture: s.log.el(s.pic), scale: 0.821, to: 2 }]);
	assert.deepEqual([s.list.hasAttribute('data-pe-end-cols'), s.html.style.cssText], [false, tokensAt(0.85)]);
});

test('the spaces have given: a page that its spaces would save is not asked of them: one look, no factor, no settle, and the step says why', () => {
	const pages = {
		'no picture on the sheet before': [{}, runOf()],
		// (135.33 px are asked of the list: 115 of its 200 could go)
		'a list too low to make the room': [{ list: LIST }, runOf()],
		'a list that says nothing of columns': [{ list: { ...LONG, may: null } }, runOf()],
		'a list, and no step that asks the holes again': [{ list: LONG }, undefined],
		// (150 px are held: 139.33 of 490 is more than the 0.28 a picture may give)
		'a picture that would have to go under the least it is drawn at': [{ picture: 490 }, runOf()],
		'a picture a hole\'s repair has drawn smaller already': [{ picture: 700, fitted: true }, runOf()],
		'no step that asks the holes again': [{ picture: 700 }, undefined],
	};
	for (const [name, [{ fitted, ...own }, more]] of Object.entries(pages)) {
		const make = () => {
			const s = stage({ ends: savedFrom(0.93), ...own });
			if (fitted) s.pic.setAttribute('data-pe-fitted', '80');
			return s;
		};
		assert.equal(make().run({ more }).factor, 0.93, `${name}: its spaces would`);
		const s = make();
		const before = asItStands(s);
		assert.equal(s.run({ spaces: false, more }), null, name);
		assert.deepEqual(s.said, ['last at 1'], name);
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, ...GIVEN }], name);
		assertUntouched(s, before, name);
	}
});

test('the spaces have given: a picture tried in vain is drawn at its own size again, told beside the why, and the spaces stay as they are', () => {
	const unfirm = { ...runOf(), numbered: { firm: false } };
	// 150 px held, 139.33 asked of 700: 0.8. (A page that saves no sheet so; one whose numbering then does not end firm, which is not looked at)
	for (const [ends, more, looks] of [[() => THIN, runOf(), 2], [({ tall }) => (tall < 700 ? SAVED : THIN), unfirm, 1]]) {
		const s = spaced(0.85, { ends, picture: 700 });
		const before = asItStands(s);
		assert.equal(s.run({ spaces: false, more }), null);
		assert.deepEqual(s.said, ['last at 0.85', 'more, picture 560', 'last at 0.85, picture 560'].slice(0, looks + 1));
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, tried: { picture: s.log.el(s.pic), scale: 0.8 }, ...GIVEN }]);
		assertUntouched(s, before);
		assert.equal(s.html.style.cssText, tokensAt(0.85));
	}
});

test('the spaces have given: a sheet is saved only where no hole more is left than stood, by their number and by what they leave empty, each alone', () => {
	// lastsheet.js, THE CONTRACT: "The sheet is saved only where the page then has no more holes left than it had, by their number as by what they
	// leave empty: what fewerHoles() kept the page for stays true of it." By what they leave empty: over 0.05 of a sheet more (HOLES_SLACK).
	const ask = (by, spaces, first, more) => {
		const s = stage(by === 'list' ? { ends: listSaves, list: LIST } : { ends: pictureFrom(400), picture: 500 });
		const before = asItStands(s);
		const answer = s.run({ spaces, first, more });
		if (answer) return answer[by] ?? null;
		assertUntouched(s, before);
		if (spaces === false) assert.deepEqual(s.steps(), [{ sheets: 3, held: 120, room: 20, tried: by === 'list' ? { list: 2 } : { picture: s.log.el(s.pic), scale: 0.821 }, ...GIVEN }]);
		return null;
	};
	// [the holes that stood, those with the picture or with the list in columns, saved where the spaces have given, saved by either on any other page]
	const cases = [
		[runOf(), runOf(), true, true],
		[runOf(0.4), runOf(0.4), true, true],
		[runOf(0.4), runOf(), true, true],
		[runOf(0.4), runOf(0.45), true, true], // as many, a little emptier
		[runOf(0.4), runOf(0.46), false, false], // as many, too much emptier: by what they leave empty alone
		[runOf(0.4, 0.3), runOf(0.75), true, true], // one fewer, a little emptier in all
		[runOf(0.4, 0.3), runOf(0.76), false, false], // one fewer and too much emptier
		[runOf(0.4), runOf(0.2, 0.2), false, true], // one more, no emptier: by their number alone
		[runOf(0.6), runOf(0.3, 0.1), false, true], // one more, and less empty than before
		[runOf(), runOf(0.05), false, true], // one where there was none, however small
		[runOf(), runOf(0), false, true],
		[null, runOf(0.05), false, true], // (a run that says nothing of holes left none)
		[null, runOf(), true, true],
		[runOf(), { ...runOf(), holes: null }, true, true],
	];
	for (const [first, more, given, any] of cases) {
		for (const [by, saves] of [['picture', 0.821], ['list', 2]]) {
			const about = `${by}: ${JSON.stringify(first && first.holes.left)} and then ${JSON.stringify(more.holes && more.holes.left)}`;
			assert.equal(ask(by, false, first, more), given ? saves : null, `the spaces have given: ${about}`);
			assert.equal(ask(by, undefined, first, more), any ? saves : null, `any other page: ${about}`);
		}
	}
});

/**
 * A page of four sheets whose last begins with a section behind a break the page asks for; the part before it ends with `held` px on the third sheet, the last
 * holds `last`. `smaller`: the sheets it comes to with its spaces at any factor under 1.
 */
function inParts(held, last, own = {}, smaller = 3) {
	let section = null;
	const s = stage({
		...own,
		ends: ({ factor }) => ({ sheets: factor < 1 ? smaller : 4, held: last, room: 0 }),
		styles: (node) => (node === section ? { breakBefore: 'page' } : null),
		boxes: (now, { foot, end }) => {
			const over = [boxOn(PITCH, 1, TOP + 900, 100), ...(now.sheets > 3 ? [boxOn(PITCH, 2, TOP, held)] : [])];
			const head = [boxOn(PITCH, now.sheets - 1, TOP, 30)];
			return new Map([[foot, over], [foot.childNodes[0], over], ...(section ? [[section, head], [section.childNodes[0], head]] : []), [end, [boxOn(PITCH, now.sheets - 1, TOP + 30, last - 30)]]]);
		},
	});
	section = s.text.insertBefore(h(s.doc, 'h2', { id: 'next' }, 'The next part'), s.end);
	return s;
}

test('the spaces have given: only the page\'s own last sheet is asked about, and only where the list or a picture could bring it back: elsewhere one look, and nothing is said', () => {
	// lastsheet.js, THE CONTRACT: "A part's end, which only the spaces bring back, is not asked about."
	const full = { sheets: 3, held: H / 4 + 0.5, room: 0 };
	const list = LONG;
	const pages = {
		'one sheet': [() => stage({ ends: () => ({ sheets: 1, held: 100, room: 0 }), picture: 500, list }), 0],
		'a last sheet over a quarter full': [() => stage({ ends: ({ tall, columns }) => (tall < 500 || columns > 1 ? SAVED : full), picture: 500, list }), 0],
		'a last sheet that is empty': [() => stage({ ends: () => ({ ...full, held: 0 }), picture: 500, list }), 0],
		// (where the spaces may give, a break is told and a part's end is asked for)
		'a last sheet behind a break': [() => stage({ ends: () => THIN, picture: 700, list, styles: (node, { end }) => (node === end ? { breakBefore: 'page' } : null) }), 1],
		'an earlier part\'s end that holds little, and a last sheet that is full': [() => inParts(60, 900, { list }), 1],
		'an earlier part\'s end that holds little, and a last sheet behind its break': [() => inParts(60, 100, { list }), 1],
	};
	for (const [name, [make, told]] of Object.entries(pages)) {
		const any = make();
		any.run({ more: runOf() });
		assert.equal(any.steps().length, told, `${name}, on any other page`);
		const s = make();
		const before = asItStands(s);
		assert.equal(s.run({ spaces: false, more: runOf() }), null, name);
		assert.deepEqual([s.said, s.steps()], [['last at 1'], []], name);
		assertUntouched(s, before, name);
	}
	// (the ground of the last two: the part is asked for, and its third sheet saved by the spaces)
	const part = inParts(60, 900);
	assert.deepEqual([part.run().to, part.steps()[0].part, part.steps()[0].held], [3, 3, 60]);
	// a last sheet exactly a quarter full is asked about here too
	const quarter = (own) => stage({ ends: ({ tall, columns }) => (tall < 800 || columns > 1 ? SAVED : { sheets: 3, held: H / 4, room: 100 }), picture: 800, ...own });
	assert.deepEqual([{}, { list }].map((own) => ((answer) => [answer.to, answer.list])(quarter(own).run({ spaces: false, more: runOf() }))), [[2, undefined], [2, 2]]);
});

test('the spaces have given: a page too heavy to be tried is said so, before anything of it is changed', () => {
	for (const [by, saves, own] of [['picture', 0.821, { ends: pictureFrom(400), picture: 500 }], ['list', 2, { ends: listSaves, list: LIST }]]) {
		for (const elements of [40001, 40000]) {
			const s = weighing(stage(own), elements);
			const before = asItStands(s);
			const answer = s.run({ spaces: false, more: runOf() });
			assert.equal(answer && answer[by], elements === 40000 ? saves : null, `${by}, ${elements} elements`);
			if (answer) continue;
			assert.deepEqual([s.said, s.steps()], [['last at 1'], [{ sheets: 3, held: 120, room: 20, saved: false, why: 'too heavy', elements: 40001 }]]);
			assertUntouched(s, before);
		}
	}
});

test('the spaces have given: no logbook is needed: a picture is taken back by the ledger alone', () => {
	// lastsheet.js, THE CONTRACT: "nothing is settled afresh, `settle` is not called and no logbook is needed"
	for (const from of [400, 0]) {
		const s = stage({ ends: pictureFrom(from), picture: 500, logbook: false });
		const before = asItStands(s);
		assert.equal(s.ledger.since(s.mark), null);
		const answer = s.run({ spaces: false, more: runOf() });
		assert.equal(answer && answer.picture, from ? 0.821 : null);
		if (!answer) assertUntouched(s, before);
	}
});

test('the spaces have given, and a layout fails: at the first look nothing is said; while a picture is tried the page is as it was, and nothing more is measured', () => {
	const failed = { turned: [], holes: null, numbered: null };
	for (const [failsFrom, more, said] of [
		[1, runOf(), ['last at 0.92']],
		[2, runOf(), ['last at 0.92', 'more, picture 410', 'last at 0.92, picture 410']],
		[Infinity, failed, ['last at 0.92', 'more, picture 410']],
		[Infinity, null, ['last at 0.92', 'more, picture 410']],
	]) {
		const s = spaced(0.92, { ends: pictureFrom(400), picture: 500, failsFrom });
		const before = asItStands(s);
		assert.equal(s.run({ spaces: false, more }), null);
		assert.deepEqual(s.said, said);
		assert.deepEqual(s.steps().map((step) => step.saved), failsFrom === 1 ? [] : [false]);
		assertUntouched(s, before);
	}
});

test('the spaces have given, and a layout fails while the list is tried: the step says that, no picture is tried after it, and the page is as it was', () => {
	for (const [failsFrom, more, said] of [[2, runOf(), ['more, list in 2', 'last at 0.92, list in 2']], [Infinity, UNMEASURED, ['more, list in 2']], [Infinity, null, ['more, list in 2']]]) {
		const s = spaced(0.92, { ends: (now) => (now.columns > 1 ? SAVED : pictureFrom(400)(now)), list: LIST, picture: 500, failsFrom });
		const before = asItStands(s);
		assert.equal(s.run({ spaces: false, more }), null);
		assert.deepEqual(s.said, ['last at 0.92', ...said]);
		assert.deepEqual(s.steps(), [{ sheets: 3, held: 120, room: 20, tried: { list: 2 }, saved: false, why: 'a layout failed' }]);
		assertUntouched(s, before);
	}
	// (after a list tried in vain a measure may fail in the picture's try: then both are told)
	const s = spaced(0.92, { ends: () => THIN, list: LONG, picture: 700, failsFrom: 3 });
	assert.equal(s.run({ spaces: false, more: runOf() }), null);
	assert.deepEqual(s.steps(), [{ sheets: 3, held: 150, room: 0, tried: { list: 2, picture: s.log.el(s.pic), scale: 0.8 }, saved: false, why: 'a layout failed' }]);
});

test('the spaces have given, and a layout fails while a picture is tried: the step says that', () => {
	// lastsheet.js, THE CONTRACT: "It logs the step 'last-sheet' with what it did and why not (...; 'a layout failed' where a measure did, which is
	// not the page saving nothing; ...)". Where the spaces may give, the layout after it fails as well, and that is what is said.
	const failed = { turned: [], holes: null, numbered: null };
	for (const [failsFrom, more] of [[2, runOf()], [Infinity, failed]]) {
		const any = stage({ ends: pictureFrom(400), picture: 500, failsFrom: 2 });
		any.run({ more });
		assert.equal(any.steps()[0].why, 'a layout failed', 'on any other page');
		const s = spaced(0.92, { ends: pictureFrom(400), picture: 500, failsFrom });
		s.run({ spaces: false, more });
		assert.equal(s.steps()[0].why, 'a layout failed');
	}
});

test('the spaces have given: what throws while a picture is tried goes through to settle.js, which takes the page back to its mark', () => {
	const s = spaced(0.92, { ends: pictureFrom(400), picture: 500 });
	assert.throws(() => s.run({ spaces: false, more: runOf(), throws: 'more' }), /broke/);
	s.ledger.rollback(s.mark);
	assert.equal(s.page(), s.fresh);
});

/**
 * Every way out of lastSheet() for a page whose spaces have given: [how it ends, the page, what run() is given besides `spaces: false`, what gives ('list', 'picture' or
 * null), whether the step says anything]. `more`: what every page of them has besides; its spaces stand at 0.92.
 */
function waysOfPicture(more) {
	const page = (ends, own = {}) => spaced(0.92, { ...more, ...own, ends });
	const either = (now) => (now.columns > 1 ? SAVED : pictureFrom(400)(now));
	const both = { list: LONG, picture: 500 };
	const fixed = (node, parts) => (node === parts.end ? { breakBefore: 'page' } : more.styles ? more.styles(node, parts) : null);
	return [
		['the first look fails', page(either, { ...both, failsFrom: 1 }), { more: runOf() }, null, false],
		['a last sheet that is full enough', page(() => ({ ...SAVED, sheets: 3 }), both), { more: runOf() }, null, false],
		['a last sheet behind a break', page(either, { ...both, styles: fixed }), { more: runOf() }, null, false],
		['too heavy', weighing(page(either, both), 40001), { more: runOf() }, null, true],
		['neither a list nor a picture', page(() => THIN), { more: runOf() }, null, true],
		['no step that asks the holes again', page(either, both), {}, null, true],
		['the list gives', page(either, both), { more: runOf() }, 'list', true],
		['the list alone gives', page(listSaves, { list: LONG }), { more: runOf() }, 'list', true],
		['a list in vain, a picture gives', page(pictureFrom(400), both), { more: runOf() }, 'picture', true],
		['a list that leaves a hole more, a picture gives', page(either, both), { first: runOf(0.4), more: [runOf(0.2, 0.2), runOf(0.4)] }, 'picture', true],
		['a list whose numbers do not come to rest, a picture gives', page(either, both), { more: [UNSETTLED, runOf()] }, 'picture', true],
		['a picture gives', page(pictureFrom(400), { picture: 500 }), { more: runOf() }, 'picture', true],
		['a list in vain', page(() => THIN, { list: LONG }), { more: runOf() }, null, true],
		['a list and a picture in vain', page(() => THIN, { list: LONG, picture: 700 }), { more: runOf() }, null, true],
		['both leave a hole more', page(either, both), { first: runOf(0.4), more: runOf(0.2, 0.2) }, null, true],
		['the numbers come to rest with neither', page(either, both), { more: UNSETTLED }, null, true],
		['a measure fails while the holes are asked of the list', page(either, both), { more: UNMEASURED }, null, true],
		['the look at the list in columns fails', page(either, { ...both, failsFrom: 2 }), { more: runOf() }, null, true],
		['a list in vain, and a measure fails while the holes are asked of the picture', page(pictureFrom(400), both), { more: [runOf(), UNMEASURED] }, null, true],
		['a list in vain, and the look at the picture fails', page(pictureFrom(400), { ...both, failsFrom: 3 }), { more: runOf() }, null, true],
	];
}

test('the spaces have given: whichever way it ends, the spaces stay as they are drawn, what gave is all that has changed, and where nothing gave the page is the one that was kept, to the letter', () => {
	// lastsheet.js, THE CONTRACT: "It answers null where it did nothing, the page as it was"; `spaces: false`: "the list or a picture alone may give for it; nothing is settled afresh"
	const wide = (node, { foot }) => (node === foot ? { marginBottom: '40px' } : null);
	// (the last: 140 px are wanted, and with the 4 for the rounding that is more than a picture of 500 px may give. The list may)
	const pages = [
		['the closing lines as they are', {}, true],
		['tight since the settle that stands', { tight: true }, true],
		['a space of 40 px above them', { styles: wide }, true],
		['and tight', { styles: wide, tight: true }, false],
	];
	for (const [kind, more, drawnSmaller] of pages) {
		for (const [name, s, how, gives, told] of waysOfPicture(more)) {
			const about = `${name}; ${kind}`;
			const before = asItStands(s);
			const answer = s.run({ ...how, spaces: false });
			const by = answer && (answer.list ? 'list' : 'picture');
			assert.equal(by, gives === 'picture' && !drawnSmaller ? null : gives, about);
			assert.equal(s.steps().length, told ? 1 : 0, `${about}: told once, or not at all where it is not asked`);
			assert.equal(s.html.style.cssText, tokensAt(0.92), `${about}: the spaces`);
			assert.equal(s.said.some((what) => /settle|at 0\.85|at 1/.test(what)), false, `${about}: no other factor, nothing settled afresh`);
			if (s.list) assert.equal(s.list.getAttribute('data-pe-end-cols'), by === 'list' ? '2' : null, about);
			if (s.pic) assert.equal(s.pic.hasAttribute('data-pe-fitted'), by === 'picture', about);
			if (answer) {
				assert.deepEqual([answer.factor, answer.from, answer.to, Object.keys(answer).length], [1, 3, 2, 5], about);
				assert.equal(s.steps()[0].saved, true, about);
				assert.equal(s.end.getAttribute('data-pe-tight'), '', `${about}: the closing lines tight`);
				assert.equal(s.foot.getAttribute('style'), more.styles && !more.tight ? 'margin-bottom: 0 !important;' : null, about);
				s.ledger.rollback(before.size);
			} else if (told) assert.equal(s.steps()[0].saved, false, about);
			assertUntouched(s, before, about);
		}
	}
});

test('each ending of lastSheet() for a page whose spaces have given was seen among them', () => {
	const said = new Set();
	for (const [, s, how] of waysOfPicture({})) {
		s.run({ ...how, spaces: false });
		for (const step of s.steps()) said.add(step.saved ? (step.list ? 'list' : 'picture') : step.why);
	}
	assert.deepEqual([...said].sort(), ['a layout failed', 'list', 'picture', 'the spaces have given already', 'too heavy']);
});
