/**
 * tight-end.test.mjs: what stands at a page's end, and what is said of a page that cannot be measured. The last
 * sheet saved by a tighter colophon (../measure/breaks.js: tightenEnd with spaceBelow; what lastsheet.js asks
 * too: roomBefore, readTight and writeTight), the plan of a page that carries its marks already (resumePlan),
 * and the estimate (../measure/settle.js > estimate). The layout is made by hand (t6-sheets.mjs; t3-paper.mjs
 * does not go with it in one file: both give the fake page its boxes, and the first one to come stays).
 * Run with `node --test shared/lib/print/__tests__/tight-end.test.mjs`. (breaks.test.mjs has the first cases of
 * tightenEnd: a try that saves the sheet, one that does not, one that is not made.)
 *
 * HOW TO CHANGE IT
 *   A page that ends on a thin sheet is `endPage()`: say what stands above the colophon. A page whose room is
 *   asked for is `inkPage()`: say what stands on it, texts and pictures, and where. A new tag that draws without
 *   a letter (breaks.js > INK_BOX) is a row in INK. What a page ends with, box in box, is `reckoned()`: ask Chrome
 *   for the number first, on a page laid out in columns. A page whose blocks move when their spaces change is
 *   `flowingPage()`. A new rule of the estimate gets a page of blocks in `leftEmpty()`, which reads off how much
 *   paper the estimate leaves empty.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MARKS, planBreaks, readBreaks, readTight, resumePlan, roomBefore, tightenEnd, writeBreaks, writeTight } from '../measure/breaks.js';
import { textArea } from '../measure/constants.js';
import { BODY, UNIT } from '../measure/landscape.js';
import { estimate, settle } from '../measure/settle.js';
import { MADE } from '../page.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { laidView, on, PITCH, place, SHEET, sheetsApi } from './t6-sheets.mjs';
import { toldGuard } from './told.mjs';

/** The space above a tight colophon, in px (9pt; 20pt above any other). */
const TIGHT = 12;

// ---------------------------------------------------------------- the last sheet

/**
 * A page of two sheets that ends with a colophon `held` px down the second. `above(doc)` gives what stands before
 * it. `after` is how many sheets the page has once the colophon is tight (null: that measure fails), `first` how
 * many before (null: the first measure fails). `run()` is tightenEnd() under the watch of told.mjs.
 */
function endPage({ above = () => [], held = 100, first = 2, after = 1, colophon = true } = {}) {
	const view = laidView();
	const { doc, text } = view;
	text.textContent = '';
	for (const block of above(doc)) text.appendChild(block);
	const end = h(doc, 'div', { class: 'pe-colophon', [MADE]: '' }, 'Printed today.');
	if (colophon) text.appendChild(place(end, on(1, held - 30, held)));
	const ctx = view.contextFor({});
	const before = pageText(doc);
	const guard = toldGuard(ctx);
	const whys = [];
	const measureOnce = (why, read) => {
		guard.measured(why);
		whys.push(why);
		const sheets = whys.length > 1 ? after : first;
		if (sheets === null) return null;
		const answer = read ? read(sheetsApi({ sheets })) : undefined;
		return { sheets, answer };
	};
	const run = () => {
		const answer = tightenEnd(ctx, measureOnce);
		guard.done();
		return answer;
	};
	return { ...view, ctx, end, before, whys, run };
}

/** A block that ends `below` px above what follows it, by its margin. */
const block = (view, element, below) => view.css(element, { marginBottom: `${below}px` });

/** What was written on an element's margin, or ''. */
const given = (element) => [element.style.getPropertyValue('margin-bottom'), element.style.getPropertyPriority('margin-bottom')].join(' ').trim();

test('the last sheet is looked at once, and tightened only when it is at most 55% full', () => {
	for (const [held, tried] of [[1, true], [SHEET * 0.55, true], [SHEET * 0.55 + 1, false], [SHEET, false]]) {
		const { doc, before, whys, run } = endPage({ held });
		assert.equal(run(), tried, `${held} px down the sheet`);
		assert.deepEqual(whys, tried ? ['tighten', 'tighten'] : ['tighten']);
		if (!tried) assert.equal(pageText(doc), before);
	}
});

test('the space is given back in the round that sees room for it on the last sheet, with the margin above it as it was', () => {
	for (const still of [false, true]) {
		const view = endPage({ above: (doc) => [place(h(doc, 'div', { style: 'color: red; margin-bottom: 24px' }, 'A card.'), on(1, 0, 60))] });
		const { ctx, doc, end } = view;
		const [card] = view.text.children;
		block(view, card, 24);
		assert.equal(view.run(), true);
		assert.equal(given(card), '0 important');
		const plan = planBreaks(ctx);
		const round = (held, col = 0) => {
			place(end, on(col, held - 30, held));
			return writeBreaks(ctx, plan, readBreaks(ctx, plan, sheetsApi({ sheets: 1 }), still), still);
		};
		const marksOf = (...at) => round(...at).marks.map(({ mark }) => mark);
		const tight = pageText(doc);
		// (a tenth of the sheet is free besides what the space above the lines and the card's margin take: 14.67 px)
		const limit = SHEET - SHEET * 0.1 - (11 * 96) / 72;
		assert.deepEqual([marksOf(SHEET - 2), marksOf(limit + 1), marksOf(limit - 1, 1)], [[], [], []], 'a full sheet, one that is nearly so, and lines that stand on another sheet than the last');
		assert.equal(pageText(doc), tight, 'the closing lines stand tight');
		const mark = ctx.ledger.mark();
		const { changed, marks } = round(limit - 1);
		assert.deepEqual([changed, marks.map((one) => one.mark)], [0, ['-data-pe-tight']], 'it moves nothing but the lines: no round more for it');
		assert.deepEqual([end.hasAttribute(MARKS.tight), given(card), card.style.getPropertyValue('color')], [false, '24px', 'red']);
		assert.deepEqual(marksOf(limit - 1), [], 'and nothing more is given back');
		// (a trial that is taken back takes this back with it, and the next round may give the space again)
		ctx.ledger.rollback(mark);
		assert.equal(pageText(doc), tight);
		assert.deepEqual(marksOf(limit - 1), ['-data-pe-tight']);
		ctx.ledger.restore();
		assert.equal(pageText(doc), view.before, 'the page is as the site made it');
	}
});

test('nothing is tried on a page of one sheet, on one whose colophon is not on its last sheet, or where the colophon has no box', () => {
	const one = endPage({ first: 1 });
	place(one.end, on(0, 70, 100));
	assert.equal(one.run(), false);
	const back = endPage({ first: 3 });
	assert.equal(back.run(), false, 'the colophon stands on the second sheet of three');
	const hidden = endPage();
	place(hidden.end);
	assert.equal(hidden.run(), false);
	for (const { whys, doc, before } of [one, back, hidden]) {
		assert.deepEqual(whys, ['tighten']);
		assert.equal(pageText(doc), before);
	}
});

test('a page without a colophon is not measured at all', () => {
	const { whys, run, doc, before } = endPage({ colophon: false });
	assert.equal(run(), false);
	assert.deepEqual(whys, []);
	assert.equal(pageText(doc), before);
});

test('a colophon that is tight already is said to be, without a measure', () => {
	const { ctx, end, run, whys } = endPage();
	ctx.ledger.attr(end, MARKS.tight, '');
	assert.equal(run(), true);
	assert.deepEqual(whys, []);
	assert.equal(ctx.ledger.size, 1);
});

test('a sheet that is saved is said to be: the mark stays, with the sheet it saved in the log', () => {
	const { ctx, end, run, log, doc, before } = endPage();
	assert.equal(run(), true);
	assert.equal(end.getAttribute(MARKS.tight), '');
	const steps = log.read().steps.filter((step) => step.name === 'break-marks');
	assert.deepEqual(steps.map((step) => step.data.marks.map((mark) => [mark.mark, mark.why])), [[[MARKS.tight, 'saves sheet 2']]]);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('a measure that fails leaves the page as it was, whether it is the look or the try', () => {
	const look = endPage({ first: null });
	assert.equal(look.run(), false);
	assert.deepEqual(look.whys, ['tighten']);
	const tried = endPage({ after: null, above: (doc) => [place(h(doc, 'div', { style: 'color:red' }, 'A box.'), on(1, 0, 40))] });
	block(tried, tried.text.firstElementChild, 24);
	assert.equal(tried.run(), false);
	assert.deepEqual(tried.whys, ['tighten', 'tighten']);
	for (const { ctx, doc, before, log } of [look, tried]) {
		assert.equal(ctx.ledger.size, 0);
		assert.equal(pageText(doc), before);
		assert.deepEqual(log.read().steps, [], 'and nothing is said to be saved');
	}
});

test('the space below what ends right above the colophon is given up with the colophon\'s own', () => {
	const view = endPage({ above: (doc) => [place(h(doc, 'p', {}, 'Words.'), on(1, 0, 20)), place(h(doc, 'div', {}, 'A box.'), on(1, 20, 40))] });
	const [para, box] = view.text.children;
	block(view, para, 30);
	block(view, box, 24);
	assert.equal(view.run(), true);
	assert.equal(given(box), '0 important');
	assert.equal(given(para), '', 'a block further up keeps its space');
});

test('a space no larger than the tight colophon\'s own is not touched, a larger one is', () => {
	for (const [below, expected] of [[0, ''], [TIGHT, ''], [TIGHT + 0.5, '0 important'], [60, '0 important']]) {
		const view = endPage({ above: (doc) => [place(h(doc, 'p', {}, 'Words.'), on(1, 0, 20))] });
		const [para] = view.text.children;
		block(view, para, below);
		assert.equal(view.run(), true);
		assert.equal(given(para), expected, `${below} px`);
	}
});

test('through boxes that are open below, the last blocks in them give up their space too, four deep at the most', () => {
	const view = endPage({ above: (doc) => [h(doc, 'div', {}, h(doc, 'div', {}, h(doc, 'div', {}, h(doc, 'div', {}, h(doc, 'p', {}, 'Words.')))))] });
	const chain = [];
	for (let one = view.text.firstElementChild; one; one = one.firstElementChild) chain.push(one);
	assert.equal(chain.length, 5);
	for (const one of chain) block(view, place(one, on(1, 0, 20)), 20);
	assert.equal(view.run(), true);
	assert.deepEqual(chain.map(given), ['0 important', '0 important', '0 important', '0 important', '']);
});

test('a box closed below by a padding or a border gives up its own space, and what stands in it keeps its', () => {
	for (const closed of [{ paddingBottom: '1px' }, { borderBottomWidth: '1px' }]) {
		const view = endPage({ above: (doc) => [place(h(doc, 'div', {}, place(h(doc, 'p', {}, 'Words.'), on(1, 0, 20))), on(1, 0, 30))] });
		const [box] = view.text.children;
		view.css(box, closed);
		block(view, box, 20);
		block(view, box.firstElementChild, 20);
		assert.equal(view.run(), true);
		assert.deepEqual([given(box), given(box.firstElementChild)], ['0 important', ''], JSON.stringify(closed));
	}
});

test('what has no box is passed over: a hidden block before the colophon, a hidden last child of the box', () => {
	const view = endPage({ above: (doc) => [place(h(doc, 'div', {}, place(h(doc, 'p', {}, 'Words.'), on(1, 0, 20)), h(doc, 'i')), on(1, 0, 20)), h(doc, 'a'), h(doc, 'div', {}, 'Hidden.')] });
	const [box, , hidden] = view.text.children;
	const [para, last] = box.children;
	for (const one of [box, hidden, para, last]) block(view, one, 20);
	assert.equal(view.run(), true);
	assert.deepEqual([box, para, last, hidden].map(given), ['0 important', '0 important', '', '']);
});

test('a try that saves nothing gives every space back to the letter, one the page set itself included', () => {
	const view = endPage({ after: 2, above: (doc) => [h(doc, 'div', { style: 'margin-bottom:40px;color:red' }, h(doc, 'p', {}, 'Words.'))] });
	const [box] = view.text.children;
	block(view, place(box, on(1, 0, 20)), 40);
	block(view, place(box.firstElementChild, on(1, 0, 20)), 20);
	const styles = [];
	view.ctx.ledger.watch(() => styles.push(box.getAttribute('style')));
	assert.equal(view.run(), false);
	assert.ok(styles.length >= 3, 'the try was made: the mark and two spaces');
	assert.equal(pageText(view.doc), view.before);
	assert.equal(box.getAttribute('style'), 'margin-bottom:40px;color:red');
	assert.equal(box.firstElementChild.hasAttribute('style'), false);
	assert.equal(view.end.hasAttribute(MARKS.tight), false);
	assert.equal(view.ctx.ledger.size, 0);
});

/** Text on the sheet before, ending `lowest` px down it, and a block on the last sheet above the colophon. */
function endWithText(lowest, held, options = {}) {
	const view = endPage({
		held,
		above: (doc) => [h(doc, 'p', {}, 'Words on the sheet before.'), h(doc, 'div', {}, 'The last box.')],
		...options,
	});
	const [para, box] = view.text.children;
	place(place(para, on(0, 0, lowest)).firstChild, on(0, lowest - 20, lowest));
	place(place(box, on(1, 0, 20)).firstChild, on(1, 0, 20));
	return { ...view, box };
}

test('no try is made where the sheet before cannot hold what the last one holds, by a px either way', () => {
	// (room at its foot, 14.67 px of the colophon's space and 4 px of slack against 100 px held)
	const asked = (room) => {
		const view = endWithText(SHEET - room, 100);
		view.run();
		return view.whys.length - 1;
	};
	assert.equal(asked(81), 0);
	assert.equal(asked(82), 1);
	assert.equal(asked(400), 1);
});

test('a sheet before that ends with a picture is read by the picture: no try where it leaves no room; where nothing at all can be read, the try is made', () => {
	const full = endPage({ above: (doc) => [place(h(doc, 'img', { src: 'a.png' }), on(0, 0, SHEET))] });
	assert.equal(full.run(), false);
	assert.equal(full.whys.length, 1, 'the picture reaches the sheet\'s foot: nothing of the last sheet could come back');
	const roomy = endPage({ above: (doc) => [place(h(doc, 'img', { src: 'a.png' }), on(0, 0, SHEET - 200))] });
	assert.equal(roomy.run(), true);
	assert.equal(roomy.whys.length, 2);
	// (a box that holds neither a letter nor a picture says nothing of where the ink ends)
	const bare = endPage({ above: (doc) => [place(h(doc, 'div', {}), on(0, 0, SHEET))] });
	assert.equal(bare.run(), true);
	assert.equal(bare.whys.length, 2);
});

test('what the block above the colophon gives up is reckoned with: a sheet it would save is tried', () => {
	// The last sheet holds 110 px: the box's 20, the 60 below it, the colophon's 30. Tight, 12 are left of the
	// 60: 62 px, and the sheet before has room for 70.
	const view = endWithText(SHEET - 70, 110);
	block(view, view.box, 60);
	assert.equal(view.run(), true);
	assert.equal(given(view.box), '0 important');
});

test('a block with bare words after it does not end right above the colophon: its space is not touched', () => {
	const view = endPage({ above: (doc) => [h(doc, 'div', {}, h(doc, 'p', {}, 'Words.'), 'Bare words that end the box.')] });
	const [box] = view.text.children;
	const [para] = box.children;
	place(box, on(1, 0, 60));
	block(view, place(para, on(1, 0, 20)), 20);
	place(box.childNodes[1], on(1, 40, 60));
	assert.equal(view.run(), true);
	assert.equal(given(para), '', 'its space is above the box\'s last line, not above the colophon');
});

test('the same by a px either way where a picture ends the sheet before, whether text stands over it or beside it', () => {
	// (what is held to: the room, 14.67 px of the colophon's space and 4 px of slack against 100 px held)
	const asked = (room, text = null) => {
		const view = endPage({
			above: (doc) => [
				...(text === null ? [] : [place(h(doc, 'p', {}, place(doc.createTextNode('Words.'), on(0, text - 20, text))), on(0, text - 20, text))]),
				h(doc, 'p', {}, place(h(doc, 'img', { src: 'a.png' }), on(0, 300, SHEET - room))),
			],
		});
		const saved = view.run();
		assert.equal(saved, view.whys.length === 2, 'what is tried here is saved');
		return view.whys.length - 1;
	};
	assert.deepEqual([asked(81), asked(82), asked(400)], [0, 1, 1], 'a picture alone');
	assert.deepEqual([asked(81, 200), asked(82, 200)], [0, 1], 'text above it');
	assert.deepEqual([asked(400, SHEET - 81), asked(400, SHEET - 82)], [0, 1], 'text that reaches further down than the picture');
});

test('the same by a px either way where the block above the colophon has a larger space below it', () => {
	// (60 px below the box, 12 above a tight colophon: 48 given; the room, those and 4 px of slack against 110 held)
	const asked = (room, held = 110) => {
		const view = endWithText(SHEET - room, held);
		block(view, view.box, 60);
		view.run();
		return view.whys.length - 1;
	};
	assert.deepEqual([asked(57), asked(58), asked(59)], [0, 1, 1]);
	assert.deepEqual([asked(58, 111), asked(59, 111)], [0, 1], 'and with a px more held');
});

test('the same by a px either way where a box keeps the space below its last block in', () => {
	// (24 px in the grid, whole, and 14.67 of the colophon's own; those, the room and 4 px of slack against 100 held)
	const asked = (room, display) => {
		const view = endWithText(SHEET - room, 100);
		const wrap = view.css(place(h(view.doc, 'div', {}), on(1, 0, 44)), { display });
		view.text.insertBefore(wrap, view.end);
		wrap.appendChild(view.box);
		block(view, view.box, 24);
		view.run();
		return view.whys.length - 1;
	};
	assert.deepEqual([asked(57, 'grid'), asked(58, 'grid')], [0, 1]);
	assert.deepEqual([asked(81, 'block'), asked(82, 'block')], [0, 1], 'and where a plain box lets it out');
});

test('the room is read in the look itself: no measure more, and none is asked for where the sheet is too full to try', () => {
	const seen = [];
	const reads = (held) => {
		const view = endWithText(SHEET - 400, held);
		const range = view.doc.createRange;
		let read = 0;
		view.doc.createRange = () => {
			read += 1;
			return range();
		};
		view.run();
		seen.push([view.whys.length, read]);
	};
	reads(100);
	reads(SHEET * 0.55 + 1);
	assert.deepEqual(seen, [[2, 1], [1, 0]]);
});

test('bare words between the last block and the colophon end the page: the block above them keeps its space', () => {
	const view = endPage({ above: (doc) => [place(h(doc, 'p', {}, 'Words.'), on(1, 0, 20)), place(doc.createTextNode('Bare words.'), on(1, 80, 100))], held: 150 });
	const [para] = view.text.children;
	block(view, para, 60);
	const { gives, below } = readTight(view.ctx, sheetsApi({ sheets: 2 }));
	assert.equal(view.run(), true);
	assert.deepEqual({ gives: Math.round(gives * 100) / 100, below: below.length, given: given(para) }, { gives: 14.67, below: 0, given: '' });
});

test('what stands out of the flow above the colophon does not end there: the block before it gives up its space', () => {
	// (The space between the paragraph and the colophon is the larger of their two, whatever is set beside them:
	// 60 px, and 60 again with the colophon's own made smaller.)
	const got = [{ position: 'absolute' }, { position: 'fixed' }, { float: 'right' }].map((values) => {
		const view = endWithText(SHEET - 70, 110);
		block(view, view.box, 60);
		view.text.insertBefore(view.css(place(h(view.doc, 'div', {}, 'A badge.'), on(1, 0, 20, { left: 500, width: 80 })), values), view.end);
		return [view.run(), given(view.box)];
	});
	assert.deepEqual(got, Array(3).fill([true, '0 important']));
});

test('a box that does not let the space below its last block out gives that space and the colophon\'s own', () => {
	// (In a box laid out as a flow of its own, a grid or a row of flexible boxes, the last block\'s margin stays inside:
	// between its words and the colophon stand 24 px and 20pt, and once both are written, nothing and 9pt. Chrome,
	// asked in columns, brought the end up by 38.66 px for each of the three, by 14.66 px for a plain box.)
	const got = ['flow-root', 'grid', 'flex'].map((display) => {
		const view = endWithText(SHEET - 70, 100);
		const { doc, text, box, end } = view;
		const wrap = place(h(doc, 'div', {}), on(1, 0, 60));
		text.insertBefore(view.css(wrap, { display }), end);
		wrap.appendChild(box);
		block(view, box, 24);
		const { gives } = readTight(view.ctx, sheetsApi({ sheets: 2 }));
		return [Math.round(gives * 100) / 100, view.run(), given(box)];
	});
	assert.deepEqual(got, Array(3).fill([38.67, true, '0 important']));
});

test('a landscape sheet before the last one takes nothing back: no try is made', () => {
	// (A turned piece stands on a sheet of its own, landscape.js: what follows it opens the next one, whatever
	// is free under it. The room there is none.)
	const turned = (doc) => {
		const cell = h(doc, 'td', {}, place(doc.createTextNode('Words.'), on(0, 280, 300)));
		const table = place(h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, place(cell, on(0, 270, 300))))), on(0, 0, 300));
		return place(h(doc, 'div', { class: UNIT, [MADE]: '' }, place(h(doc, 'div', { class: BODY, [MADE]: '' }, table), on(0, 0, 639))), on(0, 0, 639));
	};
	const view = endPage({ after: 2, above: (doc) => [turned(doc)] });
	view.css(view.text.firstElementChild, { breakBefore: 'page', breakAfter: 'page' }); // (css/print/_landscape.scss)
	assert.equal(view.run(), false);
	assert.equal(pageText(view.doc), view.before);
	assert.deepEqual(view.whys, ['tighten']);
});

test('a last sheet that is opened by a break the page asks for does not come back: no try is made', () => {
	// (holes.js > askedFor, of a sheet that opens "behind a break the page asked for: nothing comes back over it")
	const [before, heading, words] = [on(0, 0, 300), on(1, 0, 30), on(1, 42, 62)];
	const view = endPage({
		after: 2,
		above: (doc) => [[h(doc, 'p', {}, 'Words.'), before], [h(doc, 'h2', { id: 'last' }, 'The last section'), heading], [h(doc, 'p', {}, 'Words.'), words]].map(([block, rect]) => {
			place(block.firstChild, rect);
			return place(block, rect);
		}),
	});
	view.css(view.text.querySelector('h2'), { breakBefore: 'page' }); // (the option breaks: 'section', css/print/_headings.scss)
	assert.equal(view.run(), false);
	assert.equal(pageText(view.doc), view.before);
	assert.deepEqual(view.whys, ['tighten']);
});

// ---------------------------------------------------------------- the room at the foot of the sheet before

/** A page of paragraphs, each given the rects of its one text; `sheets` in all; roomBefore() asked from its last node. */
function textPage(sheets, ...paragraphs) {
	const view = laidView();
	const { doc, text } = view;
	text.textContent = '';
	for (const rects of paragraphs) {
		const para = h(doc, 'p', {}, 'Words.');
		place(para.firstChild, ...rects);
		text.appendChild(place(para, ...rects));
	}
	const from = h(doc, 'div', { class: 'pe-colophon' }, 'Printed today.');
	text.appendChild(from);
	const ctx = view.contextFor({});
	const room = (top = 0) => roomBefore(ctx, sheetsApi({ sheets }), from, top);
	return { ...view, ctx, from, room };
}

test('the room left is the sheet\'s height less the lowest text on the sheet before the last', () => {
	assert.equal(textPage(2, [on(0, 0, 20)], [on(0, 700, 720), on(0, 720, 740)], [on(1, 0, 20)]).room(), SHEET - 740);
	assert.equal(textPage(3, [on(0, 860, 880)], [on(1, 300, 320)], [on(2, 0, 20)]).room(), SHEET - 320, 'of the sheet before the last, not of the first');
	assert.equal(textPage(2, [on(0, 700, 740)]).room(-10), SHEET - 750, 'from where the sheet\'s text starts');
	assert.equal(textPage(2, [on(0, 880, 912)]).room(), 0, 'text that reaches past the foot leaves none, not less than none');
});

test('texts side by side: the lowest counts, whichever the page holds last', () => {
	assert.equal(textPage(2, [on(0, 600, 860)], [on(0, 600, 640)], [on(0, 600, 700)]).room(), SHEET - 860);
	assert.equal(textPage(2, [on(0, 600, 640)], [on(0, 600, 700)], [on(0, 600, 860)]).room(), SHEET - 860);
});

test('where nothing can be read the room is null: no text before, text further back only, a document without ranges', () => {
	assert.equal(textPage(2).room(), null);
	assert.equal(textPage(2, [on(1, 0, 20)]).room(), null, 'all of it on the last sheet');
	assert.equal(textPage(3, [on(0, 0, 20)], [on(2, 0, 20)]).room(), null, 'a sheet between them that shows no text');
	const without = textPage(2, [on(0, 0, 20)]);
	assert.equal(without.room(), SHEET - 20);
	without.doc.createRange = undefined;
	assert.equal(without.room(), null);
});

test('blank text, text that prints nowhere and text outside the article are passed over', () => {
	const made = textPage(2, [on(0, 0, 40)]);
	const { doc, text, article, from } = made;
	text.insertBefore(place(doc.createTextNode('\n  '), on(0, 880, 900)), from);
	text.insertBefore(h(doc, 'p', {}, 'Hidden words.'), from);
	text.insertBefore(place(h(doc, 'p', {}, 'Words of no height.'), on(0, 890, 890)), from);
	place(text.children[2].firstChild, on(0, 890, 890));
	const outside = h(doc, 'nav', {}, 'A menu beside the article.');
	place(outside.firstChild, on(0, 850, 870));
	article.parentElement.insertBefore(outside, article);
	assert.equal(made.room(), SHEET - 40);
});

test('text after the node that is asked from is not read, and that node\'s own neither', () => {
	const made = textPage(2, [on(0, 0, 40)]);
	const { doc, text, from } = made;
	place(from.firstChild, on(0, 600, 620));
	const after = h(doc, 'p', {}, 'Words after it.');
	place(after.firstChild, on(0, 700, 720));
	text.appendChild(after);
	assert.equal(made.room(), SHEET - 40);
	// (lastsheet.js asks from the last text of the page, not from an element)
	assert.equal(roomBefore(made.ctx, sheetsApi({ sheets: 2 }), after.firstChild, 0), SHEET - 620);
});

/** Counts how many texts a page is asked for: the answer of the function it gives. */
function textsAsked({ doc }) {
	let asked = 0;
	const range = doc.createRange;
	doc.createRange = () => {
		const one = range();
		const rects = one.getClientRects;
		one.getClientRects = () => {
			asked += 1;
			return rects();
		};
		return one;
	};
	return () => asked;
}

test('at most sixty pieces of text of that sheet are looked at, the nearest first', () => {
	const far = [on(0, 860, 880)];
	const near = (count) => Array.from({ length: count }, () => [on(0, 100, 120)]);
	assert.equal(textPage(2, far, ...near(59)).room(), SHEET - 880);
	const made = textPage(2, far, ...near(200), ...Array.from({ length: 80 }, () => [on(1, 0, 20)]));
	const asked = textsAsked(made);
	assert.equal(made.room(), SHEET - 120, 'the lowest of the sixty nearest');
	assert.equal(asked(), 80 + 60, 'those of the last sheet do not count towards the sixty');
});

test('the texts are read back to the first one of a sheet further back, no further', () => {
	const made = textPage(3, ...Array.from({ length: 200 }, () => [on(0, 0, 20)]), [on(1, 0, 20)], [on(1, 20, 40)], [on(2, 0, 20)]);
	const asked = textsAsked(made);
	assert.equal(made.room(), SHEET - 40);
	assert.equal(asked(), 4, 'the last sheet\'s, the two of the sheet before, and one more');
});

test('a paragraph that runs over the edge onto the last sheet leaves no room at the foot of the sheet before', () => {
	const made = textPage(2, [on(0, 0, 20), on(0, 20, 40)], [on(0, 840, 860), on(0, 860, 880), on(1, 0, 20), on(1, 20, 40)]);
	assert.equal(made.room(), SHEET - 880, '"the sheet\'s height less the lowest of the last pieces of text on it"');
});

test('a last paragraph split over the edge is no reason for a vain try', () => {
	const view = endPage({ after: 2, held: 80, above: (doc) => [h(doc, 'p', {}, 'Words above.'), h(doc, 'p', {}, 'A paragraph of six lines.')] });
	const [above, split] = view.text.children;
	place(place(above, on(0, 700, 780)).firstChild, on(0, 760, 780));
	const lines = [on(0, 820, 840), on(0, 840, 860), on(0, 860, 880), on(0, 880, 900), on(1, 0, 20), on(1, 20, 40)];
	place(place(split, on(0, 820, 900), on(1, 0, 40)).firstChild, ...lines);
	assert.equal(view.run(), false);
	assert.deepEqual(view.whys, ['tighten'], 'the look says it cannot be: no room is left there');
});

test('a page that no colophon closes, with its last paragraph cut over the last edge, is reckoned with the room there is', () => {
	// (A site may switch the colophon off, forms: { colophon: false }. lastsheet.js asks for the room from the text's
	// last node, which then is that paragraph's own text: "of a text that runs over the edge onto the last sheet, its
	// last line before the edge: such a sheet is full to its foot". A test above holds that the node that is asked
	// from is not read: where roomBefore() is made to read it, the last line of that one changes, to SHEET - 720.)
	const view = laidView();
	const { doc, text } = view;
	text.textContent = '';
	for (const rects of [[on(0, 0, SHEET - 600)], [on(0, SHEET - 588, SHEET - 20), on(1, 0, 40)]]) {
		const para = h(doc, 'p', {}, 'Words.');
		place(para.firstChild, ...rects);
		text.appendChild(place(para, ...rects));
	}
	// (what the fake page does not know, and lastsheet.js finds the text's last node by)
	for (const node of [text, text.lastElementChild]) Object.defineProperty(node, 'lastChild', { value: node.childNodes[node.childNodes.length - 1] });
	const perSheet = [{ n: 1, used: SHEET - 20, free: 20 }, { n: 2, used: 40, free: SHEET - 40 }];
	const measure = (ctx, { read } = {}) => ({
		exact: true, paper: 'letter', textArea: { w: 600, h: SHEET }, sheets: 2, blocks: [], perSheet, headings: new Map(), shrink: 1, ms: 0,
		answer: read ? read(sheetsApi({ sheets: 2 })) : undefined,
	});
	settle(view.contextFor({ paper: 'letter' }), { measure });
	const { data } = view.log.read().steps.find((step) => step.name === 'last-sheet');
	assert.deepEqual([data.sheets, data.held, data.room], [2, 40, 20]);
});

// ---------------------------------------------------------------- the same room, where no letter is

/** Every tag that draws without a letter (breaks.js > INK_BOX). */
const INK = ['img', 'svg', 'canvas', 'video', 'iframe', 'object', 'embed', 'hr', 'input', 'button', 'select', 'textarea'];

/**
 * A page of `sheets` sheets that ends with a colophon on the last one, its logo in it. `items(doc, view)` gives
 * what stands before it, in order, each placed. `room(top)` is roomBefore() as tightenEnd asks it, `tight()`
 * readTight() as lastsheet.js asks it.
 */
function inkPage(sheets, items, { held = 100 } = {}) {
	const view = laidView();
	const { doc, text } = view;
	text.textContent = '';
	for (const item of items(doc, view)) text.appendChild(item);
	const line = on(sheets - 1, held - 20, held);
	const end = h(doc, 'div', { class: 'pe-colophon', [MADE]: '' }, picture(doc, line), place(doc.createTextNode('Printed today.'), line));
	text.appendChild(place(end, on(sheets - 1, held - 30, held)));
	const ctx = view.contextFor({});
	const api = sheetsApi({ sheets });
	return { ...view, ctx, api, end, room: (top = 0) => roomBefore(ctx, api, end, top), tight: () => readTight(ctx, api) };
}

/** A picture in these pieces. */
function picture(doc, ...pieces) {
	return place(h(doc, 'img', { src: 'a.png' }), ...pieces);
}

/** A paragraph whose one text stands on these lines. */
function said(doc, ...rows) {
	return place(h(doc, 'p', {}, place(doc.createTextNode('Words.'), ...rows)), ...rows);
}

test('whatever draws without a letter is ink: pictures, drawings, films, rules, the controls of a form; a bare box is not', () => {
	for (const tag of INK) assert.equal(inkPage(2, (doc) => [said(doc, on(0, 80, 100)), place(h(doc, tag), on(0, 300, 700))]).room(), SHEET - 700, tag);
	for (const tag of ['div', 'p', 'table', 'span', 'figure', 'details']) assert.equal(inkPage(2, (doc) => [said(doc, on(0, 80, 100)), place(h(doc, tag), on(0, 300, 700))]).room(), SHEET - 100, `${tag}: a box that goes on over the edge reaches down to it whatever it holds`);
});

test('the lower of the two counts, the text or the picture, whichever the page holds last', () => {
	const pair = (textAt, pictureAt, first) => inkPage(2, (doc) => {
		const two = [said(doc, on(0, textAt - 20, textAt)), picture(doc, on(0, pictureAt - 200, pictureAt))];
		return first === 'text' ? two : two.reverse();
	}).room();
	for (const first of ['text', 'picture']) {
		assert.equal(pair(860, 500, first), SHEET - 860, `the text, ${first} first`);
		assert.equal(pair(500, 860, first), SHEET - 860, `the picture, ${first} first`);
		assert.equal(pair(700, 700, first), SHEET - 700, `one as low as the other, ${first} first`);
	}
	assert.equal(inkPage(2, (doc) => [picture(doc, on(0, 0, 880)), picture(doc, on(0, 0, 300))]).room(), SHEET - 880, 'of two pictures side by side the lower one, though it is read last');
});

test('a picture is read where no text is: a sheet of pictures has the room under the lowest', () => {
	assert.equal(inkPage(2, (doc) => [picture(doc, on(0, 0, 300)), picture(doc, on(0, 320, 640))]).room(), SHEET - 640);
	assert.equal(inkPage(2, (doc) => [picture(doc, on(0, 0, 640))]).room(-10), SHEET - 650, 'from where the sheet\'s text starts');
	assert.equal(inkPage(2, (doc) => [picture(doc, on(0, 0, SHEET + 12))]).room(), 0, 'past the foot: none, not less than none');
});

test('a picture on the last sheet says nothing of the sheet before, and hides none that stands there', () => {
	assert.equal(inkPage(2, (doc) => [said(doc, on(0, 80, 100)), picture(doc, on(1, 0, 60))]).room(), SHEET - 100);
	assert.equal(inkPage(2, (doc) => [picture(doc, on(0, 0, 640)), picture(doc, on(1, 0, 20)), picture(doc, on(1, 30, 60))]).room(), SHEET - 640);
	assert.equal(inkPage(2, (doc) => [picture(doc, on(1, 0, 60))]).room(), null, 'and alone it leaves nothing to read');
});

test('a picture cut over two sheets is read by its piece on the sheet before the last', () => {
	const cut = (sheets, ...pieces) => inkPage(sheets, (doc) => [said(doc, on(0, 80, 100)), picture(doc, ...pieces)]).room();
	assert.equal(cut(2, on(0, 600, SHEET), on(1, 0, 60)), 0, 'it goes on over the edge: no room at the foot');
	assert.equal(cut(3, on(0, 600, SHEET), on(1, 0, 200)), SHEET - 200, 'the end of one that starts further back');
	assert.equal(cut(3, on(0, 600, SHEET), on(1, 0, SHEET), on(2, 0, 60)), 0, 'one over three sheets');
	assert.equal(cut(3, on(0, 600, 800), on(2, 0, 60)), null, 'and none of it on that sheet: nothing is read');
	// (side by side with a lower one, which the page holds first: one that only begins further back ends no walk)
	assert.equal(inkPage(3, (doc) => [picture(doc, on(1, 0, 860)), picture(doc, on(0, 600, SHEET), on(1, 0, 200))]).room(), SHEET - 860);
});

test('a picture counts however deep it stands: in a paragraph, a list, a table\'s cell, a box of the edition\'s own', () => {
	const wraps = {
		'a link in a paragraph': (doc, pic) => h(doc, 'p', {}, h(doc, 'a', { href: '#' }, pic)),
		'a list': (doc, pic) => h(doc, 'ul', {}, h(doc, 'li', {}, 'An entry.'), h(doc, 'li', {}, h(doc, 'p', {}, pic))),
		'a cell': (doc, pic) => h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'one'), h(doc, 'td', {}, pic)))),
		'a box of the edition': (doc, pic) => h(doc, 'figure', { class: 'pe-anim', [MADE]: '' }, h(doc, 'div', {}, h(doc, 'div', {}, h(doc, 'div', {}, pic)))),
	};
	for (const [name, wrap] of Object.entries(wraps)) assert.equal(inkPage(2, (doc) => [said(doc, on(0, 80, 100)), wrap(doc, picture(doc, on(0, 300, 700)))]).room(), SHEET - 700, name);
});

test('what has no box or no height is passed over, and what stands before it is still read', () => {
	const made = inkPage(2, (doc) => [picture(doc, on(0, 0, 500)), picture(doc), place(h(doc, 'hr'), on(0, 890, 890)), h(doc, 'div', { hidden: '' }, h(doc, 'img')), place(h(doc, 'input', { type: 'hidden' }))]);
	assert.equal(made.room(), SHEET - 500);
	assert.equal(inkPage(2, (doc) => [picture(doc), place(h(doc, 'hr'), on(0, 890, 890))]).room(), null, 'and where nothing else stands, nothing is read');
	const cut = inkPage(2, (doc) => [picture(doc, on(0, 100, 500), on(1, 0, 0))]);
	assert.equal(cut.room(), SHEET - 500, 'a last piece of no height is no piece');
});

test('the pictures are asked from the page\'s end to the first one further back, however many the page has', () => {
	const far = 300;
	const made = inkPage(4, (doc) => [
		...Array.from({ length: far }, (_, k) => picture(doc, on(k < 150 ? 0 : 1, 100, SHEET))),
		picture(doc, on(2, 0, 200)), picture(doc, on(2, 200, 450)), picture(doc, on(2, 0, 300)), picture(doc, on(3, 0, 40)),
	]);
	const pictures = made.text.querySelectorAll('img');
	for (const one of pictures) one.asked = 0;
	assert.equal(made.room(), SHEET - 450);
	assert.equal(pictures.length, far + 5);
	assert.deepEqual(pictures.slice(0, far - 1).filter((one) => one.asked), [], 'none before the nearest one further back');
	assert.ok(pictures.slice(far - 1).every((one) => one.asked === 1), 'that one, those of the last two sheets and the logo once each');
});

test('ink further back only, on the last sheet only, or in a document without ranges: null, with pictures as with text', () => {
	assert.equal(inkPage(3, (doc) => [picture(doc, on(0, 0, 640)), said(doc, on(0, 700, 720)), picture(doc, on(2, 0, 20))]).room(), null);
	assert.equal(inkPage(2, () => []).room(), null, 'the logo in the colophon is on the last sheet');
	const without = inkPage(2, (doc) => [picture(doc, on(0, 0, 640))]);
	assert.equal(without.room(), SHEET - 640);
	without.doc.createRange = undefined;
	assert.equal(without.room(), null);
});

test('only the page\'s own text is searched for pictures; on a page without a text root, the whole article', () => {
	const made = inkPage(2, (doc) => [said(doc, on(0, 80, 100)), picture(doc, on(0, 100, 640))]);
	const badge = place(h(made.doc, 'img', { src: 'badge.png' }), on(0, 700, 800));
	made.article.insertBefore(badge, made.text);
	assert.equal(made.room(), SHEET - 640);
	assert.equal(roomBefore({ ...made.ctx, text: null }, made.api, made.end, 0), SHEET - 800);
	assert.equal(roomBefore({ ...made.ctx, text: null, root: null }, made.api, made.end, 0), SHEET - 100, 'with neither, the texts of the page alone');
});

test('on any page that runs in order the room is what a look at everything on that sheet gives', () => {
	let state = 7;
	const next = () => {
		state = (Math.imul(state, 1103515245) + 12345) >>> 0;
		return (state >>> 8) / 2 ** 24;
	};
	const below = (n) => Math.floor(next() * n);
	let nulls = 0;
	let byPicture = 0;
	for (let round = 0; round < 400; round += 1) {
		const sheets = 2 + below(3);
		const lows = { text: null, picture: null };
		/** Notes what stands on the sheet before the last, as anybody looking at it would. */
		const note = (kind, rects) => {
			for (const r of rects) if (r.height > 0 && Math.floor(r.left / PITCH) === sheets - 2) lows[kind] = Math.max(lows[kind] ?? 0, r.bottom);
			return rects;
		};
		let sheet = 0;
		const made = inkPage(sheets, (doc, view) => Array.from({ length: 1 + below(25) }, () => {
			if (sheet < sheets - 1 && next() < 0.12 * sheets) sheet += 1;
			const top = below(860);
			const rows = [on(sheet, top, Math.min(SHEET, top + 20 + below(300)))];
			// (one in eight goes on over the edge)
			if (sheet < sheets - 1 && next() < 0.125) {
				rows[0] = on(sheet, top, SHEET);
				sheet += 1;
				rows.push(on(sheet, 0, 20 + below(200)));
			}
			const kind = next();
			if (kind < 0.1) return picture(doc);
			if (kind < 0.15) return place(h(doc, 'hr'), on(sheet, 899, 899));
			// (set by position: into the text, anywhere, and it says nothing; into a box in the flow, and that takes its room)
			if (kind < 0.2) return view.css(next() < 0.5 ? picture(doc, on(below(sheets), 0, SHEET)) : said(doc, on(below(sheets), 0, SHEET)), { position: 'absolute' });
			if (kind < 0.25) return place(h(doc, 'div', {}, view.css(picture(doc, on(sheet, 0, SHEET)), { position: 'absolute' })), ...note('picture', [on(sheet, 0, Math.min(SHEET, 20 + top))]));
			if (kind < 0.55) return h(doc, 'p', {}, place(h(doc, INK[below(INK.length)]), ...note('picture', rows)));
			return said(doc, ...note('text', rows));
		}));
		const low = lows.text === null && lows.picture === null ? null : Math.max(lows.text ?? 0, lows.picture ?? 0);
		assert.equal(made.room(), low === null ? null : SHEET - low, `page ${round}`);
		nulls += low === null;
		byPicture += low !== null && low > (lows.text ?? 0);
	}
	assert.ok(nulls > 10 && byPicture > 100, `${nulls} pages with nothing there, ${byPicture} where a picture decides`);
});

test('what is set by position takes no room from what follows: the room read is at least the room there is', () => {
	const beside = {
		'a picture': (doc) => picture(doc, on(0, 500, 880, { left: 500, width: 80 })),
		'a text': (doc) => said(doc, on(0, 860, 880, { left: 500, width: 80 })),
		'a picture of no width': (doc) => picture(doc, on(0, 500, 880, { width: 0 })),
	};
	const read = (position) => Object.fromEntries(Object.entries(beside).map(([name, make]) => [name, inkPage(2, (doc, view) => [said(doc, on(0, 80, 100)), view.css(make(doc), { position })]).room()]));
	for (const position of ['absolute', 'fixed']) assert.deepEqual(read(position), { 'a picture': SHEET - 100, 'a text': SHEET - 100, 'a picture of no width': SHEET - 100 }, position);
	for (const position of ['static', 'relative', 'sticky']) assert.deepEqual(read(position), { 'a picture': SHEET - 880, 'a text': SHEET - 880, 'a picture of no width': SHEET - 100 }, `${position}: it stands in the flow; and what has no width draws nothing`);
});

test('the box in the flow that such ink is laid into takes its room: the ink counts as far down as that box ends', () => {
	// (a film over a box that its padding keeps open, a root's sign in its formula, a badge that hangs out of its box)
	const into = (foot, ink, ...wraps) => inkPage(2, (doc, view) => {
		const laid = view.css(ink(doc), { position: 'absolute' });
		return [said(doc, on(0, 80, 100)), place(h(doc, 'div', {}, wraps.reduce((inner, wrap) => wrap(doc, view, inner), laid)), on(0, 100, foot))];
	}).room();
	const inks = { 'a picture': (doc) => picture(doc, on(0, 300, 700)), 'a text': (doc) => said(doc, on(0, 680, 700)) };
	for (const [name, ink] of Object.entries(inks)) {
		assert.deepEqual([699, 700, 701, 880].map((foot) => into(foot, ink)), [699, 700, 700, 700].map((low) => SHEET - low), name);
		// (what stands in a box set by position is out of the flow with it, however it is set itself)
		const inFlow = (doc, view, inner) => place(h(doc, 'div', {}, inner), on(0, 300, 690));
		const out = (doc, view, inner) => view.css(place(h(doc, 'div', {}, inner), on(0, 300, 690)), { position: 'absolute' });
		assert.equal(into(650, ink, inFlow, out), SHEET - 650, `${name}, in a box in a box set by position: the outer one's box counts`);
	}
});

test('a box that goes on over the edge, ends further back or has no box says nothing for the ink laid into it', () => {
	const into = (...pieces) => inkPage(3, (doc, view) => [said(doc, on(0, 700, 720)), said(doc, on(1, 80, 100)), place(h(doc, 'div', {}, view.css(picture(doc, on(1, 300, 700)), { position: 'absolute' })), ...pieces)]).room();
	assert.equal(into(on(1, 100, 700)), SHEET - 700, 'the page they are held against');
	assert.equal(into(on(1, 100, SHEET), on(2, 0, 20)), SHEET - 100, 'it reaches down to the edge whatever it holds');
	assert.equal(into(on(0, 800, 850)), SHEET - 100);
	assert.equal(into(), SHEET - 100);
});

test('what is set by position ends no walk where it stands further back itself: the box it is laid into tells how far back that is', () => {
	// (texts and pictures are walked each by themselves: a walk that ends leaves what the other one finds)
	const badge = { text: [(doc) => said(doc, on(0, 500, 520)), 760], picture: [(doc) => picture(doc, on(0, 500, 580)), 720] };
	for (const [name, [make, others]] of Object.entries(badge)) {
		const held = (...pieces) => inkPage(3, (doc, view) => {
			const laid = view.css(make(doc), { position: 'absolute' });
			return [said(doc, on(1, 700, 720)), picture(doc, on(1, 730, 760)), pieces.length ? place(h(doc, 'div', {}, laid), ...pieces) : laid];
		}).room();
		assert.equal(held(), SHEET - 760, `a ${name} two sheets back, held last, laid into the text itself`);
		assert.equal(held(on(0, 480, SHEET), on(1, 0, 60)), SHEET - 760, 'into a box that goes on to the sheet before the last');
		assert.equal(held(on(0, 480, SHEET)), SHEET - others, `into one that ends two sheets back: the ${name}s are read no further`);
	}
	// (a formula's signs are laid into the formula: a page of mathematics is read back to the first one further back)
	const sign = (doc, view, piece) => place(h(doc, 'span', {}, view.css(picture(doc, piece), { position: 'absolute' })), piece);
	const made = inkPage(3, (doc, view) => [...Array.from({ length: 300 }, () => sign(doc, view, on(0, 100, 130))), said(doc, on(1, 700, 720)), sign(doc, view, on(1, 740, 760))]);
	const signs = made.text.querySelectorAll('img');
	for (const one of signs) one.asked = 0;
	assert.equal(made.room(), SHEET - 760);
	assert.deepEqual(signs.slice(0, 299).filter((one) => one.asked), [], 'none before the nearest one further back');
});

test('a picture of no width neither counts nor ends the walk, and one a px wide does both', () => {
	const page = (width) => inkPage(3, (doc) => [picture(doc, on(1, 0, 640)), picture(doc, on(0, 300, 880, { width }))]).room();
	assert.deepEqual([page(0), page(1)], [SHEET - 640, null]);
	const low = (width) => inkPage(2, (doc) => [said(doc, on(0, 80, 100)), picture(doc, on(0, 300, 880, { width }))]).room();
	assert.deepEqual([low(0), low(1)], [SHEET - 100, SHEET - 880]);
});

test('without a computed style nothing is taken for set by position, and a float counts as low as it reaches', () => {
	const made = inkPage(2, (doc, view) => [said(doc, on(0, 80, 100)), view.css(picture(doc, on(0, 500, 880)), { position: 'absolute' })]);
	assert.equal(made.room(), SHEET - 100);
	made.win.getComputedStyle = undefined;
	assert.equal(made.room(), SHEET - 880);
	assert.equal(inkPage(2, (doc, view) => [view.css(picture(doc, on(0, 0, 400)), { float: 'right' }), said(doc, on(0, 80, 100))]).room(), SHEET - 400, 'less than there is: what follows may stand beside it');
});

// ---------------------------------------------------------------- what tightening changes and gives, read and written

/** What 11pt are in px, the least a tight colophon gives. */
const GIVE = 44 / 3;

test('readTight is null where nothing can be tightened: no text, no colophon, a tight one, one without a box, one not on the last sheet', () => {
	const made = () => inkPage(2, (doc) => [said(doc, on(1, 0, 20))]);
	assert.equal(made().tight().colophon.className, 'pe-colophon', 'the page they are held against');
	const { ctx, api } = made();
	assert.equal(readTight({ ...ctx, text: null }, api), null);
	const none = made();
	none.end.remove();
	assert.equal(none.tight(), null);
	const already = made();
	already.end.setAttribute(MARKS.tight, '');
	assert.equal(already.tight(), null);
	const hidden = made();
	place(hidden.end);
	assert.equal(hidden.tight(), null);
	const back = made();
	assert.equal(readTight(back.ctx, sheetsApi({ sheets: 3 })), null, 'two sheets of three');
	const single = made();
	place(single.end, on(0, 70, 100));
	assert.equal(single.tight(), null);
	assertSame(readTight(single.ctx, sheetsApi({ sheets: 1 })).colophon, single.end, 'on a page of one sheet that sheet is the last');
});

test('readTight gives 11pt, or what a larger space right above the colophon has over the tight one', () => {
	for (const [below, gives, taken] of [[0, GIVE, 0], [TIGHT, GIVE, 0], [TIGHT + 0.5, GIVE, 1], [26, GIVE, 1], [TIGHT + GIVE, GIVE, 1], [27, 15, 1], [60, 48, 1], [-30, GIVE, 0]]) {
		const view = inkPage(2, (doc) => [said(doc, on(1, 0, 20)), said(doc, on(1, 20, 40))]);
		const [far, near] = view.text.children;
		block(view, far, 400);
		block(view, near, below);
		const tight = view.tight();
		assert.ok(Math.abs(tight.gives - gives) < 1e-9, `${below} px below it: ${tight.gives}, not ${gives}`);
		assertSame(tight.below, taken ? [near] : [], `${below} px below it`);
		assertSame(tight.colophon, view.end);
	}
});

test('of boxes open below, the largest space among them counts, down to the fourth; a closed one ends the way', () => {
	const nest = (spaces, closed = {}) => {
		const view = inkPage(2, (doc) => [spaces.slice().reverse().reduce((inner, _, k) => place(h(doc, k ? 'div' : 'p', {}, inner || 'Words.'), on(1, 0, 20)), null)]);
		const chain = [];
		for (let one = view.text.firstElementChild; one; one = one.firstElementChild) chain.push(one);
		chain.forEach((one, k) => block(view, one, spaces[k]));
		for (const [k, values] of Object.entries(closed)) view.css(chain[k], values);
		const { gives, below } = view.tight();
		return [Math.round(gives * 100) / 100, below.map((one) => chain.indexOf(one))];
	};
	assert.deepEqual(nest([20, 60]), [48, [0, 1]], 'the space of what stands in the box runs out below it');
	assert.deepEqual(nest([60, 20]), [48, [0, 1]]);
	assert.deepEqual(nest([0, 0, 0, 60]), [48, [3]], 'the fourth, and those that have none are not written on');
	assert.deepEqual(nest([20, 20, 20, 20, 100]), [14.67, [0, 1, 2, 3]], 'not the fifth');
	assert.deepEqual(nest([20, 60], { 0: { paddingBottom: '0.5px' } }), [14.67, [0]], 'a padding keeps the inner space in');
	assert.deepEqual(nest([30, 60], { 0: { borderBottomWidth: '1px' } }), [18, [0]], 'a rule too');
	assert.deepEqual(nest([20, 60, 90], { 1: { paddingBottom: '1px' } }), [48, [0, 1]], 'from there on in');
});

/**
 * What readTight() reckons with on a page whose text ends with what `make({ line, box, words })` gives (one or
 * several, in order): [px given, the spaces given up, from the outside in]. line(below, values, rect): a block of
 * one line with that space below it; box(values, ...inside): a box; both with these computed values.
 */
function reckoned(make) {
	const view = inkPage(2, (doc, { css }) => [make({
		line: (below, values = {}, rect = on(1, 0, 20)) => css(said(doc, rect), { marginBottom: `${below}px`, ...values }),
		box: (values, ...inside) => css(place(h(doc, 'div', {}, ...inside), on(1, 0, 60)), values),
		words: (value) => place(doc.createTextNode(value), on(1, 40, 60)),
	})].flat());
	const { gives, below } = view.tight();
	return [Math.round(gives * 100) / 100, below.map((one) => Number.parseFloat(view.win.getComputedStyle(one).marginBottom))];
}

test('a flow of its own keeps the space below its last block in: that goes whole, whatever its size, on top of what the colophon gives', () => {
	// (Every number here is what Chrome brought the end of such a page up by, asked in columns, to a hundredth of a px.)
	const inside = (values, below) => reckoned(({ line, box }) => box(values, line(below)));
	for (const display of ['grid', 'flex', 'flow-root', 'table', 'table-cell', 'table-caption']) {
		assert.deepEqual([0, 10, 24].map((below) => inside({ display }, below)), [[14.67, []], [24.67, [10]], [38.67, [24]]], display);
	}
	for (const contain of ['layout', 'paint', 'content', 'layout style paint']) assert.deepEqual(inside({ contain }, 24), [38.67, [24]], `contain: ${contain}`);
	assert.deepEqual(inside({ containerType: 'inline-size' }, 24), [38.67, [24]]);
	for (const plain of [{}, { display: 'list-item' }, { contain: 'none' }, { contain: 'style' }, { contain: 'inline-size' }, { containerType: 'normal' }]) {
		assert.deepEqual([10, 24, 60].map((below) => inside(plain, below)), [[14.67, []], [14.67, [24]], [48, [60]]], `${JSON.stringify(plain)}: it lets it out`);
	}
	assert.deepEqual(reckoned(({ line, box }) => box({ display: 'flex', paddingBottom: '5px' }, line(24))), [14.67, []], 'a padding ends the way here as in any box');
});

test('flow in flow: the largest space of each counts, the colophon\'s own among them', () => {
	const cases = {
		'a grid with 24 below it, 40 below its last block': [({ line, box }) => box({ display: 'grid', marginBottom: '24px' }, line(40)), [54.67, [24, 40]]],
		'a grid with 60 below it, 40 below its last block': [({ line, box }) => box({ display: 'grid', marginBottom: '60px' }, line(40)), [88, [60, 40]]],
		'what stands right in a grid is a flow of its own': [({ line, box }) => box({ display: 'grid' }, box({ marginBottom: '24px' }, line(40))), [78.67, [24, 40]]],
		'what stands in a plain box in it is not': [({ line, box }) => box({ display: 'grid' }, box({}, box({ marginBottom: '24px' }, line(40)))), [54.67, [24, 40]]],
		'a plain box in a flow root shares with what is in it': [({ line, box }) => box({ display: 'flow-root' }, box({ marginBottom: '10px' }, line(24))), [38.67, [10, 24]]],
		'a flow root in a flow root does not': [({ line, box }) => box({ display: 'flow-root' }, box({ display: 'flow-root', marginBottom: '10px' }, line(24))), [48.67, [10, 24]]],
		'a grid in a plain box': [({ line, box }) => box({ marginBottom: '60px' }, box({ display: 'grid', marginBottom: '30px' }, line(40))), [88, [60, 30, 40]]],
		'an open dropdown: a grid, a clip, a framed box': [({ line, box }) => box({ display: 'grid' }, box({ display: 'flow-root' }, line(24, { borderBottomWidth: '1px' }))), [38.67, [24]]],
		'the fourth box is the last one looked at': [({ line, box }) => box({}, box({}, box({}, box({ display: 'grid', marginBottom: '60px' }, line(24))))), [48, [60]]],
	};
	for (const [name, [make, wanted]] of Object.entries(cases)) assert.deepEqual(reckoned(make), wanted, name);
});

test('the last of a row gives nothing up while another stands beside it, by a px either way; nor does what stands in columns', () => {
	const half = { width: 300 };
	const row = (beside, last, values = { display: 'grid' }) => reckoned(({ line, box }) => box(values, line(24, {}, beside), line(24, {}, last)));
	assert.deepEqual(row(on(1, 0, 20, half), on(1, 0, 20, { left: 300, ...half })), [14.67, []], 'two cards side by side: the first one holds the row open, and the second alone would be drawn taller');
	assert.deepEqual([44, 45, 46].map((foot) => row(on(1, 0, foot), on(1, 44, 64))), [[38.67, [24]], [38.67, [24]], [14.67, []]], 'one over the other they are no row');
	assert.deepEqual(row(on(1, 0, 46), on(1, 44, 64), { display: 'block' }), [14.67, [24]], 'and only a grid or a flexible box has rows');
	assert.deepEqual(reckoned(({ line, box, words }) => box({ display: 'flex' }, words('Words.'), line(24))), [14.67, []], 'bare words in a flexible box stand beside it too');
	assert.deepEqual(reckoned(({ line, box, words }) => box({ display: 'flex', marginBottom: '60px' }, line(24), words('Words.'))), [48, [60]], 'and where they stand last, they end it');
	// (the box runs over the edge: what ended on the sheet before holds nothing open on this one)
	const cut = (beside) => reckoned(({ line, box }) => place(box({ display: 'grid' }, line(24, {}, beside), line(24, {}, on(1, 0, 20, half))), on(0, 800, SHEET), on(1, 0, 44)));
	assert.deepEqual(cut(on(0, 800, 880, { left: 300, ...half })), [38.67, [24]]);
	assert.deepEqual(cut(on(1, 0, 20, { left: 300, ...half })), [14.67, []]);
	for (const columns of [{ columnCount: '2' }, { columnCount: '1' }, { columnWidth: '200px' }]) assert.deepEqual(reckoned(({ line, box }) => box({ marginBottom: '24px', ...columns }, line(60))), [14.67, [24]], `${JSON.stringify(columns)}: the box's own space goes, that in its columns stays`);
	assert.deepEqual(reckoned(({ line, box }) => box({ columnCount: 'auto', columnWidth: 'auto' }, line(60))), [48, [60]], 'a box without columns');
});

test('what is out of the flow, and what is blank, ends nothing at any depth; words, bare or in a line, do', () => {
	const outside = [{ position: 'absolute' }, { position: 'fixed' }, { float: 'left' }, { float: 'right' }];
	for (const values of outside) {
		assert.deepEqual(reckoned(({ line, words }) => [line(60), words('\n'), line(90, values), words(' '), line(90, values)]), [48, [60]], `${JSON.stringify(values)}, before the colophon: its own space is no matter`);
		assert.deepEqual(reckoned(({ line, box }) => box({}, box({}, line(60), line(90, values)), line(90, values))), [48, [60]], `${JSON.stringify(values)}, at the end of the boxes`);
		assert.deepEqual(reckoned(({ line, words }) => [line(60), words('Bare words.'), line(90, values)]), [14.67, []], `${JSON.stringify(values)}, after bare words`);
	}
	for (const values of [{ position: 'relative' }, { position: 'sticky' }, {}]) assert.deepEqual(reckoned(({ line }) => [line(60), line(0, values)]), [14.67, []], `${JSON.stringify(values)}: it stands in the flow, and ends the page`);
	assert.deepEqual(reckoned(({ line }) => [line(60, { float: undefined })]), [48, [60]], 'a page view that tells no float has none');
	assert.deepEqual(reckoned(({ line, words }) => [words('Bare words.'), line(60)]), [48, [60]], 'words before the block are no matter');
	assert.deepEqual(reckoned(({ line, words }) => [line(60), words('Bare words.')]), [14.67, []]);
	for (const display of ['inline', 'inline-block', 'inline-flex']) {
		assert.deepEqual(reckoned(({ line }) => [line(60), line(90, { display })]), [14.67, []], `${display}: a line of text ends the page`);
		assert.deepEqual(reckoned(({ line, box }) => box({ marginBottom: '24px' }, line(60), line(90, { display }))), [14.67, [24]], `${display}, at the end of a box`);
	}
});

test('words that stand bare after the last block of a box end it: what is above them is not reckoned; a blank or a hidden end is none', () => {
	const box = (...after) => {
		const view = inkPage(2, (doc) => [place(h(doc, 'div', {}, said(doc, on(1, 0, 20)), ...after.map((one) => one(doc))), on(1, 0, 60))]);
		block(view, view.text.firstElementChild.firstElementChild, 60);
		return Math.round(view.tight().gives * 100) / 100;
	};
	assert.equal(box((doc) => place(doc.createTextNode('Bare words.'), on(1, 40, 60))), 14.67);
	assert.equal(box((doc) => doc.createTextNode('\n\t')), 48, 'white space is no word');
	assert.equal(box((doc) => h(doc, 'i', {}, 'Hidden.')), 48, 'nor is what is in a hidden element');
	assert.equal(box((doc) => h(doc, 'i', {}, 'Hidden.'), (doc) => place(doc.createTextNode('Bare words.'), on(1, 40, 60))), 14.67, 'bare words after a hidden element');
});

test('readTight reads only, and without a computed style it says the colophon\'s own space', () => {
	const view = inkPage(2, (doc) => [said(doc, on(1, 0, 20))]);
	block(view, view.text.firstElementChild, 60);
	const before = pageText(view.doc);
	assert.equal(view.tight().gives, 48);
	view.win.getComputedStyle = undefined;
	const plain = view.tight();
	assert.ok(Math.abs(plain.gives - GIVE) < 1e-9);
	assert.deepEqual(plain.below, []);
	assert.equal(pageText(view.doc), before);
	assert.equal(view.ctx.ledger.size, 0);
});

test('writeTight writes the mark and takes the spaces, all of it through the ledger: a rollback gives the page back to the letter', () => {
	const view = inkPage(2, (doc) => [h(doc, 'div', { style: 'margin-bottom: 40px !important; color: red' }, h(doc, 'p', {}, 'Words.'))]);
	const [box] = view.text.children;
	const para = box.firstElementChild;
	block(view, place(box, on(1, 0, 20)), 40);
	block(view, place(para, on(1, 0, 20)), 30);
	const { ledger } = view.ctx;
	ledger.logbook(true);
	ledger.attr(view.text, 'data-before', 'kept');
	const before = pageText(view.doc);
	const mark = ledger.mark();
	writeTight(view.ctx, view.tight());
	assert.equal(view.end.getAttribute(MARKS.tight), '');
	assert.deepEqual([box, para].map(given), ['0 important', '0 important']);
	assert.equal(box.style.getPropertyValue('color'), 'red', 'nothing else of its style is touched');
	assert.equal(view.tight(), null, 'what is tight already has nothing to tighten');
	const notes = ledger.since(mark);
	const after = pageText(view.doc);
	ledger.rollback(mark);
	assert.equal(pageText(view.doc), before);
	assert.deepEqual([given(box), given(para)], ['40px important', '']);
	assert.equal(ledger.redo(notes), true, 'and it can be made again from its logbook, as lastsheet.js does');
	assert.equal(pageText(view.doc), after);
	ledger.restore();
	assert.equal(view.text.hasAttribute('data-before'), false);
	assert.equal(view.end.hasAttribute(MARKS.tight), false);
});

test('writeTight takes the spaces of every flow, and a rollback gives them back', () => {
	const view = inkPage(2, (doc) => [h(doc, 'div', { style: 'margin-bottom: 24px' }, h(doc, 'p', {}, 'Words.'))]);
	const [grid] = view.text.children;
	const para = grid.firstElementChild;
	view.css(block(view, place(grid, on(1, 0, 30)), 24), { display: 'grid' });
	block(view, place(para, on(1, 0, 20)), 10);
	const before = pageText(view.doc);
	const mark = view.ctx.ledger.mark();
	writeTight(view.ctx, view.tight());
	assert.deepEqual([grid, para].map(given), ['0 important', '0 important']);
	view.ctx.ledger.rollback(mark);
	assert.equal(pageText(view.doc), before);
});

test('writeTight writes what it is given and no more: a colophon with nothing larger above it gets its mark alone', () => {
	const view = inkPage(2, (doc) => [said(doc, on(1, 0, 20))]);
	block(view, view.text.firstElementChild, TIGHT);
	const written = [];
	view.ctx.ledger.watch(() => written.push(1));
	writeTight(view.ctx, view.tight());
	assert.equal(written.length, 1);
	assert.equal(view.ctx.ledger.size, 1);
	assert.equal(view.text.firstElementChild.hasAttribute('style'), false);
});

test('tightenEnd changes on a page what readTight said it would, and says so of a page written on by writeTight', () => {
	const make = () => {
		const view = endPage({ above: (doc) => [said(doc, on(0, 480, 500)), place(h(doc, 'div', {}, said(doc, on(1, 0, 20))), on(1, 0, 20))] });
		block(view, view.text.children[1], 24);
		block(view, view.text.children[1].firstElementChild, 36);
		return view;
	};
	const [tried, written] = [make(), make()];
	assert.equal(tried.run(), true);
	writeTight(written.ctx, readTight(written.ctx, sheetsApi({ sheets: 2 })));
	assert.equal(pageText(tried.doc), pageText(written.doc));
	assert.equal(written.run(), true, 'tight already');
	assert.deepEqual(written.whys, [], 'without a measure');
});

/**
 * A page that flows. Each of `blocks` is { rows, below }: a text's rows are its lines, a picture is one row (`picture`),
 * and `below` is the space under it. Between two blocks stands the larger of their spaces (above a colophon 20pt, 9
 * when it is tight), none at a sheet's head; a block that stands in a grid of its own (`kept`) keeps its space in it,
 * on top of the other; a row that does not fit opens the next sheet; the colophon takes the row before it along.
 * `lay()` places everything as the page now stands and gives how many sheets there are.
 */
function flowingPage(blocks) {
	const view = laidView();
	const { doc, text } = view;
	text.textContent = '';
	const spaces = new Map();
	const add = (element, rows, below, kept = false) => {
		const grid = kept ? view.css(h(doc, 'div', {}, element), { display: 'grid' }) : null;
		text.appendChild(grid || element);
		spaces.set(element, below);
		block(view, element, below);
		return { element, grid, ink: element.firstChild, rows };
	};
	const all = blocks.map(({ rows, below, picture: isPicture, kept }) => add(h(doc, 'p', {}, isPicture ? h(doc, 'img', { src: 'a.png' }) : 'Words.'), rows, below, kept));
	const end = h(doc, 'div', { class: 'pe-colophon', [MADE]: '' }, 'Printed today.');
	all.push(add(end, [40], 0));
	const lay = () => {
		const above = (end.hasAttribute(MARKS.tight) ? 9 : 20) * (96 / 72);
		const given = (element) => (element.style.getPropertyValue('margin-bottom') === '' ? spaces.get(element) : 0);
		const between = ({ element, grid }, next) => (grid ? given(element) + next : Math.max(given(element), next));
		const rows = all.flatMap(({ element, rows: own }, at) => own.map((tall, k) => ({ at, tall, space: k || !at ? 0 : between(all[at - 1], element === end ? above : 0) })));
		const places = [];
		let [sheet, y] = [0, 0];
		for (let k = 0; k < rows.length; k += 1) {
			const { tall, space } = rows[k];
			let top = y ? y + space : 0;
			if (y && top + tall > SHEET) {
				// (the last row is the colophon's: the row before it goes along)
				if (k === rows.length - 1 && k > 1 && places[k - 1][1] > 0) {
					sheet += 1;
					places[k - 1] = [sheet, 0, rows[k - 1].tall];
					top = rows[k - 1].tall + space;
				} else {
					sheet += 1;
					top = 0;
				}
			}
			y = top + tall;
			places.push([sheet, top, y]);
		}
		all.forEach(({ element, grid, ink }, at) => {
			const own = places.filter((_, k) => rows[k].at === at).map((one) => on(...one));
			place(ink, ...own);
			place(element, ...own);
			if (grid) place(grid, ...own);
		});
		return sheet + 1;
	};
	const ctx = view.contextFor({});
	const whys = [];
	const run = () => tightenEnd(ctx, (why, read) => {
		whys.push(why);
		const sheets = lay();
		return { sheets, answer: read ? read(sheetsApi({ sheets })) : undefined };
	});
	return { ...view, ctx, end, whys, lay, run };
}

/** Holds on 1500 seeded pages that flow, `kept` of them in a hundred blocks in a grid, that no try is left out that would have saved the sheet. */
function noneLeftOut(seed, kept) {
	let state = seed;
	const below = (n) => {
		state = (Math.imul(state, 1103515245) + 12345) >>> 0;
		return Math.floor(((state >>> 8) / 2 ** 24) * n);
	};
	const seen = { saved: 0, vain: 0, 'left out': 0, 'too full or one sheet': 0 };
	for (let round = 0; round < 1500; round += 1) {
		const page = flowingPage(Array.from({ length: 4 + below(22) }, () => {
			const space = below(4) ? 12 : 13 + below(70);
			const grid = kept ? { kept: below(100) < kept } : {};
			return below(6) ? { rows: Array(1 + below(9)).fill(20), below: space, ...grid } : { rows: [40 + below(420)], below: space, picture: true, ...grid };
		}));
		const before = page.lay();
		const held = page.end.getClientRects()[0].bottom;
		const got = page.run();
		if (page.whys.length === 2) {
			assert.equal(got, page.lay() < before, `page ${round}: what it says of a try is so`);
			seen[got ? 'saved' : 'vain'] += 1;
			continue;
		}
		assert.equal(got, false);
		if (before < 2 || held > SHEET * 0.55) {
			seen['too full or one sheet'] += 1;
			continue;
		}
		writeTight(page.ctx, readTight(page.ctx, sheetsApi({ sheets: before })));
		assert.equal(page.lay(), before, `page ${round}: ${held} px on sheet ${before}, and the try that was not made saves it`);
		seen['left out'] += 1;
	}
	assert.ok(seen.saved > 20 && seen['left out'] > 200, `of each kind there are some: ${JSON.stringify(seen)}`);
}

test('no try is left out that would have saved the sheet: on pages that flow, the check says no only where no try can help', () => {
	noneLeftOut(41, 0);
});

test('nor is one where half of the blocks stand in a grid that keeps the space below them in', () => {
	noneLeftOut(43, 50);
});

// ---------------------------------------------------------------- a plan taken up again

/** A page of three headings, each with a paragraph under it, and its plan. */
function headingsPage() {
	const view = laidView();
	const { doc, text } = view;
	text.textContent = '';
	const headings = ['h2', 'h3', 'h4'].map((tag) => h(doc, tag, {}, `A ${tag}`));
	for (const heading of headings) {
		text.appendChild(heading);
		text.appendChild(h(doc, 'p', {}, 'Words.'));
	}
	const ctx = view.contextFor({ breaks: 'flow' });
	return { ...view, ctx, headings };
}

test('resumePlan reads the room each heading was given back from its property, and answers the plan itself', () => {
	const { ctx, headings } = headingsPage();
	const [a, b] = headings;
	ctx.ledger.style(a, MARKS.needProperty, '43px');
	ctx.ledger.style(b, MARKS.needProperty, '302.5px');
	const plan = planBreaks(ctx);
	assertSame(plan.keepable, headings);
	assert.deepEqual(plan.needOf, [0, 0, 0], 'a new plan has given nothing');
	const size = ctx.ledger.size;
	assertSame(resumePlan(plan), plan);
	assert.deepEqual(plan.needOf, [43, 302.5, 0]);
	assert.equal(ctx.ledger.size, size, 'it reads only');
	ctx.ledger.style(a, MARKS.needProperty, 'none');
	assert.deepEqual(resumePlan(plan).needOf, [0, 302.5, 0], 'what is no length is no room');
});

test('a page that carries its marks is asked for no room its headings have, and for more only where one lacks more', () => {
	const { ctx, headings, doc } = headingsPage();
	const [first, second] = headings;
	const plan = planBreaks(ctx);
	plan.nextOf = headings.map(() => null);
	plan.kindOf = headings.map(() => null);
	const seen = (room) => ({ opens: [], alone: [{ i: 0, h: first, room, atTop: false }], ends: [], cuts: [] });
	assert.equal(writeBreaks(ctx, plan, seen(98), false).changed, 1);
	assert.equal(first.style.getPropertyValue(MARKS.needProperty), '100px');
	const text = pageText(doc);
	const size = ctx.ledger.size;

	const fresh = resumePlan(planBreaks(ctx));
	fresh.nextOf = plan.nextOf;
	fresh.kindOf = plan.kindOf;
	for (const room of [20, 98]) assert.equal(writeBreaks(ctx, fresh, seen(room), false).changed, 0, `${room} px left under it`);
	assert.equal(ctx.ledger.size, size);
	assert.equal(pageText(doc), text);
	assert.equal(writeBreaks(ctx, fresh, seen(140), false).changed, 1);
	assert.equal(first.style.getPropertyValue(MARKS.needProperty), '142px');
	assert.equal(second.hasAttribute(MARKS.need), false);
});

test('without resumePlan the same page would be written again: that is what it is for', () => {
	const { ctx, headings } = headingsPage();
	const [first] = headings;
	ctx.ledger.style(first, MARKS.needProperty, '100px');
	ctx.ledger.attr(first, MARKS.need, '');
	const seen = { opens: [], alone: [{ i: 0, h: first, room: 60, atTop: false }], ends: [], cuts: [] };
	const plan = planBreaks(ctx);
	plan.kindOf = headings.map(() => null);
	assert.equal(writeBreaks(ctx, plan, seen, false).changed, 1);
	assert.equal(first.style.getPropertyValue(MARKS.needProperty), '62px', 'the room it had is lost');
});

/**
 * Settles a page twice whose second heading stands alone at the foot of the first sheet. `moves`: given the room
 * it asks for, it goes to the next sheet, as it should; or it stays where it is after all.
 */
function settledTwice(moves) {
	const { ctx, headings, doc, text } = headingsPage();
	const before = pageText(doc);
	const [first, second, third] = headings;
	const lay = () => {
		const moved = moves && second.hasAttribute(MARKS.need);
		const at = (el, sheet, y) => {
			const r = on(sheet, y, y + 20);
			place(place(el, r).firstChild, r);
		};
		at(first, 0, 0);
		at(first.nextElementSibling, 0, 40);
		at(second, moved ? 1 : 0, moved ? 0 : 870);
		at(second.nextElementSibling, 1, moved ? 40 : 0);
		at(third, 1, 100);
		at(third.nextElementSibling, 1, 140);
	};
	const measure = (one, { read } = {}) => {
		lay();
		const answer = read ? read(sheetsApi({ sheets: 2 })) : undefined;
		return { exact: true, paper: 'letter', textArea: { w: 600, h: SHEET }, sheets: 2, blocks: [], perSheet: [{ used: 60 }, { used: 160 }], headings: new Map(), shrink: 1, ms: 0, answer };
	};
	const result = settle(ctx, { measure });
	assert.equal(result.converged, true);
	assert.equal(result.kept, 1);
	assert.equal(second.style.getPropertyValue(MARKS.needProperty), '12px', '10 px were left under it');
	const once = pageText(doc);
	assert.equal(settle(ctx, { measure }).again, true, 'no round writes anything on the page made again');
	assert.equal(pageText(doc), once);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
	assert.equal(text.children.length, 6);
}

test('through the settle: a heading left alone at a sheet\'s foot is given the room it lacks once, and settled again the page is the same', () => {
	for (const moves of [true, false]) settledTwice(moves);
});

test('a still round reads no heading and asks for no room', () => {
	const { ctx, headings } = headingsPage();
	const [first] = headings;
	place(place(first, on(0, 870, 890)).firstChild, on(0, 870, 890));
	const para = first.nextElementSibling;
	place(place(para, on(1, 0, 20)).firstChild, on(1, 0, 20));
	const plan = planBreaks(ctx);
	assert.equal(readBreaks(ctx, plan, sheetsApi(), true).alone.length, 0);
	assert.equal(readBreaks(ctx, plan, sheetsApi(), false).alone.length, 1, 'alone at its sheet\'s foot, as any other round sees');
});

// ---------------------------------------------------------------- the estimate

/** A Letter sheet's text, in px. */
const LETTER = textArea({ paper: 'letter' }).h;

/** Computed values of blocks the estimate treats apart. */
const WHOLE = { breakInside: 'avoid' };
const HEAD = { breakAfter: 'avoid', breakInside: 'avoid' };

/** A paragraph of `lines` lines of 20 px, as an entry of flow(). */
const lines = (count, tag = 'p') => [tag, count * 20, { lineHeight: '20px' }];

/**
 * An article of blocks one under another, not on sheets: each [tag, height, computed values, blocks inside]; a
 * number is that much space. A block with blocks inside is as tall as they are.
 */
function flow(...entries) {
	const view = laidView();
	const { doc, article } = view;
	article.textContent = '';
	const lay = (parent, list, from) => {
		let y = from;
		for (const entry of list) {
			if (typeof entry === 'number') {
				y += entry;
				continue;
			}
			const [tag, height, values = {}, inside = null] = entry;
			const element = h(doc, tag);
			parent.appendChild(element);
			const end = inside ? lay(element, inside, y) : y + height;
			view.css(place(element, on(0, y, end)), values);
			if (tag === 'thead') parent.tHead = element;
			y = end;
		}
		return y;
	};
	const height = lay(article, entries, 0);
	place(article, on(0, 0, height));
	return { ...view, ctx: view.contextFor({ paper: 'letter' }), height };
}

/** The sheets the estimate gives for an article of these blocks. */
const sheetsOf = (...entries) => estimate(flow(...entries).ctx);

/**
 * How many px of paper the estimate leaves empty for these blocks ("the room left empty is added to the
 * height"): the article is made taller, px by px, until the count goes up by one.
 */
function leftEmpty(...entries) {
	const { ctx, article, height } = flow(...entries);
	const first = estimate(ctx);
	for (let extra = 1; extra <= LETTER + 1; extra += 1) {
		place(article, on(0, 0, height + extra));
		if (estimate(ctx) > first) return first * LETTER + 2 - height - extra;
	}
	return assert.fail('the count never went up');
}

test('the estimate: no sheet without an article, one for an empty article, and as many as the text takes', () => {
	const none = flow();
	assert.equal(estimate({ ...none.ctx, root: null }), 0);
	assert.equal(sheetsOf(), 1);
	assert.equal(sheetsOf(lines(2)), 1);
	assert.equal(sheetsOf(['pre', LETTER]), 1, 'a sheet full to the px');
	assert.equal(sheetsOf(['pre', LETTER + 1]), 1, 'a px over is a rounding');
	assert.equal(sheetsOf(['pre', LETTER + 2]), 2);
	assert.equal(sheetsOf(['pre', 25 * LETTER]), 25);
	assert.equal(sheetsOf(['pre', 25 * LETTER + 2]), 26);
});

test('the estimate is of the paper and the margins in force, whatever size the article is drawn at', () => {
	const { ctx, contextFor, doc, article } = flow(['pre', 1800]);
	assert.equal(estimate(ctx), 3);
	assert.equal(estimate(contextFor({ paper: 'a4', pin: 'off' })), 2);
	doc.documentElement.style.setProperty('--pe-margin-top', '0.5in');
	doc.documentElement.style.setProperty('--pe-margin-bottom', '0.5in');
	assert.equal(estimate(ctx), 2, 'Letter with half an inch above and below: 960 px a sheet');
	doc.documentElement.removeAttribute('style');
	// (Drawn at half its size, as the preview or a zoom may draw it: 600 px of it are 1200 laid out.)
	article.offsetWidth = 1200;
	assert.equal(estimate(ctx), 5, '3600 px of text');
});

test('the estimate leaves out the article\'s own padding', () => {
	const view = flow(200, ['pre', LETTER], 200);
	assert.equal(estimate(view.ctx), 2);
	view.css(view.article, { paddingTop: '200px', paddingBottom: '200px' });
	assert.equal(estimate(view.ctx), 1);
});

test('nothing is left empty where every block fits, and what runs over an edge and may break is cut there', () => {
	assert.equal(leftEmpty(['pre', 400], ['pre', 300]), 0);
	assert.equal(leftEmpty(['pre', 800], ['pre', 300]), 0);
});

test('a block that must stay whole goes to the next sheet; one taller than a sheet does not', () => {
	for (const tag of ['figure', 'pre', 'div', 'p']) assert.equal(leftEmpty(['pre', 800], [tag, 200, WHOLE]), LETTER - 800, tag);
	assert.equal(leftEmpty(['pre', 800], ['figure', LETTER, WHOLE]), LETTER - 800, 'as tall as a sheet');
	assert.equal(leftEmpty(['pre', 800], ['figure', LETTER + 1, WHOLE]), 0);
	assert.equal(leftEmpty(['pre', 800], ['figure', 200, { breakInside: 'avoid-page' }]), LETTER - 800);
	assert.equal(leftEmpty(['pre', LETTER - 200], ['figure', 200, WHOLE], ['pre', 100]), 0, 'it ends on the edge: it fits');
});

test('a heading goes along with the block it must stay with, and so do the headings above it', () => {
	assert.equal(leftEmpty(['pre', 780], ['h2', 30, HEAD], ['a', 0], 10, ['figure', 200, WHOLE]), LETTER - 780, 'past what has no height');
	assert.equal(leftEmpty(['pre', 780], ['h2', 30, HEAD], 10, ['figure', 200, WHOLE]), LETTER - 780);
	assert.equal(leftEmpty(['pre', 740], ['h2', 30, HEAD], 10, ['h3', 20, HEAD], 10, ['figure', 200, WHOLE]), LETTER - 740);
	assert.equal(leftEmpty(['pre', 700], ['h2', 30, HEAD], 10, ['pre', 40], ['figure', 200, WHOLE]), LETTER - 780, 'not past a block that stands between');
	assert.equal(leftEmpty(['pre', 780], ['h2', 30, HEAD], 10, ['div', 0, {}, [['figure', 200, WHOLE], ['pre', 50]]]), LETTER - 780, 'the block may be the first one in a box');
});

test('a paragraph leaves two lines on a sheet and takes two to the next, or goes whole', () => {
	const at = (top, count, tag) => leftEmpty(['pre', top], lines(count, tag));
	const rest = (top) => LETTER - top;
	// 29 px are left under 850: one line fits.
	assert.equal(at(850, 2), rest(850), 'two lines are never split');
	assert.equal(at(850, 9), rest(850), 'one line of nine is never left');
	// 49 px under 830: two fit.
	assert.equal(at(830, 2), 0, 'both of them');
	assert.equal(at(830, 3), rest(830), 'three are never split either: one would be alone on one of the sheets');
	assert.equal(at(830, 4), rest(830) - 40, 'four lines: two and two');
	assert.equal(at(830, 9), rest(830) - 40, 'nine: two and seven');
	// 69 px under 810: three fit.
	assert.equal(at(810, 4), rest(810) - 40, 'four lines, three fit: two stay, so that two go over');
	assert.equal(at(810, 5), rest(810) - 60, 'five: three and two');
	for (const count of [2, 3, 4, 9]) assert.equal(at(830, count, 'li'), at(830, count), `an entry of a list likewise, ${count} lines`);
	const css = readFileSync(new URL('../../../css/print/_type.scss', import.meta.url), 'utf8');
	assert.ok(css.includes('orphans: 2;') && css.includes('widows: 2;'), 'the two lines are the stylesheet\'s');
});

test('a heading over a paragraph stays where two lines of it stay, and goes along where the paragraph goes whole', () => {
	const at = (top, count) => leftEmpty(['pre', top], ['h2', 30, HEAD], 10, lines(count));
	assert.equal(at(790, 9), LETTER - 830 - 40, 'two lines stay under the heading');
	assert.equal(at(790, 3), LETTER - 790, 'three lines go whole, with it');
	assert.equal(at(810, 9), LETTER - 810, 'one line would stay: they go, with it');
});

test('a paragraph whose line height cannot be read is reckoned at one and a half times its type', () => {
	// 16 px type: lines of 24, four in 96 px. Two of them fit in 49 px, one in 39.
	const four = ['p', 96, { lineHeight: 'normal', fontSize: '16px' }];
	assert.equal(leftEmpty(['pre', 830], four), LETTER - 830 - 48);
	assert.equal(leftEmpty(['pre', 840], four), LETTER - 840);
});

/** A table of rows `tall` px tall, as an entry of flow(), under a heading row of `head` px. */
function table(rows, { head = 30, values = {}, tall = 100 } = {}) {
	const row = ['tr', tall, { ...WHOLE, display: 'table-row' }];
	return ['table', 0, { display: 'table' }, [['thead', head, { display: 'table-header-group', ...values }], ['tbody', 0, { display: 'table-row-group' }, Array(rows).fill(row)]]];
}

test('a table\'s heading row is said again on every sheet the table runs onto', () => {
	assert.equal(leftEmpty(['pre', 500], table(3)), 0);
	// From 500: the head to 530, rows to 830; the fourth crosses the edge at 879 and goes over, under a head.
	assert.equal(leftEmpty(['pre', 500], table(5)), LETTER - 830 + 30);
	// The second sheet's rows start 30 px down it; eight of them fit (to 830), the ninth goes over again.
	assert.equal(leftEmpty(['pre', 500], table(14)), 2 * (LETTER - 830 + 30));
	assert.equal(leftEmpty(['pre', 500], table(1, { tall: LETTER + 1 })), 30, 'a row too tall for a sheet is cut at the edge, and goes on under a head');
});

test('a block told to open a sheet opens one, and leaves nothing empty where it stands at a sheet\'s head already', () => {
	assert.equal(leftEmpty(['pre', 300], ['h2', 40, { breakBefore: 'page' }]), LETTER - 300);
	assert.equal(leftEmpty(['h2', 40, { breakBefore: 'page' }]), 0);
	assert.equal(leftEmpty(['pre', LETTER], ['h2', 40, { breakBefore: 'page' }]), 0);
});

test('what is not in the flow is not walked: hidden, set by position, floated, or of no height', () => {
	const out = [{ display: 'none' }, { position: 'absolute' }, { position: 'fixed' }, { float: 'left' }];
	assert.equal(leftEmpty(['pre', 800], ['figure', 200, WHOLE]), LETTER - 800, 'the same block in the flow');
	for (const values of out) assert.equal(leftEmpty(['pre', 800], ['figure', 200, { ...WHOLE, ...values }]), 0, JSON.stringify(values));
	const box = (values) => leftEmpty(['pre', 800], ['div', 0, values, [['figure', 200, WHOLE]]]);
	assert.equal(box({}), LETTER - 800);
	for (const values of [...out, { columnCount: '2' }]) assert.equal(box(values), 0, `what is in such a box, or in one set in columns: ${JSON.stringify(values)}`);
});

test('an estimate that fails is no estimate: the settle says 0, logs it, and does not throw', () => {
	const { ctx, article, log } = flow(['pre', 1800]);
	article.firstElementChild.getBoundingClientRect = () => {
		throw new Error('a box that cannot be read');
	};
	const result = settle(ctx, {
		measure() {
			throw new Error('no layout');
		},
	});
	assert.equal(result.sheets, 0);
	assert.equal(result.exact, false);
	const codes = log.read().issues.map((issue) => [issue.code, issue.data.message]);
	assert.deepEqual(codes, [['failed:measure', 'no layout'], ['failed:estimate', 'a box that cannot be read']]);
});

test('with each section on a new sheet, a page shorter than one sheet takes a sheet a section', () => {
	const opens = { ...HEAD, breakBefore: 'page' };
	const sections = [['p', 100], ['h2', 40, opens], ['p', 100], ['h2', 40, opens], ['p', 100]];
	assert.equal(sheetsOf(...sections), 3, 'set in the article itself');
	assert.equal(sheetsOf(['div', 0, {}, sections]), 3, 'and in the box of the text, as every page has it');
});

test('a heading at a sheet\'s foot goes with its block also where the edge falls in the space between them', () => {
	assert.equal(leftEmpty(['pre', 840], ['h2', 30, HEAD], LETTER - 870, ['figure', 200, WHOLE]), LETTER - 840);
});

test('a table\'s heading row is said again also where a row ends on the edge itself', () => {
	// (79 px of heading row and eight rows: 879, a sheet full to the px)
	assert.equal(leftEmpty(table(10, { head: LETTER - 800 })), LETTER - 800);
});

test('a table whose heading row goes to the next sheet with its first row is not given a second one there', () => {
	assert.equal(leftEmpty(['pre', 800], table(3, { values: { breakAfter: 'avoid' } })), LETTER - 800);
});

test('a block that must stay whole does so also where it does not fit on one sheet with its heading', () => {
	const left = leftEmpty(['pre', 500], ['h2', 30, HEAD], ['figure', LETTER - 10, WHOLE]);
	assert.ok(left >= LETTER - 530, `${left} px left empty: the figure cannot start on this sheet`);
});

test('an entry of a list with a link or a word in bold in it keeps two lines together as any other does', () => {
	const entry = (count, bold) => ['li', 0, { display: 'list-item', lineHeight: '20px' }, bold ? [['strong', 20, { display: 'inline' }], count * 20 - 20] : [count * 20]];
	assert.equal(leftEmpty(['pre', 830], entry(3, false)), LETTER - 830, 'three lines of plain words go whole');
	assert.equal(leftEmpty(['pre', 830], entry(3, true)), LETTER - 830, 'the same with a word in bold');
});
