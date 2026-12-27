/**
 * above-looks.test.mjs: two readers ask where the ink of a sheet ends, the look for holes (../measure/holes.js > lookAt)
 * and the look for where a cut rule ends (../measure/breaks.js > ruleEnds), and both pass over what stands above the foot
 * they know (../measure/above.js). Held here to their word: what they learn is what reading everything tells.
 *
 * WHAT IS PROVEN
 *   On some hundred sheets of every shape inkPages.mjs makes from a seed, each reader against a full reading that is this
 *   test's own (inkPages.mjs > readAll, feetOf: every text and every box, nothing passed over): how empty each sheet is,
 *   which text ends it (the room a hole is told with is reckoned from that text's own line), and the picture each cut rule
 *   is drawn with. That they read a small part of the page for it: without that the first proof would hold of a reader who
 *   passes over nothing. That a page which stays wider than its sheets is read whole, with the same answers. And, by hand,
 *   what the made-up pages leave out: a part that sticks out into the next column, a picture and a text, or two parts of
 *   the page, that end a sheet on one line, a text set by position in a box further out (no size of a box tells of it: the
 *   layout's walk notes such a part, and the readers trust no box around it; every other made-up page holds some, each in a
 *   block's tag set in a line of words, which the walk notes as well), a drawing that clips what it draws and one that does
 *   not.
 *   The two questions they ask of a box have their own file: above.test.mjs.
 *
 * A DIFFERENCE is told by its page's seed and its sheet: inkPage(seed) makes that page again.
 *
 * HOW TO CHANGE IT
 *   A reader that learns to pass over more must still pass the first two tests as they are. What a sheet is told empty by
 *   (roomOf) follows holes.js > lineFoot. A new shape goes into inkPages.mjs; one that no size of a browser's tells goes
 *   in at the end here. No node goes into an assertion, only what is asked of it (fakeDom.mjs > assertSame): one that
 *   failed with a box in it wrote the whole page out until the run was killed, and no test was named.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { inkLeaves, looseOf } from '../measure/above.js';
import { cutPaint, planBreaks, readBreaks } from '../measure/breaks.js';
import { closeHoles, NEAR } from '../measure/holes.js';
import { HOLE } from '../measure/paginate.js';
import { h } from './fakeDom.mjs';
import { EDGES_MOST, feetOf, inkPage, readAll, textsOf } from './inkPages.mjs';
import { laidView, on, place, SHEET, sheetsApi } from './t6-sheets.mjs';

/** The pages: thirty seeds, each with eight sheets or some more. */
const PAGES = Array.from({ length: 30 }, (_, at) => ({ seed: at + 1, ...inkPage(at + 1) }));

/** The boxes that are drawn with a rule down their side, and that rule as inkPages.mjs draws it. */
const RULED = 'details, blockquote, .tabs-container [role="tabpanel"]';
const RULE = ['rgb(9, 90, 180)', '3px'];

/** A few of a list, for a message. */
const few = (list) => list.slice(0, 8);

/** One look for holes: { listed, left, reads }. `listed`: every sheet it calls short, by sheet; `left`: those with their room. */
function lookOf(page, api = page.api) {
	const looks = [];
	page.reads();
	// (a try is a layout: none stays here, so the page is looked at once)
	const report = closeHoles(page.ctx, (why, read) => {
		if (why !== 'holes') return null;
		looks.push(why);
		read(api);
		return { sheets: api.sheets };
	}, new Map(), { tries: 0, most: 0, feet: 0 });
	const reads = new Set(page.reads());
	assert.equal(looks.length, 1, 'one look at a page nothing changes');
	const [listed] = page.ctx.log.read().steps.filter((step) => step.name === 'holes').at(-1).data.looks;
	const bySheet = (holes) => new Map(holes.map((hole) => [hole.sheet - 1, hole]));
	return { listed: bySheet(listed), left: bySheet(report.left), reads };
}

/** The room under a sheet's lowest ink: under a picture's foot, or under the foot of the line its lowest text stands in. */
function roomOf(page, ink) {
	if (!ink.node) return SHEET - ink.bottom;
	const leading = Number.parseFloat(page.win.getComputedStyle(ink.node.parentElement).lineHeight);
	return SHEET - ink.bottom - (leading - ink.height) / 2;
}

/** What a look says of a page's sheets that the full reading does not: a line for each difference; `told` counts what was held against it. */
function differences(page, look, told = {}) {
	const wrong = [];
	const lowest = readAll(page);
	for (let sheet = 0; sheet < page.sheets - 1; sheet += 1) {
		const say = (what) => wrong.push(`page ${page.seed}, sheet ${sheet + 1}: ${what}`);
		const ink = lowest[sheet] || { bottom: 0, height: 0, node: null };
		const empty = (SHEET - ink.bottom) / SHEET;
		const hole = look.listed.get(sheet);
		if (empty <= NEAR) {
			if (hole) say(`called ${hole.empty} empty, is ${empty}: full`);
			continue;
		}
		if (!hole) {
			if (empty > HOLE) say(`not called empty, is ${empty}`);
			continue;
		}
		told.empty = (told.empty || 0) + 1;
		if (hole.empty !== Math.round(empty * 100) / 100) say(`called ${hole.empty} empty, is ${empty}`);
		if (!look.left.has(sheet)) continue;
		const { room } = look.left.get(sheet);
		const is = roomOf(page, ink);
		told[ink.node ? 'text' : 'picture'] = (told[ink.node ? 'text' : 'picture'] || 0) + 1;
		// (a box around a picture may end a little under it, and then says how much room there is)
		if (ink.node ? room !== Math.floor(is) : room > is || room < is - EDGES_MOST - 1) say(`room for ${room} px, is ${is} under ${ink.node ? `<${ink.node.parentElement.localName}>` : 'a picture'}`);
	}
	return wrong;
}

/** The rules at a sheet's edge, where they draw nothing: as the engine reads them (held against pages in heads-edges.test.mjs). */
const edgesOf = (page, api = page.api) => readBreaks(page.ctx, planBreaks(page.ctx), api, true).edges;

/**
 * The author's rule that ends a ruled box and stands at a sheet's edge: the box's bar ends under the last thing the box
 * shows above it, on the box's last piece too (measure/breaks.js > ruleEnds). The last thing in the box, however many boxes
 * further in it stands, with no words after it. Null for a box that ends otherwise.
 */
function closingOf(box, edges) {
	const inside = box.querySelectorAll('*');
	const last = inside[inside.length - 1];
	if (!last || last.localName !== 'hr' || !edges.has(last)) return null;
	// (no words after it: the box's last text, in the order of the page, stands before the rule)
	for (let up = last; up !== box; up = up.parentElement) {
		for (let next = up.nextSibling; next; next = next.nextSibling) if (/\S/.test(next.nodeValue || '')) return null;
	}
	return last;
}

/**
 * What is no ink of a ruled box: every author's rule in it that a sheet's edge takes the paint from, and every box in it
 * that ends in such a rule, which holds the rule's room in its own box (measure/breaks.js > ruleEnds).
 */
function noInkOf(box, edges) {
	return new Set(box.querySelectorAll('*').filter((one) => (one.localName === 'hr' ? edges.has(one) : closingOf(one, edges) !== null)));
}

/** The ruled boxes of a page that stand on more than one sheet, and those that end in a rule at a sheet's edge. */
const cutBoxes = (page, edges = edgesOf(page)) => page.text.querySelectorAll(RULED).filter((box) => feetOf(box).length > (closingOf(box, edges) ? 0 : 1));

/** The rules that end above a sheet's foot, as the full reading tells them: [[box, picture]]. */
function cutsOf(page, edges = edgesOf(page)) {
	const paintOf = (box) => cutPaint(...RULE, feetOf(box, noInkOf(box, edges)), Boolean(closingOf(box, edges)));
	return cutBoxes(page, edges).map((box) => [box, paintOf(box)]).filter(([, paint]) => paint !== null);
}

/** What the look for the cut rules says that the full reading does not. */
function rulesApart(page, api = page.api) {
	const { cuts, edges } = readBreaks(page.ctx, planBreaks(page.ctx), api, true);
	const wrong = [];
	const known = new Map(cuts.map(({ box, paint }) => [box, paint]));
	for (const [box, paint] of cutsOf(page, edges)) {
		if (known.get(box) !== paint) wrong.push(`page ${page.seed}, <${box.localName}>: drawn ${known.get(box)}\n  is to be ${paint}`);
		known.delete(box);
	}
	for (const [box, paint] of known) wrong.push(`page ${page.seed}, <${box.localName}>: drawn ${paint}, and has nothing to leave out`);
	return wrong;
}

test('the look for holes tells of every sheet what reading the whole page tells, and reads a small part of it', () => {
	const wrong = [];
	const told = {};
	let texts = 0;
	let read = 0;
	for (const page of PAGES) {
		const look = lookOf(page);
		wrong.push(...differences(page, look, told));
		texts += textsOf(page).length;
		read += look.reads.size;
	}
	assert.deepEqual(few(wrong), [], `${wrong.length} differences`);
	// (so much was held against the full reading: how empty a sheet is, and which text or picture ends it)
	assert.ok(told.empty > 200 && told.text > 120 && told.picture > 20, JSON.stringify(told));
	assert.ok(read * 4 < texts, `${read} of ${texts} texts read`);
});

test('the look for the cut rules ends each where reading the whole box ends it, and reads a small part of the box', () => {
	const wrong = [];
	let cut = 0;
	let texts = 0;
	let read = 0;
	for (const page of PAGES) {
		cut += cutsOf(page).length;
		page.reads();
		wrong.push(...rulesApart(page));
		const reads = new Set(page.reads());
		// (every text inside a box that a sheet cuts was read once; a box in such a box is counted with it)
		const inside = new Set(cutBoxes(page).flatMap((box) => textsOf(page, box)));
		texts += inside.size;
		read += [...inside].filter((node) => reads.has(node)).length;
	}
	assert.deepEqual(few(wrong), [], `${wrong.length} differences`);
	assert.ok(cut > 80, `${cut} rules cut`);
	assert.ok(read * 3 < texts, `${read} of ${texts} texts read`);
});

test('the pages of these tests hold what a reader who passes over boxes can be wrong about, many times each', () => {
	const shapes = {};
	for (const page of PAGES) for (const [name, count] of Object.entries(page.shapes)) shapes[name] = (shapes[name] || 0) + count;
	assert.ok(shapes.sheets >= 300, JSON.stringify(shapes));
	for (const name of ['beside', 'hangs', 'ties', 'pictures', 'nothing', 'placed']) assert.ok(shapes[name] >= 20, JSON.stringify(shapes));
	// (and of the cut rules, those that end where they do for a part drawn out of its place: with its words taken away they end elsewhere)
	const byPlaced = PAGES.flatMap((page) => {
		const edges = edgesOf(page);
		const placed = page.text.querySelectorAll('.placed').filter((one) => one.rects.length > 0);
		const drawn = cutsOf(page, edges);
		const nodes = placed.flatMap((one) => [one, one.firstChild]);
		const were = nodes.map((node) => node.rects);
		for (const node of nodes) place(node);
		const without = new Map(cutsOf(page, edges));
		nodes.forEach((node, at) => place(node, ...were[at]));
		return drawn.filter(([box, paint]) => without.get(box) !== paint);
	});
	assert.ok(byPlaced.length >= 10, `${byPlaced.length} rules end for such a part`);
	// (the pages without one tell their readers nothing: every block of theirs is trusted by its sizes alone)
	assert.deepEqual(PAGES.filter((page) => (page.api.loose === null) !== (page.text.querySelectorAll('.placed').length === 0)).map((page) => page.seed), []);
});

test('a page that stays wider than its sheets is read whole by both, and what they tell is the same', () => {
	for (const page of PAGES.slice(0, 5)) {
		const api = { ...page.api, cut: true };
		const texts = textsOf(page);
		const look = lookOf(page, api);
		assert.deepEqual(differences(page, look), []);
		assert.equal(texts.filter((node) => !look.reads.has(node)).length, 0, `page ${page.seed}: a text the look for holes did not read`);
		assert.deepEqual(rulesApart(page, api), []);
		const reads = new Set(page.reads());
		assert.equal(cutBoxes(page).flatMap((box) => textsOf(page, box)).filter((node) => !reads.has(node)).length, 0, `page ${page.seed}: a text of a cut box that was not read`);
	}
});

// ---------------------------------------------------------------- by hand

/**
 * A page of three sheets by hand: `build(tools)` gives its blocks. Tools: { doc, words(...rects) a paragraph of one text,
 * box(sizes, rects, ...inside) a division with these scroll sizes: { under, beside } px that hang out of it,
 * part(tag, attributes, rects, ...inside) any other element, with sizes that say nothing hangs out, label(rect) a text }.
 */
function byHand(build) {
	const view = laidView();
	const { doc, text } = view;
	const sized = (element, { under = 0, beside = 0 } = {}) => Object.assign(element, { clientWidth: 600, scrollWidth: 600 + beside, clientHeight: 500, scrollHeight: 500 + under });
	const words = (...rects) => {
		const node = place(doc.createTextNode('Words.'), ...rects);
		const element = h(doc, 'p');
		element.appendChild(node);
		return sized(place(element, ...rects));
	};
	const box = (sizes, rects, ...inside) => sized(place(h(doc, 'div', {}, ...inside), ...rects), sizes);
	const part = (tag, attributes, rects, ...inside) => sized(place(h(doc, tag, attributes, ...inside), ...rects));
	const label = (...rects) => place(doc.createTextNode('Label.'), ...rects);
	text.textContent = '';
	for (const one of build({ doc, words, box, part, label })) text.appendChild(one);
	const { createRange } = doc;
	const read = [];
	doc.createRange = () => {
		const range = createRange();
		const { selectNodeContents } = range;
		return Object.assign(range, { selectNodeContents: (node) => {
			read.push(node);
			selectNodeContents(node);
		} });
	};
	const { colOfX } = sheetsApi();
	const page = { ...view, ctx: view.contextFor({ paper: 'letter' }), sheets: 3, api: { ...sheetsApi({ sheets: 3 }), cut: false, shrink: 1, cols: () => colOfX }, reads: () => read.splice(0), lift: 0, seed: 'by hand' };
	page.emptyOn = () => {
		const { listed } = lookOf(page);
		return [0, 1].map((sheet) => (listed.has(sheet) ? listed.get(sheet).empty : null));
	};
	return page;
}

test('what sticks out of a box into the next column is that column\'s ink, however high the box stands on its own sheet', () => {
	// a box at the head of sheet 1 with a part beside it that begins in the next column, 450 px down; 540 px of words under it
	const page = (beside) => byHand(({ words, box }) => [
		box({ beside }, [on(0, 0, 90)], words(on(0, 0, 45)), words(on(1, 400, 450))),
		words(on(0, 500, 540)),
		words(on(1, 0, 90)),
		words(on(2, 0, 45)),
	]);
	assert.deepEqual(page(500).emptyOn(), [0.4, 0.5]);
	// (with sizes that say nothing sticks out the box is passed over: its boxes alone say nothing of the part)
	assert.deepEqual(page(0).emptyOn(), [0.4, 0.9]);
});

test('where a picture and a text end a sheet on one line, the picture ends it: there is no line whose foot stands lower', () => {
	const page = byHand(({ doc, words }) => [words(on(0, 425, 450)), place(h(doc, 'img'), on(0, 50, 450, { left: 300, width: 200 })), words(on(2, 0, 45))]);
	const [words, picture] = page.text.childNodes;
	page.css(words, { lineHeight: '125px' });
	assert.equal(lookOf(page).left.get(0).room, 450);
	// (the picture a px higher: the text's line is what ends the sheet, 50 px under its type)
	place(picture, on(0, 50, 449, { left: 300, width: 200 }));
	assert.equal(lookOf(page).left.get(0).room, 400);
});

test('of texts that end a sheet on one line the later part of the page has it, and in a part the text that stands first', () => {
	const page = byHand(({ doc, words }) => {
		const last = words(on(0, 425, 450, { left: 300, width: 100 }));
		const bold = place(h(doc, 'strong', {}, 'Bold.'), on(0, 425, 450, { left: 400, width: 100 }));
		place(bold.firstChild, ...bold.rects);
		last.appendChild(bold);
		return [words(on(0, 425, 450, { width: 200 })), last, words(on(2, 0, 45))];
	});
	const [before, last] = page.text.childNodes;
	// (by its line each says which it is: 20 px under its type, 50, 80)
	for (const [element, leading] of [[before, 65], [last, 125], [last.firstElementChild, 185]]) page.css(element, { lineHeight: `${leading}px` });
	assert.equal(lookOf(page).left.get(0).room, 450 - 50);
});

/**
 * The boxes of a page that are not trusted to hold what is in them, as the layout's walk notes them and hands them to
 * its readers (paginate.js > WHAT A WALK NOTES BESIDE): every element asked by its style.
 */
function looseOn(page) {
	const notes = [];
	for (const element of page.text.querySelectorAll('*')) {
		const how = inkLeaves(element.localName, page.win.getComputedStyle(element));
		if (how) notes.push([element, how]);
	}
	return looseOf(notes);
}

test('a text set by position from a box further out is ink too: the box it is written in has no size that says how low it stands, and the walk\'s note takes its trust', () => {
	// a card 500 px tall (position: relative) of two blocks: in the first, 300 px tall, a mark set at the card's foot; the second ends at 400
	const page = byHand(({ words, box }) => [
		box({}, [on(0, 0, 500)], box({}, [on(0, 0, 300)], words(on(0, 0, 290)), words(on(0, 466, 486))), words(on(0, 300, 396))),
		words(on(2, 0, 45)),
	]);
	const card = page.text.firstElementChild;
	const first = card.firstElementChild;
	const mark = first.lastElementChild;
	page.css(card, { position: 'relative' });
	page.css(mark, { position: 'absolute' });
	// (a reader that is told nothing passes over the first block, which ends 96 px above the words after it:
	// the sheet is called 56% empty where its lowest text leaves 46%)
	assert.deepEqual(page.emptyOn(), [0.56, 1]);
	page.api.loose = looseOn(page);
	assert.deepEqual([first, card, mark].map((one) => page.api.loose.has(one)), [true, true, false]);
	assert.deepEqual(page.emptyOn(), [0.46, 1]);
	// (and the mark alone is read for it: the paragraph before it in that block stands above, and is passed over)
	page.reads();
	lookOf(page);
	assert.equal(page.reads().includes(first.firstElementChild.firstChild), false);
});

test('a part of the page that holds a text set by position is read though its own boxes stand on a sheet that is full: the text may draw on another', () => {
	// a card at the head of sheet 1 (position: relative) with a mark set by position that draws on sheet 2, 450 px down;
	// words fill sheet 1 under the card, and sheet 2 has 90 px of words
	const page = byHand(({ words, box }) => [
		box({}, [on(0, 0, 300)], words(on(0, 0, 290)), words(on(1, 400, 450))),
		words(on(0, 300, 880)),
		words(on(1, 0, 90)),
		words(on(2, 0, 45)),
	]);
	const card = page.text.firstElementChild;
	const mark = card.lastElementChild;
	page.css(card, { position: 'relative' });
	page.css(mark, { position: 'absolute' });
	// (told nothing, the look passes over the card: every box of it stands on a sheet whose foot is known already)
	assert.deepEqual(page.emptyOn(), [null, 0.9]);
	page.api.loose = looseOn(page);
	assert.equal(page.api.loose.has(card), true);
	assert.deepEqual(page.emptyOn(), [null, 0.5]);
});

test('a rule ends at a text set by position too: the reader of a cut box trusts no box around it', () => {
	// a quote on two sheets: on the first a block 300 px tall with a mark set by position 600 px down, then words to 500
	const page = byHand(({ words, box, part }) => [
		part('blockquote', {}, [on(0, 100, SHEET), on(1, 0, 300)], box({}, [on(0, 100, 400)], words(on(0, 100, 390)), words(on(0, 600, 620))), words(on(0, 400, 500)), words(on(1, 0, 280))),
		words(on(2, 0, 45)),
	]);
	const quote = page.text.firstElementChild;
	const mark = quote.firstElementChild.lastElementChild;
	page.css(quote, { borderLeftStyle: 'solid', borderLeftWidth: RULE[1], borderLeftColor: RULE[0] });
	page.css(mark, { position: 'absolute' });
	const paint = (foot) => cutPaint(...RULE, [{ top: 100, height: SHEET - 100, foot }, { top: 0, height: 300, foot: 280 }]);
	const drawn = () => readBreaks(page.ctx, planBreaks(page.ctx), page.api, true).cuts.map(({ box, paint: picture }) => [box === quote, picture]);
	assert.deepEqual(drawn(), [[true, paint(500)]], 'told nothing, the reader ends the rule at the words');
	page.api.loose = looseOn(page);
	assert.deepEqual(drawn(), [[true, paint(620)]]);
});

test('a part drawn out of its place in a block that is set in a line is ink for both readers, whichever of the two the walk noted first', () => {
	// above.js > looseOf, read by the look for holes (holes.js > lookAt) and by the look for where a cut rule ends (breaks.js >
	// ruleEnds), each through holdsItsInk. A quote on two sheets: on the first a card 300 px tall, in it a block's tag set in a
	// line of its words and in that a mark set 600 px down by position; then words to 500. Sheet 2 has 280 px of words.
	const page = byHand(({ words, box, part }) => [
		part('blockquote', {}, [on(0, 100, SHEET), on(1, 0, 300)],
			box({}, [on(0, 100, 400)], words(on(0, 100, 370)), box({}, [on(0, 370, 390)], part('span', {}, [on(0, 370, 390)]), words(on(0, 600, 620)))),
			words(on(0, 400, 500)), words(on(1, 0, 280))),
		words(on(2, 0, 45)),
	]);
	const quote = page.text.firstElementChild;
	const card = quote.firstElementChild;
	const line = card.lastElementChild;
	const mark = line.lastElementChild;
	page.css(quote, { borderLeftStyle: 'solid', borderLeftWidth: RULE[1], borderLeftColor: RULE[0] });
	page.css(line, { display: 'inline' });
	page.css(mark, { position: 'absolute' });
	const paint = (foot) => cutPaint(...RULE, [{ top: 100, height: SHEET - 100, foot }, { top: 0, height: 300, foot: 280 }]);
	const drawn = () => readBreaks(page.ctx, planBreaks(page.ctx), page.api, true).cuts.map(({ box, paint: picture }) => [box === quote, picture]);
	// (told nothing, both end the sheet with the words at 500: 44% of it under them; it ends at 620, with 31%)
	assert.deepEqual([page.emptyOn(), drawn()], [[0.44, 0.69], [[true, paint(500)]]]);
	for (const notes of [[[line, 'line'], [mark, 'out']], [[mark, 'out'], [line, 'line']]]) {
		page.api.loose = looseOf(notes);
		assert.deepEqual([quote, card, line, mark].map((one) => page.api.loose.has(one)), [true, true, true, false]);
		assert.deepEqual([page.emptyOn(), drawn()], [[0.31, 0.69], [[true, paint(620)]]], `noted ${notes.map(([, how]) => how).join(', then ')}`);
	}
	// (as the walk asks the boxes of the page, by their styles)
	const loose = looseOn(page);
	assert.deepEqual([quote, card, line, mark].map((one) => loose.has(one)), [true, true, true, false]);
});

test('a drawing that clips what it draws is ink as far as its own box: a word set under its edge is not on paper, and is not read', () => {
	// a figure whose drawing ends 200 px down, with a label 400 px down that the drawing cuts off; and the same with words after the figure
	const made = (after) => byHand(({ words, box, part, label }) => {
		const text = part('text', {}, []);
		text.appendChild(label(on(0, 400, 420)));
		const blocks = [words(on(0, 0, 100)), box({}, [on(0, 100, 200)], part('svg', {}, [on(0, 100, 200)], text))];
		if (after) blocks.push(words(on(0, 250, 300)));
		return [...blocks, words(on(2, 0, 45))];
	});
	const clips = { overflowX: 'hidden', overflowY: 'hidden' };
	const opens = { overflowX: 'visible', overflowY: 'visible' };
	const emptyWith = (page, style) => {
		page.css(page.text.querySelector('svg'), style);
		page.api.loose = looseOn(page);
		return page.emptyOn()[0];
	};
	// (the figure ends the sheet, so it is read: the drawing's own box is its ink, 78% of the sheet under it)
	assert.equal(emptyWith(made(false), clips), 0.78);
	// (one that lets its ink out is read like anything else: the label is the sheet's lowest ink)
	assert.equal(emptyWith(made(false), opens), 0.53);
	// (with words after the figure, a figure that holds a clipping drawing is passed over...)
	const page = made(true);
	assert.equal(emptyWith(page, clips), 0.67);
	assert.equal(page.api.loose === null, true, 'no box of this page loses its trust');
	// (...and one whose drawing lets its ink out is not: the walk notes the drawing, as paginate.js does for a drawing it does not enter)
	const open = made(true);
	open.css(open.text.querySelector('svg'), opens);
	const figure = open.text.querySelector('svg').parentElement;
	assert.equal(open.emptyOn()[0], 0.67, 'told nothing, the reader passes over the figure');
	open.api.loose = looseOf([[open.text.querySelector('svg'), 'out']]);
	assert.equal(open.api.loose.has(figure), true);
	assert.equal(open.emptyOn()[0], 0.53);
});

test('a shape of a clipping drawing that the browser tells of on another sheet does not end a rule there', () => {
	// a quote on two sheets: words to 500 on the first; on the second a displayed formula whose stretched brace is a
	// shape far wider than the formula, clipped to it, and told by the browser in the column before, 700 px down
	const page = byHand(({ words, part }) => {
		const brace = part('path', {}, [on(0, 700, 720)]);
		const formula = part('span', { class: 'katex-display' }, [on(1, 0, 100)], part('svg', {}, [on(1, 20, 60)], brace));
		return [part('blockquote', {}, [on(0, 100, SHEET), on(1, 0, 300)], words(on(0, 100, 500)), formula), words(on(2, 0, 45))];
	});
	const quote = page.text.firstElementChild;
	const svg = page.text.querySelector('svg');
	page.css(quote, { borderLeftStyle: 'solid', borderLeftWidth: RULE[1], borderLeftColor: RULE[0] });
	const paint = (foot) => cutPaint(...RULE, [{ top: 100, height: SHEET - 100, foot }, { top: 0, height: 300, foot: 100 }]);
	const drawn = () => readBreaks(page.ctx, planBreaks(page.ctx), page.api, true).cuts.map(({ box, paint: picture }) => [box === quote, picture]);
	page.css(svg, { overflowX: 'hidden', overflowY: 'hidden' });
	assert.deepEqual(drawn(), [[true, paint(500)]], 'the rule ends with the words of the first sheet');
	// (a drawing that lets its ink out is read: its shape is drawn where the browser says)
	page.css(svg, { overflowX: 'visible', overflowY: 'visible' });
	assert.deepEqual(drawn(), [[true, paint(720)]]);
});

// ---------------------------------------------------------------- what is not displayed

/** Every text in an element, in the page's order. */
function textsIn(element) {
	const texts = [];
	const walk = (node) => {
		for (const kid of node.childNodes) {
			if (kid.nodeType === 3) texts.push(kid);
			else if (kid.nodeType === 1) walk(kid);
		}
	};
	walk(element);
	return texts;
}

/**
 * A page of three sheets with a set of two panels on the first: the panel that is shown ends 400 px down, the
 * other is not displayed and has no box, nor has anything in it. `display`: what the style of that panel says.
 * Returns the page with `dark`, the texts in the panel without a box, and `lit`, the last text of the one shown.
 */
function panelsPage(display, tag = 'div') {
	const page = byHand(({ doc, words, box, part }) => {
		const unseen = () => {
			const paragraph = h(doc, 'p');
			paragraph.appendChild(place(doc.createTextNode('Words nobody sees.')));
			return place(paragraph);
		};
		const shown = part('div', { role: 'tabpanel' }, [on(0, 0, 400)], words(on(0, 0, 200)), words(on(0, 200, 400)));
		const other = place(h(doc, tag, { role: 'tabpanel' }, unseen(), place(h(doc, 'div', {}, unseen(), unseen()))));
		return [box({}, [on(0, 0, 400)], shown, other), words(on(1, 0, 90)), words(on(2, 0, 45))];
	});
	const [shown, other] = page.text.firstElementChild.children;
	page.css(other, { display });
	page.dark = textsIn(other);
	page.lit = shown.lastElementChild.firstChild;
	return page;
}

test('a block that is not displayed is passed over by the look for holes with everything in it: none of its texts is asked where it stands, and the sheets are told as they are', () => {
	const page = panelsPage('none');
	assert.equal(page.dark.length, 3);
	const { reads } = lookOf(page);
	assert.equal(page.dark.filter((text) => reads.has(text)).length, 0, 'no text of the panel that is not displayed is read');
	assert.equal(reads.has(page.lit), true, 'the lowest text of the sheet is');
	assert.deepEqual(page.emptyOn(), [0.56, 0.9]);
});

test('a block with no box of its own that is displayed all the same is read as before: what is in it may draw', () => {
	// (display: contents, and whatever else gives a box no box while what is in it is laid out)
	for (const display of ['contents', 'block']) {
		const page = panelsPage(display);
		const { reads } = lookOf(page);
		assert.equal(page.dark.every((text) => reads.has(text)), true, display);
	}
});

test('what is not a block is asked nothing more than before: a span that is not displayed costs the reading of its words, and never an answer', () => {
	const page = panelsPage('none', 'span');
	const { reads } = lookOf(page);
	assert.equal(page.dark.every((text) => reads.has(text)), true);
	assert.deepEqual(page.emptyOn(), [0.56, 0.9]);
});

test('a part of the page that is not displayed is passed over as it stands among the others, whatever its tag: not one of its texts is asked where it stands', () => {
	// (the page's parts are what the look goes through first, one by one: a part is asked by its own style, a block or not)
	const looked = (display, tag) => {
		const page = byHand(({ doc, words }) => {
			const unseen = () => {
				const paragraph = h(doc, 'p');
				paragraph.appendChild(place(doc.createTextNode('Words nobody sees.')));
				return place(paragraph);
			};
			return [words(on(0, 0, 400)), place(h(doc, tag, { class: 'aside' }, unseen(), place(h(doc, 'div', {}, unseen())))), words(on(1, 0, 90)), words(on(2, 0, 45))];
		});
		const part = page.text.children[1];
		page.css(part, { display });
		const { reads } = lookOf(page);
		assert.deepEqual(page.emptyOn(), [0.56, 0.9], `${tag}, ${display}`);
		return textsIn(part).map((text) => reads.has(text));
	};
	for (const tag of ['div', 'section', 'span']) assert.deepEqual(looked('none', tag), [false, false], tag);
	// (displayed without a box of its own, a part is read as before)
	for (const tag of ['div', 'section', 'span']) assert.deepEqual(looked('contents', tag), [true, true], tag);
});

test('the reader of a cut rule passes over a block that is not displayed too, and ends the rule where reading the whole box ends it', () => {
	// a dropdown cut by the sheet: 300 px of words on sheet 1, then a block that is not displayed, and 90 px of words on sheet 2
	const build = (display) => {
		const page = byHand(({ doc, words, part }) => {
			const unseen = h(doc, 'p');
			unseen.appendChild(place(doc.createTextNode('Words nobody sees.')));
			const dark = place(h(doc, 'div', {}, place(unseen)));
			return [part('details', { open: '' }, [on(0, 0, SHEET), on(1, 0, 90)], words(on(0, 0, 300)), dark, words(on(1, 0, 90))), words(on(2, 0, 45))];
		});
		const box = page.text.firstElementChild;
		page.css(box, { borderLeftStyle: 'solid', borderLeftWidth: RULE[1], borderLeftColor: RULE[0] });
		const dark = box.children[1];
		page.css(dark, { display });
		return { page, dark: textsIn(dark) };
	};
	const hidden = build('none');
	hidden.page.reads();
	assert.deepEqual(rulesApart(hidden.page), []);
	const read = new Set(hidden.page.reads());
	assert.equal(hidden.dark.filter((text) => read.has(text)).length, 0, 'no text of the block that is not displayed is read');
	// (displayed without a box of its own, it is read as before)
	const contents = build('contents');
	contents.page.reads();
	assert.deepEqual(rulesApart(contents.page), []);
	const all = new Set(contents.page.reads());
	assert.equal(contents.dark.every((text) => all.has(text)), true);
});
