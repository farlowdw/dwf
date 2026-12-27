/**
 * lastsheet-settle.test.mjs: the thin last sheet (../measure/lastsheet.js) inside a whole settle
 * (../measure/settle.js), on pages that are really laid out: the paper of t3-paper.mjs breaks them into sheets
 * as the browser does, with the spaces and the type of the stylesheet's own tokens. So the holes, the numbers in
 * the contents, the closing lines and the last sheet work on each other here as they do in print. The module on
 * its own, layout by made-up layout, is lastsheet.test.mjs; what must hold whatever a page holds, on pages drawn by
 * lot, is lastsheet-lots.test.mjs.
 *
 * HOW IT WORKS
 *   settled(page) settles a page and gives the result, what the step 'last-sheet' said, why each measure was
 *   asked and how the page then lies; what the step 'spaces' said, where the page ended with holes left and was
 *   settled afresh for them (lastsheet.js > fewerHoles, which follows the last sheet: spaces-holes.test.mjs has its
 *   tests); and what 'last-sheet' said once more after it. without(page), firstAsked(make), spacedAt(make, factor) and
 *   keptAt(make, factor) make the pages that such a page is held to, without the step. All of them: lastPages.mjs.
 *   SAVED_BY_SPACES, SAVED_BY_PICTURE and GIVEN_UP are pages of the three endings.
 *   THE LIST OF ADDRESSES. SAVED_BY_LIST and the pages beside it end with the edition's list, laid out in as many columns as are
 *   written on it (t3-paper.mjs > addresses): saved by it, or by what is asked after it, or by nothing. Each with 0 is the same page whose
 *   list says nothing of columns: what a try in vain must come to. HOLE_CLOSES is a page its list saves and
 *   that is then settled from smaller spaces for a hole. columnsFrom(make, why) says in how many columns each measure found the list: so a test sees it in the page
 *   that every settle afresh was handed, not only in the one that stands.
 *   AN EARLIER PART'S END. PART_BEFORE_LIST and the pages beside it are in two parts, the second behind a break the page asks for, and both end on a few lines: once the list or
 *   a picture has saved the page's own last sheet, the settle asks a second time, for the first part's end (settle.js > settleWith). What that said is `part` in
 *   settled(); firstAsked(make) is the page as the first asking left it, which has to stand to the letter where the second comes to nothing.
 *   IN THE DARK. The least factor saves nothing of IN_THE_DARK as it stands, and settled afresh from smaller spaces it has a sheet fewer all the same; TEN_TEXTS has as many then.
 *   How many such settles are made is a matter of what one is reckoned to cost: behind(count, ...blocks) is a page that many pictures and sheets longer, which takes more measures,
 *   and weighing(page, elements) says how heavy each of them is.
 *   IN RESERVE. ONE_LEFT is a part that smaller spaces leave a text alone of; beside two parts that they bring back (TEXTS_BACK, PIECE_BACK) it is the price for those, beside one it is not paid.
 *   WHICH PAGE IS BETTER. TWO_ENDS and the pages beside it have more than one end that holds little. triedOn(page) settles one and says what its askings tried on the way to their answer;
 *   littleOf(page) (lastPages.mjs) says which ends hold little, before and after, and costOf(page) (t3-paper.mjs) what a page is held to cost: its sheets, and twice for each end what it is short by, 1 for
 *   a twentieth of a sheet or less, 0 from 0.3 on, ((0.3 - share) / 0.25)² between them. The numbers of each page are worked out at its test.
 *   THE CLOSING LINES. A last sheet is saved by a picture with the closing lines tight: they give 14.67 px (20pt above
 *   them made 9), the picture the rest and 4 px. The first settle leaves them loose wherever the last sheet holds so
 *   little (a round gives them their space back: breaks.js > spareTight); keptTight(page) is a page whose first settle
 *   leaves them as tight as it made them. isTight(page) reads their mark. TAKEN_FIRST() is a page for both.
 *   A test whose name stands in brackets proves the ground of the tests after it without the module: that the
 *   sheet could be saved as they say. (Those tests were marked `todo` while the code did not keep what its
 *   comments promised; it does now. A promise found broken again gets the mark back, with what happens instead.)
 *
 * HOW TO CHANGE IT
 *   A page: build it with paper() (t3-paper.mjs). Where the numbers of a page here change because a limit or a
 *   token was changed on purpose, print settled(page).step and the paper's lay() and set them anew.
 *   A test marked `todo` shows what the code does not do as its contract says; what it does instead stands beside it.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { CODE_PLACE } from '../forms/frame.js';
import { handOf, piecesOf } from '../measure/landscape.js';
import { HOLE_TIME, LAST_FILL, LEADING, SPACES, TYPE, settleCost } from '../measure/lastsheet.js';
import { settle } from '../measure/settle.js';
import { drawElement } from '../qr/draw.js';
import { encode } from '../qr/encode.js';
import { AFRESH, GATE, LEAST, addTable, columnsOf, dark, drawnPage, empty, endsBy, facts, filled, firstAsked, isTight, keptAt, littleOf, numbersOf, pageOf, pageOnly, savedBy, settled, sheetsOf, spacedAt, spacedPage, without } from './lastPages.mjs';
import { amount, costOf, isCheaper, paper, wholePage } from './t3-paper.mjs';

/** A page of `count` paragraphs of two to nine lines, with a main section's heading before every `every`th and a contents list of them. */
function lines(count, { step = 5, every = 0, options } = {}) {
	const p = paper(options);
	const headed = (k) => every > 0 && k % every === 0;
	const ids = Array.from({ length: count }, (_, k) => k).filter(headed).map((k) => `part-${k}`);
	if (ids.length) p.contents(...ids);
	for (let k = 0; k < count; k += 1) {
		if (headed(k)) p.heading(`Part ${k}`, `part-${k}`);
		p.words(2 + ((k * step) % 8));
	}
	p.colophon();
	return p;
}

/** Five sheets, the last of them with the end of a text and the closing lines on it, and nothing free before it. */
const SAVED_BY_SPACES = () => lines(25, { every: 4 });

/** A heading, a text, a picture, and texts that run on without a space: the last of them opens a second sheet. */
function SAVED_BY_PICTURE() {
	const p = paper();
	p.contents('part');
	p.heading('A part', 'part');
	p.words(8);
	p.picture(400);
	p.words(5, { below: 0 });
	p.words(3);
	p.colophon();
	return p;
}

/**
 * Pages that end with the edition's list of addresses, one line each, by what comes of their last sheet (the px of each at its test): saved by the list, though a
 * picture could do it too; by the picture or by the spaces, after the list was tried in vain; by the spaces with the list in columns, where neither does it alone (the
 * list tried by itself first, or too low for that); or by nothing. `may`: how many columns the list says it may stand in (0: nothing).
 */
const SAVED_BY_LIST = (may = 2) => pageOf(['words', 5], ['picture', 400], ['words', 5], ['addresses', 10, { may }]);
const LIST_THEN_PICTURE = (may = 2) => pageOf(['words', 5], ['picture', 400], ['words', 9], ['addresses', 7, { may }]);
const LIST_THEN_SPACES = (may = 2) => pageOf(...Array.from({ length: 14 }, () => ['words', 2]), ['addresses', 5, { may }]);
const LIST_WITH_SPACES = (may = 2) => pageOf(['words', 5], ['picture', 300], ['words', 14], ['addresses', 7, { may }]);
const LOW_LIST_WITH_SPACES = (may = 2) => pageOf(['words', 5], ['picture', 300], ['words', 15], ['addresses', 7, { may }]);
const LIST_IN_VAIN = (may = 2) => pageOf(['words', 5], ['picture', 300], ['words', 16], ['addresses', 7, { may }]);

/** A page whose first sheet has a hole under 24 lines, which the spaces at 0.92 close, and that then ends with two addresses and the closing lines on a third sheet. */
const LIST_ONCE_KEPT = (may = 2) => pageOf(['words', 24], ['picture', 620], ['words', 31], ['addresses', 10, { may }]);

/**
 * A page whose last sheet its list saves, and with two holes: under 24 lines, before a picture of 620 px that the spaces at 0.92 bring back there, and under the line after it, before
 * a piece of 860 px, which stays.
 */
const HOLE_CLOSES = (may = 2) => pageOf(['words', 24], ['picture', 620], ['words', 1], ['piece', 860], ['words', 31], ['addresses', 10, { may }]);

/** A page with a hole that nothing closes, whose last sheet is saved by its list, by a picture, by its spaces. */
const HOLE_STAYS = {
	list: () => pageOf(['words', 27], ['picture', 780], ['words', 33], ['addresses', 10]),
	picture: () => pageOf(['picture', 320], ['picture', 830]),
	spaces: () => pageOf(['words', 27], ['picture', 830], ['words', 23], ['words', 19]),
};

/** The heading of a section behind a break the page asks for: how the option that begins each section on a new sheet sets one. */
const NEXT_PART = ['heading', 'The next part', 'next', { opens: true }];

/** What ends a second part with a list, as SAVED_BY_LIST ends: two of its ten addresses and the closing lines go over to a sheet of their own. */
const LIST_PART = [NEXT_PART, ['words', 28], ['addresses', 10]];

/** A page that begins with `count` texts of two lines (17 fill a sheet but for 7 px, 18 end 40 px down the next one, 19 end 92), and goes on with `after`. */
const inTwoParts = (count, ...after) => pageOf(...Array.from({ length: count }, () => ['words', 2]), ...after);

/**
 * Pages in two parts, the second behind a break, whose own last sheet holds little and is saved by the list or by a picture, and whose first part ends on little as well (THE END OF A PART,
 * lastsheet.js): a few lines that the spaces bring back or, of 19 texts, do not. PART_BEFORE_PICTURE(count): `count` lines after the picture. PART_BEFORE_A_HOLE: 31 lines before a picture that
 * misses their sheet leave 219.5 px empty there, 0.2497 of the sheet, which is no hole; drawn any smaller they leave one. PART_BEFORE_TWO_HOLES: and a hole that stays, 27 lines before a second such picture.
 */
const PART_BEFORE_LIST = (count = 18) => inTwoParts(count, ...LIST_PART);
const PART_BEFORE_PICTURE = (count = 7) => inTwoParts(18, NEXT_PART, ['words', 8], ['picture', 400], ['words', count], ['words', 3]);
const PART_BEFORE_A_HOLE = () => inTwoParts(18, NEXT_PART, ['words', 31], ['picture', 500], ['words', 5], ['addresses', 10]);
const PART_BEFORE_TWO_HOLES = () => inTwoParts(18, NEXT_PART, ['words', 31], ['picture', 830], ['words', 27], ['picture', 830], ['words', 31], ['addresses', 10]);

/**
 * A page in two parts, the first as in PART_BEFORE_LIST, whose last sheet holds nothing but a piece of 218 px, with a hole before it on the sheet that a drawing of 506 px opens, which would do
 * for the piece as well. The drawing's type is 6.7 px high (13.33 at half its size), too small for it to give for that hole (holes.js > readableAt); for the last sheet it may.
 */
function PART_BEFORE_A_DRAWING() {
	const p = paper();
	for (let k = 0; k < 18; k += 1) p.words(2);
	p.heading('The next part', 'next', { opens: true });
	p.words(31);
	const drawing = p.make('svg', { viewBox: '0 0 1200 1012' }, p.make('text', {}, 'A word on it.'));
	Object.assign(drawing, { naturalWidth: 600, naturalHeight: 506 });
	p.block(p.make('p', { 'data-pe-figure': '' }, drawing), { below: '--pe-gap', rows: () => {
		const { width, height } = p.sizeOf(drawing);
		return [{ height, inside: (row) => [[drawing, { ...row, width, right: row.left + width }]] }];
	} });
	p.words(7);
	p.piece(218);
	return p;
}

/** A page to the letter, but for what its list says of the columns it may stand in: a page made with 2 there and one made with 0 are the same page so. */
const besideMay = (p) => wholePage(p.doc).replace(' data-pe-end-may="2"', '');

/** Three sheets that the least factor makes two of as they stand, and not once they are settled afresh with it. */
const GIVEN_UP = () => drawnPage(152);

/**
 * Two pages that the least factor saves nothing of as they stand. IN_THE_DARK: settled afresh from smaller spaces it has a sheet fewer all the same (reckoned at its test). TEN_TEXTS: ten texts of four lines, which have as many
 * sheets then.
 */
const IN_THE_DARK = () => pageOf(['picture', 730], ['picture', 150], ['words', 38]);
const TEN_TEXTS = () => pageOf(...Array.from({ length: 10 }, () => ['words', 4]));

/** A page whose settle never gives the closing lines the space back that it once took: its ledger does not take their mark off. */
function keptTight(p) {
	const own = p.ctx.ledger;
	p.ctx.ledger = Object.create(own, { attr: { value: (el, name, value) => (name === 'data-pe-tight' && value === null ? undefined : own.attr(el, name, value)) } });
	return p;
}

/**
 * A page whose closing lines give their space before its last sheet holds little. Laid out as it is it has four sheets: on
 * the third stand the second picture (400 px), 6, 6 and 7 lines and, 3.67 px over its foot, the closing lines, which made
 * tight save the fourth. Then the picture of 800 px that opens the second sheet comes back to the foot of the first, drawn
 * at 0.94, and what follows it moves up: 2 lines, the second picture and 17 of the 19 lines fill the second sheet down to
 * 828 of its 879 px, and on the third stand 2 lines and the closing lines alone. `second` puts the second picture in.
 */
function TAKEN_FIRST(second = (p) => p.picture(400)) {
	const p = paper();
	p.words(5);
	p.picture(800);
	p.words(2);
	second(p);
	for (const count of [6, 6, 7]) p.words(count);
	p.colophon();
	return p;
}

/** A picture of 400 px in a box of a site's own that stays as high whatever the picture is drawn at: drawn smaller it makes no room. */
function pictureInABox(p) {
	const picture = p.make('img', { src: 'picture.png' });
	Object.assign(picture, { naturalWidth: 600, naturalHeight: 400 });
	const drawn = (row, { width, height }) => ({ ...row, width, height, right: row.left + width, bottom: row.top + height });
	p.block(p.make('div', { class: 'site-frame' }, picture), { below: '--pe-gap', rows: () => [{ height: 400, inside: (row) => [[picture, drawn(row, p.sizeOf(picture))]] }] });
}

// ---------------------------------------------------------------- what a settle makes of it

test('a page whose last sheet holds little is saved by its spaces, 11.5% smaller, and the result says so', () => {
	const p = SAVED_BY_SPACES();
	const { result, step, whys, laid, issues } = settled(p);
	assert.deepEqual(step, { sheets: 5, held: 158, room: 1, above: 27, saved: true, factor: 0.885, type: 0.977, to: 4, tokens: 38 });
	assert.equal(result.spaces, 0.885);
	assert.deepEqual([result.sheets, laid.sheets, result.converged, result.exact], [4, 4, true, true]);
	assert.deepEqual(issues, []);
	// what the page prints with: every space at 88.5%, the type and the leading at 97.7%
	assert.equal(p.html.style.getPropertyValue('--pe-gap'), 'calc(9pt * 0.885)');
	assert.equal(p.html.style.getPropertyValue('--pe-base'), 'calc(10pt * 0.977)');
	assert.equal(p.html.style.getPropertyValue('--pe-leading'), 'calc(1.5 * 0.977)');
	assert.ok(Math.abs(p.line() - 20 * 0.977 * 0.977) < 1e-9);
	// looked at once where the first settle ends, tried twice, and once where the second ends
	const at = whys.indexOf('last');
	assert.deepEqual(whys.slice(at, at + 4), ['last', 'last', 'last', 'tighten']);
	assert.deepEqual(whys.slice(-2), ['last', 'final']);
});

test('the numbers in the contents list are those of the page as it prints, not of the page before', () => {
	const before = SAVED_BY_SPACES();
	const old = without(before);
	assert.deepEqual(numbersOf(before), ['1', '1', '2', '3', '3', '4', '5']);
	assert.equal(old.result.sheets, 5);
	const p = SAVED_BY_SPACES();
	const { laid } = settled(p);
	assert.deepEqual(numbersOf(p), ['1', '1', '2', '3', '3', '4', '4']);
	assert.deepEqual(numbersOf(p), sheetsOf(p, laid));
	const q = SAVED_BY_PICTURE();
	const drawn = settled(q);
	assert.deepEqual(numbersOf(q), sheetsOf(q, drawn.laid));
});

test('a page whose picture can make the room is saved by the picture and the tight closing lines: its spaces and its type stay', () => {
	const p = SAVED_BY_PICTURE();
	const picture = p.doc.querySelector('img');
	const { result, step, whys, laid, issues } = settled(p);
	// The first sheet holds the contents (20), 26.67, the heading (40.8), 10.67, 8 lines (160), 12, the picture (400), 12 and
	// 5 lines (100): 782.13 of 879 px, 96.87 free. The last holds 3 lines, 26.67 and the closing lines (40): 126.67. 29.8 are
	// wanted, 14.67 of them the closing lines give; 15.13 and 4 are asked of the picture: 0.952, 380 px high. (Asked for all
	// of it, it was drawn at 0.915.)
	assert.deepEqual(step, { sheets: 2, held: 127, room: 97, saved: true, picture: p.log.el(picture), scale: 0.952, to: 1 });
	assert.deepEqual(whys.slice(whys.indexOf('last')), ['last', 'holes', 'number', 'last', 'final'], 'drawn, then the holes asked and the sheets numbered once more, one look, and described');
	assert.deepEqual([result.sheets, laid.sheets, result.converged], [1, 1, true]);
	assert.equal(p.sizeOf(picture).height, 380);
	assert.deepEqual([result.tightened, isTight(p)], [true, true]);
	assert.equal(p.html.style.cssText, '');
	assert.equal('spaces' in result, false, 'the spaces are as they were');
	assert.deepEqual(issues, []);
});

test('a document\'s first page drawn large, with the line under it on a sheet of its own, is drawn smaller through its frame', () => {
	const p = paper();
	p.words(5);
	const page = p.make('img', { src: 'page.png' });
	const caption = p.make('span', { class: 'pe-doc-caption' }, 'Page 1');
	const frame = p.make('div', { class: 'pe-doc-page', 'data-pe-frame': '--pe-doc-h' }, page, caption);
	const tall = () => amount(frame.style.getPropertyValue('--pe-doc-h') || '7.25in');
	// (css/print/_paper-forms.scss: the page, 4.5pt, its caption of 6.2pt)
	p.block(frame, {
		custom: { '--pe-fit-min': '0.51' },
		rows: () => [{ height: tall(), inside: (row) => [[page, { ...row, width: 500, right: row.left + 500 }]] }, { height: 10.7 * (4 / 3), node: caption.childNodes[0], keep: true }],
	});
	p.words(1);
	p.colophon();
	assert.equal(p.lay().sheets, 2);
	const { result, step } = settled(p);
	// 5 lines (100), 12, the page (696) and its caption (14.27) leave 56.73 of 879 px; a line, 26.67 and the closing lines
	// (40) are 86.67. 29.93 are wanted; less the 14.67 of the closing lines and with the 4 px it is 19.27 of 696: 0.972
	assert.deepEqual([result.sheets, step.saved, step.picture, step.scale], [1, true, p.log.el(page), 0.972]);
	assert.equal(frame.style.getPropertyValue('--pe-doc-h'), '676px');
	assert.equal(page.getAttribute('style'), null);
	assert.deepEqual([result.tightened, isTight(p)], [true, true]);
});

test('the last sheet is looked at only for an exact count, where holes are closed, and once the numbering stands', () => {
	const cases = {
		'holes let be': (p) => (p.ctx.options = { ...p.ctx.options, holes: 'off' }),
		'an estimate': (p) => (p.ctx.caps = { ...p.ctx.caps, exactCount: false }),
	};
	for (const [name, change] of Object.entries(cases)) {
		const p = SAVED_BY_SPACES();
		change(p);
		const { whys, step, result } = settled(p);
		assert.deepEqual([whys.includes('last'), step, result.sheets], [false, null, 5], name);
	}
	// numbers that change at every round: the numbering never stands
	const p = SAVED_BY_SPACES();
	let n = 0;
	const restless = (ctx, { read } = {}) => p.measure(ctx, { read: read && ((api) => read({ ...api, textSheetOf: () => (n += 1) })) });
	const { whys, step, result, issues } = settled(p, { measure: restless });
	assert.deepEqual([whys.includes('last'), step, result.converged], [false, null, false]);
	assert.deepEqual(issues.map((issue) => issue.code), ['settle-not-converged']);
});

test('the last sheet is not looked at, however little it holds, where a table stands on a landscape sheet of its own', () => {
	const { result, whys, step, laid } = settled(withTable({ wide: 'landscape' }, 80, 9));
	assert.ok(laid.used[laid.sheets - 1] <= LAST_FILL * 879);
	assert.deepEqual([result.turned.length, whys.includes('last'), step], [1, false, null]);
	assert.ok(settled(withTable({ wide: 'fit' }, 80, 9)).whys.includes('last'), 'the same page with the table drawn smaller is asked');
});

test('every text size and density has its own spaces, and gives of those', () => {
	const asked = [[{ size: 's' }, '8pt'], [{ size: 'm' }, '9pt'], [{ size: 'l' }, '10.5pt'], [{ density: 'compact' }, '6.5pt'], [{ size: 'l', density: 'compact' }, '7.5pt']];
	for (const [options, gap] of asked) {
		// (the first page of each that is saved by its spaces)
		let found = null;
		for (let count = 20; !found && count < 80; count += 1) {
			const p = lines(count, { options });
			const { result } = settled(p);
			if (result.spaces) found = { p, result };
		}
		assert.equal(found.p.html.style.getPropertyValue('--pe-gap'), `calc(${gap} * ${found.result.spaces})`, JSON.stringify(options));
	}
});

/**
 * What opens the last sheet of a page whose picture can make the room: [the page after its picture, px the picture has to
 * give by itself, px beside tight closing lines]. In px of 879: the ten lines and the picture before it end 624 down with
 * the 12 below them, and 66.67 go to the closing lines and the space above them, 14.67 less where they are tight.
 */
const OPENERS = {
	'a text': [(p) => { p.words(8); p.words(3); }, 44, 29], // 160, 12, 60: 43.67 over, 29 with the closing lines tight
	'a text that begins on the sheet before': [(p) => p.words(14), 92, 77], // 280: 91.67, 77
	'a section': [(p) => { p.words(6); p.heading('A part', 'part'); p.words(3); }, 70, 56], // 120, 26.67, 40.8, 10.67, 60: 69.8, 55.13
	'a picture': [(p) => { p.words(9); p.picture(100); }, 104, 89], // 180, 12, 100: 103.67, 89
	'a quotation': [(p) => { p.words(9); p.quote(2); }, 47, 33], // 180, 12, 43.2: 46.87, 32.2
	'a rule and a line': [(p) => { p.words(11); p.rule(); p.words(1); }, 90, 76], // 220, 16, 6.13, 16, 20: 89.8, 75.13
	'the closing lines under a line': [(p) => { p.words(11); p.words(1); }, 64, 49], // 220, 12, 20: 63.67, 49
};

/** Ten lines, a picture 400 px high, and what comes after it. */
function pictureAnd(more, { colophon = true } = {}) {
	const p = paper();
	p.words(10);
	p.picture(400);
	more(p);
	if (colophon) p.colophon();
	return p;
}

/** The sheets of a page, settled without a look at its last sheet, once its first picture is drawn `tall` px high; `tight`: its closing lines tight as well. */
function sheetsWithPicture(p, tall, { tight = false } = {}) {
	without(p);
	p.doc.querySelector('img').style.setProperty('height', `${tall}px`);
	if (tight) p.doc.querySelector('.pe-colophon').setAttribute('data-pe-tight', '');
	return p.lay().sheets;
}

test('a picture gives what the page wants of it beside the tight closing lines, whatever opens the last sheet: the px that bring it back, and 4 or 5 more', () => {
	// lastsheet.js, WHAT IS WANTED and A PICTURE FIRST ("asked for what is wanted less what a tight colophon gives"), against
	// the paper: the picture made lower by hand until the last sheet is gone, by itself and with the closing lines tight
	for (const [name, [more, alone, beside]] of Object.entries(OPENERS)) {
		assert.deepEqual([alone - 1, alone].map((by) => sheetsWithPicture(pictureAnd(more), 400 - by)), [2, 1], `${name}: ${alone} px`);
		assert.deepEqual([beside - 1, beside].map((by) => sheetsWithPicture(pictureAnd(more), 400 - by, { tight: true })), [2, 1], `${name}: ${beside} px beside the closing lines`);
		const p = pictureAnd(more);
		const { result, step } = settled(p);
		assert.deepEqual([result.sheets, step.saved, 'picture' in step, result.tightened, isTight(p)], [1, true, true, true, true], `${name}: ${JSON.stringify(step)}`);
		const by = 400 - p.sizeOf(p.doc.querySelector('img')).height;
		assert.ok(by === beside + 4 || by === beside + 5, `${name}: ${by} px given, ${beside} wanted beside the closing lines`);
	}
});

test('a page saved by its picture ends with the closing lines tight, on the page and in the result; where its first settle left them tight, the picture is asked for all that is wanted, and it is the same page', () => {
	// lastsheet.js: "the picture was asked for the rest". Two lines, 26.67 and the closing lines on the last sheet, 51 px free
	// before it: 55.67 wanted, 41 and 4 of the picture, 0.887 of 400 px. With the closing lines tight before anything is asked
	// 14.67 px less are held, and the 41 that are wanted are asked of the picture whole, with the 4.
	const pages = [];
	for (const [left, make, held] of [[false, () => TAKEN_FIRST(), 107], [true, () => keptTight(TAKEN_FIRST()), 92]]) {
		const plain = make();
		const old = without(plain);
		assert.deepEqual([old.result.sheets, old.result.tightened, isTight(plain)], [3, left, left], 'as the first settle leaves the page');
		const p = make();
		const { result, step, laid } = settled(p);
		const [, second] = p.doc.querySelectorAll('img');
		assert.deepEqual(step, { sheets: 3, held, room: 51, saved: true, picture: p.log.el(second), scale: 0.887, to: 2 });
		assert.deepEqual([result.sheets, laid.sheets, p.sizeOf(second).height, result.tightened, isTight(p)], [2, 2, 354, true, true]);
		pages.push(wholePage(p.doc));
	}
	assert.equal(pages[0], pages[1]);
});

test('where a hole closed after it leaves the last sheet the room, the closing lines of a page saved by its picture have their space again, and the result says so', () => {
	// lastsheet.js: "A round of more() gives that space back where the sheet then has room". 32 lines in six texts end 700 px
	// down the first sheet, and the picture, 240 px, opens the second, 179 are free before it. 106.67 px stand on the third
	// (2 lines, 26.67, 40) and 31 are free before them: 75.67 wanted, 65 of the picture, 0.729, 174 px. So high it misses the
	// first sheet by 7 px, which its spaces give, and the last sheet ends at 30 lines, 36, 26.67 and 40: 702.67 of 879
	const p = paper();
	for (const count of [6, 6, 5, 5, 5, 5]) p.words(count);
	p.picture(240);
	for (const count of [8, 8, 7, 7]) p.words(count);
	p.colophon();
	const picture = p.doc.querySelector('img');
	const { result, step, laid } = settled(p);
	assert.deepEqual(step, { sheets: 3, held: 107, room: 31, saved: true, picture: p.log.el(picture), scale: 0.729, to: 2 });
	assert.deepEqual([result.sheets, p.sizeOf(picture).height, result.holes.closed.length, Math.round(laid.used[1] * 100) / 100], [2, 174, 1, 702.67]);
	assert.deepEqual([result.tightened, isTight(p)], [false, false]);
});

test('where the picture saves nothing the closing lines stand as the first settle left them, loose or tight, and the result says so', () => {
	// (the same page, its second picture in a box that stays as high: 0.887 is tried in vain. The least factor gives 7.2 px of
	// the second sheet's four spaces and 24.8 of 21 lines, its own and the two that should come back: 32 where 41 are wanted
	// beside the closing lines. So the page is settled afresh for it at both factors, in vain: SETTLED AFRESH ALL THE SAME)
	const afresh = { at: [0.92, 0.85], why: 'settled afresh it saves no sheet' };
	for (const [left, make, held, still] of [[false, () => TAKEN_FIRST(pictureInABox), 107, 90], [true, () => keptTight(TAKEN_FIRST(pictureInABox)), 92, 90]]) {
		const plain = make();
		const old = without(plain);
		const p = make();
		const { result, step } = settled(p);
		const [, second] = p.doc.querySelectorAll('img');
		assert.deepEqual(step, { sheets: 3, held, room: 51, tried: { picture: p.log.el(second), scale: 0.887 }, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still, afresh });
		assert.deepEqual([result.sheets, result.tightened, isTight(p)], [3, left, left]);
		assert.equal(wholePage(p.doc), wholePage(plain.doc), 'the page is as the first settle left it');
		assert.deepEqual([facts(result), p.ctx.ledger.size], [facts(old.result), plain.ctx.ledger.size]);
	}
});

test('a hole the page had before does not count against the sheet, for the spaces and for a picture alike', () => {
	for (const [seed, by] of [[1839, 'factor'], [254, 'picture']]) {
		const old = without(drawnPage(seed));
		const { result, step } = settled(drawnPage(seed));
		assert.ok(empty(old.result) > 0.25 && empty(result) > 0.25, 'a hole before, and still there');
		assert.ok(step.saved && by in step, JSON.stringify(step));
	}
});

// ---------------------------------------------------------------- the list of addresses first

test('(the list on this paper is as high as the stylesheet sets it, in one column and in two: ten addresses are 204.83 px, and 85.97)', () => {
	const rules = readFileSync(new URL('../../../css/print/_furniture.scss', import.meta.url), 'utf8');
	for (const rule of [
		'.pe-end { margin-top: var(--pe-end-gap); }', '.pe-end > .pe-end-title { border-top: 2pt solid transparent; break-inside: avoid; }', 'border-top: 1pt solid var(--pe-ink); margin-bottom: 12pt; }',
		'.pe-end-title { font: 600 7pt/1 var(--pe-sans);', 'color: var(--pe-ink-3); margin: 0 0 7pt; }',
		'margin: 0 0 var(--pe-end-item-gap) !important; font-size: 0.86em; line-height: 1.42; break-inside: avoid; }',
		".pe-end ol[data-pe-end-cols='2'] { column-count: 2; }", '.pe-end ol[data-pe-end-cols] > li { margin-bottom: 0 !important; padding-top: 1.2pt; line-height: 1.36; }',
		'.pe-end ol > li:first-child { break-before: avoid; break-after: avoid; }', '.pe-end[data-pe-brief] ol > li:first-child { break-after: auto; }', '.pe-end ol > li:last-child { break-before: avoid; }',
	]) assert.ok(rules.includes(rule), rule);
	const high = (count, columns) => {
		const p = paper();
		const list = p.addresses(count);
		if (columns) list.setAttribute('data-pe-end-cols', String(columns));
		return Math.round((p.lay().used[0] - 29 * (4 / 3)) * 100) / 100; // (the label and the space under it: 29pt)
	};
	assert.deepEqual([[10, 0], [10, 2], [5, 0], [5, 2]].map((of) => high(...of)), [204.83, 85.97, 100.08, 51.58]);
});

test('two addresses and the closing lines alone on a last sheet: the list is set in two columns with the closing lines tight, and nothing else on the page is changed, though a picture could make the room too', () => {
	// 5 lines (100), 12, the picture (400), 12, 5 lines (100), 26.67, the label and the space under it (38.67) and eight of the ten addresses (162.93) end 852.26 down the first
	// sheet, of 879; the last holds two (37.23), 26.67 and the closing lines (40). 103.9 less 26.74 and with the 4.67 between two addresses are 81.83 wanted, 14.67 of them the
	// closing lines give. In two columns the ten are 118.86 px lower
	const plain = SAVED_BY_LIST();
	const old = without(plain);
	assert.deepEqual([filled(old.laid), old.result.tightened], [[852.26, 103.9], false]);
	const p = SAVED_BY_LIST();
	const { result, step, whys, laid, issues } = settled(p);
	assert.deepEqual(step, { sheets: 2, held: 104, room: 27, above: 5, saved: true, list: 2, to: 1 });
	assert.deepEqual(whys.slice(whys.indexOf('last')), ['last', 'holes', 'number', 'last', 'final'], 'set, then the holes asked and the sheets numbered once more, one look, and described');
	assert.deepEqual([result.sheets, filled(laid), result.converged, result.exact, result.tightened, 'spaces' in result], [1, [827.31], true, true, true, false]);
	assert.deepEqual(issues, []);
	assert.equal(p.sizeOf(p.doc.querySelector('img')).height, 400);
	// the page of the first settle with the two marks written by hand is that page to the letter
	plain.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', '2');
	plain.doc.querySelector('.pe-colophon').setAttribute('data-pe-tight', '');
	assert.equal(wholePage(p.doc), wholePage(plain.doc));
	// (where its list may not stand in columns the picture gives: 67.16 px and the 4 for the rounding, 0.822 of its size)
	const other = SAVED_BY_LIST(0);
	const by = settled(other);
	assert.deepEqual([by.step.saved, by.step.picture, by.step.scale, by.result.sheets], [true, other.log.el(other.doc.querySelector('img')), 0.822, 1]);
});

/** Why the measures of a settle's steps are asked on a page without a contents list: one round of the numbers. */
const ROUND = 'tighten holes number holes tighten';

test('a list tried in vain leaves nothing behind, whatever comes after it: the page and the answer are to the letter those of a page whose list may stand in one column only, and the step tells of the try beside them', () => {
	// (an odd number of addresses gives less than was reckoned: the last row of two columns holds one. Seven are 73.2 px lower in two, where 84.31 are asked, five 48.5, where 54.41 are)
	const cases = [
		// [the page, what saves it, sheets, why each measure was asked from the look at the last sheet on, layouts, what the step tells of the list]
		[LIST_THEN_PICTURE, 'picture', 1, 'last | holes number last | holes number last | final', 4, { tried: { list: 2 } }],
		[LIST_THEN_SPACES, 'spaces', 1, 'last | holes number last | last last | tighten tighten holes number holes last | final', 7, { tried: { list: 2 } }],
		// (146 px on the second sheet: more than its one sheet's spaces could give, so they are not asked by themselves; with the 71.5 px of the list's columns counted
		// they are, in vain: 85 px are still held at the least factor, and settled afresh with the list so, at 0.92 and at 0.85, the page has two sheets as well)
		[LIST_IN_VAIN, null, 2, `last | last | ${ROUND} last | ${ROUND} last | final`, 5, { both: { why: 'the least factor saves no sheet', factor: 0.85, still: 85, afresh: { at: [0.92, 0.85], why: 'settled afresh it saves no sheet' } } }],
	];
	for (const [make, by, sheets, whys, layouts, told] of cases) {
		const plain = make(0);
		const old = settled(plain);
		assert.deepEqual([old.step.saved ? savedBy(old.step) : null, 'tried' in old.step, 'both' in old.step], [by, false, false]);
		const p = make();
		const now = settled(p, { standing: p.standing, measure: undefined });
		const about = `${by || 'nothing'} saves it: ${JSON.stringify(now.step)}`;
		assert.deepEqual(now.step, { ...old.step, ...told }, about);
		assert.equal(besideMay(p), besideMay(plain), about);
		assert.deepEqual([facts(now.result), p.ctx.ledger.size, now.issues], [facts(old.result), plain.ctx.ledger.size, []], about);
		assert.deepEqual([now.result.sheets, columnsOf(p), now.result.layouts], [sheets, null, layouts], about);
		assert.equal(now.whys.slice(now.whys.indexOf('last')).join(' '), whys.replaceAll(' |', ''), about);
	}
});

test('where neither the list nor the spaces save the sheet by themselves, the spaces are asked once more with the list in columns: the page settled afresh has both, and is to the letter the page those spaces give from the start with its list set so', () => {
	// lastsheet.js, THE LIST AND THE SPACES TOGETHER: "what the columns give, the spaces need not, and a sheet comes back that neither brings back alone".
	// 5 lines, a picture of 300 px, 14 lines and seven addresses: 103.9 px on a second sheet. In two columns the seven are 73.2 px lower, where 84.31 are asked
	// (the list is tried, in vain); the spaces at their least still leave 88 there, and settled afresh at 0.92 and at 0.85 they save nothing either; with the list in columns 0.9 of
	// them do it. And with a line more, 124.85 px: the list is too low to be tried by itself, and the least factor does it with the list in columns (877 px of 879). The reckoning
	// says no more than that one, and the middle between it and the mildest there is is tried all the same, 0.92, and then the middle between those, 0.885: two looks that do not hold.
	const [dark, tight] = [`${ROUND} last | ${ROUND} last`, 'tighten tighten holes number holes last'];
	const cases = [
		[LIST_WITH_SPACES, 0.9, 0.98, { sheets: 2, held: 104, room: 10, above: 5, tried: { list: 2 } }, `last | holes number last | last | ${dark} | last last | ${tight} | final`, 10],
		[LOW_LIST_WITH_SPACES, 0.85, 0.97, { sheets: 2, held: 125, room: 11, above: 5 }, `last | last | ${dark} | last last last | ${tight} | final`, 9],
	];
	for (const [make, factor, type, asked, whys, layouts] of cases) {
		// (neither alone: a page whose list may stand in one column only keeps its second sheet, 88 px of it at the least factor)
		const alone = settled(make(0));
		assert.deepEqual([alone.result.sheets, alone.step.saved, alone.step.why, alone.step.still, alone.step.afresh.why], [2, false, 'the least factor saves no sheet', 88, 'settled afresh it saves no sheet']);
		const p = make();
		const { result, step, whys: asks, issues, laid } = settled(p, { standing: p.standing, measure: undefined });
		const about = JSON.stringify(step);
		assert.deepEqual(step, { ...asked, saved: true, factor, type, list: 2, to: 1, tokens: 38 }, about);
		assert.deepEqual([result.sheets, laid.sheets, result.spaces, columnsOf(p), result.layouts, issues], [1, 1, factor, '2', layouts, []], about);
		assert.equal(asks.slice(asks.indexOf('last')).join(' '), whys.replaceAll(' |', ''), about);
		assert.equal(p.html.style.getPropertyValue('--pe-gap'), `calc(9pt * ${factor})`, about);
		// the page those spaces give from the start, with the list in columns: nothing is left over from the page before, and nothing of the tries
		const made = () => {
			const one = make();
			one.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', '2');
			return one;
		};
		const small = spacedAt(made, factor);
		assert.equal(wholePage(p.doc), wholePage(small.p.doc), about);
		assert.deepEqual(pageOnly(result), pageOnly(small.result), about);
		// made again from its notes in the next stay: the same page, its list in columns and its spaces as small
		const once = wholePage(p.doc);
		p.ctx.ledger.restore();
		assert.equal(columnsOf(p), null, 'given back');
		p.ctx = p.view.contextFor({ paper: 'letter' });
		const next = settled(p);
		assert.deepEqual([next.result.again, next.result.spaces, next.result.sheets, columnsOf(p)], [true, factor, 1, '2'], about);
		assert.equal(wholePage(p.doc), once, about);
		p.ctx.ledger.restore();
	}
});

test('a page that is kept for its fewer holes and ends on little: its list gives for that sheet as on any page, beside spaces that have given and stay as they are', () => {
	// lastsheet.js, THE CONTRACT, `spaces: false`: "the page's own last sheet is asked about and the list or a picture alone may give for it"; settle.js > settleWith keeps the
	// layout the list gave. 24 lines and a picture of 620 px that misses their sheet: at 0.92 it stands there, drawn at 0.63 of its size, and the page ends with two addresses on a third sheet
	const p = LIST_ONCE_KEPT();
	const { result, step, spaces, ended, whys, laid, issues } = settled(p);
	assert.deepEqual([step, spaces.sheets, spaces.holes, spaces.kept], [null, 3, 1, 0.92], 'the page that stood ended on more than a quarter of a sheet');
	assert.deepEqual(ended, { sheets: 3, held: 103, room: 57, above: 4, saved: true, list: 2, to: 2 });
	assert.deepEqual(whys.slice(whys.lastIndexOf('spaces')), ['spaces', 'last', 'holes', 'number', 'last', 'final']);
	assert.deepEqual([result.sheets, laid.sheets, result.spaces, columnsOf(p), result.holes.left.length], [2, 2, 0.92, '2', 0]);
	assert.deepEqual([result.tightened, isTight(p), result.converged, issues], [true, true, true, []]);
	const small = keptAt(LIST_ONCE_KEPT, 0.92);
	assert.equal(small.by, 'list');
	assert.equal(wholePage(p.doc), wholePage(small.p.doc), 'to the letter the page those spaces give from the start, saved by its list');
	assert.deepEqual(facts(result), { ...facts(small.result), spaces: 0.92 });
	// where its list may stand in one column only, nothing gives: its spaces are not asked again
	const other = settled(LIST_ONCE_KEPT(0));
	assert.deepEqual([other.result.sheets, other.result.spaces, other.ended.saved, other.ended.why, 'tried' in other.ended], [3, 0.92, false, 'the spaces have given already', false]);
});

/** The same page, its ledger never able to make a settle again from its notes. */
function neverAgain(p) {
	p.ctx.ledger = Object.create(p.ctx.ledger, { redo: { value: () => false } });
	return p;
}

/** A page that is not made again from its notes the `nth` time that is asked for (never seen: the notes name nodes that stand). */
function notTheTime(p, nth) {
	const own = p.ctx.ledger;
	let times = 0;
	p.ctx.ledger = Object.create(own, { redo: { value: (notes) => ((times += 1) === nth ? false : own.redo(notes)) } });
	return p;
}

test('where the settle that stood cannot be made again once the holes were asked about in vain, its last sheet is asked about once more, whatever had saved it: its list, a picture or its spaces', () => {
	// settle.js > settleWith: "What had saved its last sheet went with the settle that stood: it is asked for once more, as of any page". (Never seen: the notes name nodes that stand)
	for (const [by, make] of Object.entries(HOLE_STAYS)) {
		const good = make();
		const one = settled(good);
		assert.deepEqual([one.step.saved, savedBy(one.step), one.spaces.kept, one.ended, one.result.holes.left.length], [true, by, false, null, 1], by);
		const p = neverAgain(make());
		const now = settled(p);
		assert.equal(now.spaces.why, 'the settle that stood could not be made again', by);
		assert.deepEqual([now.step, now.ended], [one.step, one.step], `${by}: it saves the sheet as before`);
		assert.equal(wholePage(p.doc), wholePage(good.doc), `${by}: and it is the same page`);
		assert.deepEqual(facts(now.result), facts(one.result), by);
		// (and a layout that fails in that asking leaves the page its steps make: nothing stands of what had saved the sheet)
		const look = now.whys.indexOf('last', now.whys.lastIndexOf('spaces'));
		const q = neverAgain(make());
		let n = 0;
		const failed = settled(q, { measure: (ctx, how) => {
			if ((n += 1) === look + 1) throw new Error('no layout');
			return q.measure(ctx, how);
		} });
		const plain = make();
		without(plain);
		assert.deepEqual([failed.issues.map(({ code }) => code), n, failed.ended, failed.result.spaces, failed.result.exact], [['failed:measure'], look + 1, null, undefined, false], by);
		assert.equal(wholePage(q.doc), wholePage(plain.doc), by);
	}
	// and where nothing had saved it, here for it holds enough, it is not looked at a second time
	const { spaces, whys, ended } = settled(neverAgain(pageOf(['picture', 360], ['picture', 780])));
	assert.deepEqual([spaces.why, ended, whys.filter((why) => why === 'last').length], ['the settle that stood could not be made again', null, 1]);
});

/** A page whose list of eight addresses goes over to a second sheet with its last two, under a piece `high` px high that can give nothing: the sixth of them ends 250.36 px and `high` down the first, of 879. */
const AT_THE_FOOT = (high) => pageOf(['words', 1], ['piece', high], ['words', 1], ['addresses', 8]);

test('(the three pages below, their list set in two columns by hand and the closing lines tight, have one sheet)', () => {
	for (const [high, free] of [[626, 2.64], [627, 1.64], [628, 0.64]]) {
		const p = AT_THE_FOOT(high);
		const { sheets, used } = p.lay();
		assert.deepEqual([sheets, Math.round((p.H - used[0]) * 100) / 100], [2, free]);
		p.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', '2');
		assert.equal(p.lay().sheets, 2, 'not by the columns alone');
		p.doc.querySelector('.pe-colophon').setAttribute('data-pe-tight', '');
		assert.equal(p.lay().sheets, 1);
	}
	const { step, result } = settled(AT_THE_FOOT(626));
	assert.deepEqual([step.saved, step.list, result.sheets], [true, 2, 1], 'and the first of them is saved so');
});

test('a list that would save the sheet in columns is tried', () => {
	// lastsheet.js > LIST_SPARE: "In n columns a list is lower by (1 - 1/n) of its height at the most, and by this much more". What it is lower by besides is the space between its
	// entries (4.67 px of every 20.95), of which columns keep 1.6: 1.18 times half its height for a long list of addresses, 1.19 for eight
	for (const high of [627, 628]) {
		const { step, result } = settled(AT_THE_FOOT(high));
		assert.deepEqual([step.saved, step.list, result.sheets], [true, 2, 1], `${high} px: ${JSON.stringify(step)}`);
	}
});

// ---------------------------------------------------------------- an earlier part's end, once the list or a picture saved the page's own last sheet

/** What each measure from the first one asked for `why` on finds the list of addresses set in: [columns, ...]; every measure of a settle on `measure` is one. */
function columnsFrom(make, why) {
	const p = make();
	const seen = [];
	const { whys, ...said } = settled(p, { measure: (ctx, how) => {
		seen.push(columnsOf(p));
		return p.measure(ctx, how);
	} });
	assert.equal(seen.length, whys.length);
	return { p, whys, ...said, seen, from: seen.slice(whys.indexOf(why)) };
}

test('(the pages below are in two parts, the second behind a break: the first ends 40 px down its second sheet, which its spaces from 0.905 on bring back, or 92 px, which they do not at their least; and the last sheet, 104 px, comes back with the list in two columns)', () => {
	// 17 texts of 40 px with 12 between them are 872 of 879 px. 36 lines and 17 spaces at 0.905 (a line of 20 px is 20 * 0.981 * 0.981 then): 692.9 and 184.62; at 0.91 they are 879.94 px;
	// 38 lines and 18 spaces at 0.85: 715.08 and 183.6. The second part: its heading at the head of a sheet (28.8), 10.67, 28 lines (560), 26.67, the label and the space under it (38.67) and
	// eight of ten addresses (162.93); two addresses (37.23), 26.67 and the closing lines (40) go over. The ten in two columns are 85.97 px, with 12 and 40 under them 802.77 in all
	assert.deepEqual([17, 18, 19].map((count) => filled(without(PART_BEFORE_LIST(count)).laid)), [[872, 827.73, 103.9], [872, 40, 827.73, 103.9], [872, 92, 827.73, 103.9]]);
	const set = (count) => () => {
		const p = PART_BEFORE_LIST(count);
		p.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', '2');
		return p;
	};
	assert.deepEqual([[18, 1], [18, 0.91], [18, 0.905], [19, 0.85]].map(([count, factor]) => spacedAt(set(count), factor).result.sheets), [3, 3, 2, 3]);
	const tight = set(18)();
	tight.doc.querySelector('.pe-colophon').setAttribute('data-pe-tight', '');
	assert.deepEqual(filled(tight.lay()), [872, 40, 802.77]);
});

test('a page whose own last sheet its list saved is asked once more, for an earlier part that ends on a few lines: the spaces bring that back, and the list stands in columns through it', () => {
	// lastsheet.js, A SHEET SAVED IS THE ANSWER: "What the list or a picture cannot do for the page is an earlier part's end (...), which only the spaces bring back: the answer says where there
	// is one that holds little (`parts`), settle.js then asks once more, and the list stands in columns through that asking as well". 40 px less the 7 free and with the 12 above them are 45
	// wanted, 55 with the slack; the least factor brings the part's end from 919 px to 850.85, and with the 12 and without the 7 it has given 73.15: 1 - 0.15 * 55 / 73.15 is 0.887
	const { p, result, step, part, back, whys, issues, laid, seen } = columnsFrom(PART_BEFORE_LIST, 'last');
	assert.deepEqual(step, { sheets: 4, held: 104, room: 51, above: 5, saved: true, list: 2, to: 3 });
	assert.deepEqual(part, { sheets: 3, part: 2, held: 40, room: 7, above: 12, saved: true, factor: 0.885, type: 0.977, to: 2, tokens: 38 });
	assert.deepEqual([result.sheets, laid.sheets, result.spaces, columnsOf(p), result.converged, result.exact, issues], [2, 2, 0.885, '2', true, true, []]);
	assert.equal(p.html.style.getPropertyValue('--pe-gap'), 'calc(9pt * 0.885)');
	// the list, one look, and it is looked at once more; the least factor and the one reckoned; settled afresh, and looked at. In every one of them from its own on the list stands in two columns.
	// Then, as the spaces were made smaller after it was set so, it is asked back in one (lastsheet.js > AND BACK IN ONE COLUMN): a look, the holes, the numbers, a look. The ten addresses are 196.3 px
	// high in one column at 0.885 for the 84.2 of two, 785.32 + 112.1 of 879, and two of them would be on a third sheet with the closing lines: they stay as they are, and the step says nothing of it
	assert.equal(whys.join(' '), `${STEPS} last holes number last last last last ${STEPS} last | last holes number last | final`.replaceAll(' |', ''));
	const asked = whys.length - 4;
	assert.deepEqual(seen, whys.map((_, i) => (i > whys.indexOf('last') && !(i >= asked && i < asked + 3) ? '2' : null)));
	assert.equal(back, null);
	// it is the page those spaces give from the start with its list set so: nothing is left over from the page before, the tight closing lines neither
	const made = () => {
		const one = PART_BEFORE_LIST();
		one.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', '2');
		return one;
	};
	const small = spacedAt(made, 0.885);
	assert.equal(wholePage(p.doc), wholePage(small.p.doc));
	assert.deepEqual(pageOnly(result), pageOnly(small.result));
	assert.deepEqual([filled(laid)[0], isTight(p), result.tightened], [867.8, false, false], '36 lines and 17 spaces: 687.26 and 180.54');
	// and it is made again from its notes in the next stay
	const once = wholePage(p.doc);
	p.ctx.ledger.restore();
	assert.equal(columnsOf(p), null, 'given back');
	p.ctx = p.view.contextFor({ paper: 'letter' });
	const next = settled(p);
	assert.deepEqual([next.result.again, next.result.spaces, next.result.sheets, columnsOf(p), next.step], [true, 0.885, 2, '2', null]);
	assert.equal(wholePage(p.doc), once);
});

test('where the spaces do not bring the part\'s end back the first answer stands: the list in columns, the closing lines tight and every space as it was, whatever was tried after it', () => {
	const cases = [
		// [the page, what the second asking says of it]
		// 97 px wanted; at the least factor the part still ends 19.68 px over its sheet. (`still`: "what the sheet that is asked about holds at that factor", the part's own: its last text of two lines, 37.64
		// px. The page's last sheet holds 761 then.) And settled afresh at both factors all the same it does not come back: two lines and 18 texts before them are 38 lines and 18 spaces, 898.68 px at 0.85
		[() => PART_BEFORE_LIST(19), { sheets: 3, part: 2, held: 92, room: 7, above: 12, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 38, afresh: { at: [0.92, 0.85], why: 'settled afresh it saves no sheet' } }],
		// 5 lines more: 204 less 7 and with 12 are 209, and the slack: more than the 130 that the part's one sheet could give
		[() => inTwoParts(19, ['words', 5], ...LIST_PART), { sheets: 3, part: 2, held: 204, room: 7, above: 12, saved: false, why: 'more than the sheets before could give', need: 219 }],
		[PART_BEFORE_A_HOLE, { sheets: 4, part: 2, held: 40, room: 7, above: 12, saved: false, why: 'it saves a sheet and leaves a hole', factor: 0.85 }],
		// and none is asked about: a line more is 224 px, over a quarter of the sheet; and a part that ends on its own sheet
		[() => inTwoParts(19, ['words', 6], ...LIST_PART), null],
		[() => PART_BEFORE_LIST(17), null],
	];
	for (const [make, says] of cases) {
		const p = make();
		const { result, step, part, spaces, issues } = settled(p);
		const about = JSON.stringify(part);
		assert.deepEqual([step.saved, step.list, part], [true, 2, says], about);
		assert.deepEqual([result.sheets, 'spaces' in result, result.tightened, spaces, issues], [step.to, false, true, null, []], about);
		// (the page of the first settle with the two marks written by hand)
		const plain = make();
		const old = without(plain);
		plain.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', '2');
		plain.doc.querySelector('.pe-colophon').setAttribute('data-pe-tight', '');
		assert.equal(wholePage(p.doc), wholePage(plain.doc), about);
		const first = firstAsked(make);
		assert.deepEqual([facts(result), p.ctx.ledger.size, old.result.sheets], [facts(first.result), first.p.ctx.ledger.size, step.sheets], about);
	}
});

test('a page whose own last sheet a picture saved is asked once more as well: settled afresh its picture is as large as it was, and the spaces bring back both ends, or the page stays as the picture left it, on no sheet more', () => {
	// lastsheet.js, THE CONTRACT: "The page is then taken back to `mark`, the factor written, and the steps run again", so the picture gives nothing any more: what it had brought back the spaces have to. The
	// last sheet holds three lines (60), 26.67 and the closing lines (40); before it stand the heading (28.8), 10.67, 160, 12, the picture (400), 12 and seven lines, 763.47 px: 126.67 - 115.53 + 12 - 14.67
	// are 8.47 px of the picture, and 4. With a line more it is 28.47, the 0.885 that the part's end wants leaves the last sheet over, and the least factor does both; with two more neither does
	const cases = [
		// [lines after the picture, the scale it is drawn at, what the second asking says, layouts]
		[7, 0.968, { saved: true, factor: 0.885, type: 0.977, to: 2, tokens: 38 }, 1],
		[8, 0.918, { saved: true, factor: 0.85, type: 0.97, to: 2, tokens: 38 }, 2],
		[9, 0.868, { saved: false, why: 'settled afresh it saves no sheet', factor: 0.85 }, 2],
	];
	for (const [count, scale, says, settles] of cases) {
		const make = () => PART_BEFORE_PICTURE(count);
		const p = make();
		const picture = p.doc.querySelector('img');
		const { result, step, part, whys, laid, issues } = settled(p);
		const about = `${count} lines: ${JSON.stringify(part)}`;
		assert.deepEqual(step, { sheets: 4, held: 127, room: Math.round(255.53 - 20 * count), above: 12, saved: true, picture: p.log.el(picture), scale, to: 3 }, about);
		assert.deepEqual(part, { sheets: 3, part: 2, held: 40, room: 7, above: 12, ...says }, about);
		assert.equal(whys.filter((why) => why === 'last').length, 2 + 3 + settles, `${about}: two looks, its own and two factors, and one at each settle afresh`);
		const stands = part.saved ? spacedAt(make, says.factor) : firstAsked(make);
		assert.equal(wholePage(p.doc), wholePage(stands.p.doc), about);
		assert.deepEqual([facts(result), issues], [part.saved ? { ...facts(stands.result), spaces: says.factor } : facts(stands.result), []], about);
		assert.deepEqual([laid.sheets, result.spaces, p.sizeOf(picture).height, picture.hasAttribute('data-pe-fitted')], part.saved ? [2, says.factor, 400, false] : [3, undefined, 347, true], about);
	}
});

test('where the page cannot be made again after an earlier part\'s end was asked about in vain, nothing stands of what had saved its last sheet, and the result says so: it is the page its steps make, on as many sheets as at first', () => {
	// (never seen: the notes name nodes that stand.) settle.js > settleWith: "null where the page could not be made again and was settled as it was first (nothing stands of what had saved the sheet)"
	// (lastsheet.js, A HOLE AT THE FIRST FACTOR: "one settle is made half way from its factor to 1 ... On a page without a hole it is the next settle, before the tighter one." The list's page leaves one at 0.885, and is settled at 0.94 and at 0.85 after it: three settles, where the other page takes two)
	for (const [make, by, why, sheets, settles] of [[PART_BEFORE_A_HOLE, 'list', 'it saves a sheet and leaves a hole', 5, 3], [() => PART_BEFORE_PICTURE(9), 'picture', 'settled afresh it saves no sheet', 4, 2]]) {
		const p = neverAgain(make());
		const { result, step, part, ended, whys } = settled(p);
		assert.deepEqual([step.saved, savedBy(step), part.why, ended, whys.filter((one) => one === 'last').length], [true, by, `${why}, and the first settle could not be made again`, null, 2 + 3 + settles], by);
		const plain = make();
		const old = without(plain);
		assert.equal(wholePage(p.doc), wholePage(plain.doc), by);
		assert.deepEqual([facts(result), result.sheets, 'spaces' in result, isTight(p)], [facts(old.result), sheets, false, false], by);
	}
	// A page with a hole that stays is asked about that next, in vain; and the page that stood cannot be made again then either: it is settled a last time, and its last sheet, which
	// nothing had saved on the page that stood, is not asked about
	// (lastsheet.js, A HOLE AT THE FIRST FACTOR: "On a page that has holes left, asked before the tries against them (`wait`), it is the LAST settle of its way": 0.885 and 0.85 leave a hole more, and what is said is said of the one after them, at 0.94, on as many sheets as before)
	const whole = PART_BEFORE_TWO_HOLES();
	const good = settled(whole);
	const goodPage = wholePage(whole.doc);
	assert.deepEqual([good.step.list, good.part.why, good.part.factor, good.spaces.kept, good.ended, good.result.sheets], [2, 'settled afresh it saves no sheet', 0.94, false, null, 7]);
	const p = neverAgain(PART_BEFORE_TWO_HOLES());
	const { result, step, part, spaces, ended } = settled(p);
	assert.deepEqual([step.saved, part.why, part.factor, spaces.why, ended], [true, 'settled afresh it saves no sheet, and the first settle could not be made again', 0.94, 'the settle that stood could not be made again', null]);
	assert.deepEqual([result.sheets, columnsOf(p), spaces.sheets], [8, null, 8]);
	// Where it is the holes alone that it cannot be made again after, its list had saved that sheet, and does so once more
	const once = PART_BEFORE_TWO_HOLES();
	const own = once.ctx.ledger;
	let times = 0;
	once.ctx.ledger = Object.create(own, { redo: { value: (notes) => ((times += 1) > 1 ? false : own.redo(notes)) } });
	const again = settled(once);
	assert.deepEqual([again.part, again.spaces.why, again.ended, times], [good.part, 'the settle that stood could not be made again', good.step, 2]);
	assert.deepEqual([again.result.sheets, columnsOf(once), wholePage(once.doc)], [7, '2', goodPage]);
	// And where it is what waited for the tries against holes that was asked in vain: the spaces with the list in columns (lastsheet.js: WHERE HOLES ARE LEFT). Pieces of 360 and 870 px leave a hole of 0.59 that nothing closes. Then 33 lines,
	// whose foot of 219 px is no hole and too small for the picture after them, pictures of 350, 500 and 480 px with ten and three lines between them, twelve lines and four addresses, two of which go over to a seventh sheet with the closing
	// lines, 103.9 px. The list in columns does not do; the last picture at 0.888 of its size does, and then the two above it give for the feet before them, so that the page ends on the same 103.9 px of the sheet before. Smaller spaces have the
	// pictures otherwise, and every try against the holes has more of them. Then the spaces with the list are settled with, on a look's word, and save no sheet: made again after the tries, not after that
	const behindTwo = (...blocks) => pageOf(['piece', 360], ['piece', 870], ['words', 33], ...blocks, ['words', 12], ['addresses', 4]);
	const waited = () => behindTwo(['picture', 350], ['words', 10], ['picture', 500], ['words', 3], ['picture', 480]);
	const stood = settled(waited());
	assert.deepEqual([stood.step.picture, stood.step.scale, stood.step.to, stood.part.sheets, stood.part.waits, stood.spaces.kept, stood.late.both.why, stood.result.sheets], ['/img[3]', 0.888, 6, 6, true, false, 'settled afresh it saves no sheet', 6]);
	const q = notTheTime(waited(), 2);
	const now = settled(q);
	assert.deepEqual([now.step, now.part, now.spaces, now.late.both.why], [stood.step, stood.part, stood.spaces, 'settled afresh it saves no sheet, and the first settle could not be made again']);
	assert.deepEqual([now.late.why, now.late.saved], ['asked before the tries against holes', false], 'of the spaces by themselves');
	const plain = waited();
	const old = without(plain);
	assert.equal(wholePage(q.doc), wholePage(plain.doc));
	assert.deepEqual([facts(now.result), now.result.sheets, 'spaces' in now.result, columnsOf(q), now.back], [facts(old.result), 7, false, null, null]);
	// (and where that asking saves the sheet the page is the one it settled, on two sheets fewer than at first, and what the picture gave is gone with the settle it was made on: pictures of 340, 470 and 490 px with eleven and three lines
	// between them, five sheets at 0.85 with the list in two columns)
	const both = () => behindTwo(['picture', 340], ['words', 11], ['picture', 470], ['words', 3], ['picture', 490]);
	const r = both();
	const by = settled(r);
	assert.deepEqual([by.step.picture, by.step.to, by.part.waits, by.spaces.kept, by.late.saved, by.late.list, by.late.factor, by.late.to, by.back], ['/img[3]', 6, true, false, true, 2, 0.85, 5, null]);
	assert.deepEqual([by.result.sheets, by.result.spaces, r.sizeOf(r.doc.querySelectorAll('img')[2]).height], [5, 0.85, 490]);
	const same = spacedAt(() => {
		const one = both();
		one.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', '2');
		return one;
	}, 0.85);
	assert.equal(wholePage(r.doc) === wholePage(same.p.doc), true);
	assert.deepEqual(facts(by.result), { ...facts(same.result), spaces: 0.85 });
});

test('an earlier part\'s end is held against the page that its list or its picture had left: a hole that went with the last sheet is not there any more to make up for one that the spaces would open', () => {
	// lastsheet.js, THE CONTRACT: "`first` is the run that stands (a sheet is saved only where no hole is the price: HOLES_SLACK)". In px: the drawing misses the sheet of the 31 lines, which leave 219.53
	// of 879 empty, 0.2497 and no hole. 7 lines under it leave 221, 0.251: a hole; the piece behind it misses by 9, the two spaces of that sheet would give 5. The drawing gives those 9 and 4: 0.974,
	// 492 px, and the hole is gone with the last sheet. From 0.885 the spaces bring both ends back without it (the lines 6.4 and the spaces 2.8), three sheets, but 0.283 of the sheet of the 31 lines
	// is empty then, and 0.293 at the least factor: a hole, 0.05 and less over the one that was there at first, and all of it over what stands
	const plain = without(PART_BEFORE_A_DRAWING());
	const emptied = ({ result }) => [result.sheets, result.holes.left.map(({ sheet, empty: share }) => [sheet, share])];
	assert.deepEqual([filled(plain.laid), emptied(plain)], [[872, 40, 659.47, 658, 218], [5, [[4, 0.25]]]]);
	assert.deepEqual([0.885, 0.85].map((factor) => emptied(spacedAt(PART_BEFORE_A_DRAWING, factor))), [[3, [[2, 0.28]]], [3, [[2, 0.29]]]]);
	const p = PART_BEFORE_A_DRAWING();
	const { result, step, part, laid } = settled(p);
	assert.deepEqual(step, { sheets: 5, held: 218, room: 221, above: 12, saved: true, picture: p.log.el(p.doc.querySelector('svg')), scale: 0.974, to: 4 });
	assert.deepEqual(part, { sheets: 4, part: 2, held: 40, room: 7, above: 12, saved: false, why: 'it saves a sheet and leaves a hole', factor: 0.85 });
	const first = firstAsked(PART_BEFORE_A_DRAWING);
	assert.deepEqual([filled(laid), result.holes.left, result.spaces, wholePage(p.doc) === wholePage(first.p.doc)], [[872, 40, 659.47, 874], [], undefined, true]);
	assert.deepEqual(facts(result), facts(first.result));
});

test('what the options step is told of wide pieces is the page\'s that stands, also after an earlier part\'s end was asked about in vain', () => {
	// landscape.js > turnedOf, as for a page given up (above): the settles afresh draw the table of the second part at 0.875 and 0.881 of its size, and it stands at 0.854
	const make = () => {
		const p = paper();
		for (let k = 0; k < 18; k += 1) p.words(2);
		p.heading('The next part', 'next', { opens: true });
		addTable(p, 66);
		p.words(28);
		p.picture(500);
		p.words(5);
		p.addresses(10);
		p.colophon();
		return p;
	};
	const p = make();
	const { step, part } = settled(p);
	assert.deepEqual([step.list, part.saved, part.why], [2, false, 'it saves a sheet and leaves a hole']);
	assert.deepEqual([piecesOf(spacedAt(make, 0.85).p.ctx)[0].scale.portrait, piecesOf(p.ctx)[0].scale.portrait], [0.881, 0.854]);
	const first = firstAsked(make);
	assert.deepEqual(toldOfPieces(p), toldOfPieces(first.p));
	assert.ok(piecesOf(p.ctx).every((piece) => p.doc.querySelectorAll('table, img').includes(piece.el)), 'and they are the page\'s own');
});

test('a layout that fails while an earlier part\'s end is asked about leaves the page as its list or its picture saved it, or as the spaces then brought that end back, and the next count is the count', () => {
	for (const [make, saves] of [[PART_BEFORE_LIST, true], [() => PART_BEFORE_PICTURE(9), false]]) { // the spaces bring that end back, and the list is asked back in one column; two settles afresh in vain
		const good = make();
		const one = settled(good);
		const end = wholePage(good.doc);
		const stands = wholePage(firstAsked(make).p.doc);
		const old = make();
		without(old);
		// (the look, the holes and the numbers with what gave, and one look more: then the part's end is asked about)
		const first = one.whys.indexOf('last') + 1;
		assert.deepEqual(one.whys.slice(first - 1, first + 4), ['last', 'holes', 'number', 'last', 'last']);
		// (from this one on the page that the spaces saved stands: the look that opens the asking whether the list may be back in one column, and all of that asking)
		const back = saves ? one.whys.length - 4 : Infinity;
		assert.deepEqual(one.whys.slice(-5), saves ? ['last', 'holes', 'number', 'last', 'final'] : ['number', 'holes', 'tighten', 'last', 'final']);
		for (let k = first + 1; k <= one.whys.length; k += 1) {
			const p = make();
			let n = 0;
			const failing = (ctx, how) => {
				n += 1;
				if (n === k) throw new Error('no layout');
				return p.measure(ctx, how);
			};
			const { result, issues, back: said } = settled(p, { measure: failing });
			const about = `the ${k}. measure of ${one.whys.length} (${one.whys[k - 1]})`;
			assert.deepEqual([issues.map((issue) => issue.code), n, said], [['failed:measure'], k, null], `${about}: and nothing is measured after it`);
			const over = k >= back || k === one.whys.length;
			assert.deepEqual([result.exact, result.converged, result.spaces], [false, false, over ? one.result.spaces : undefined], about);
			assert.equal(wholePage(p.doc) === (over ? end : k > first + 3 ? stands : wholePage(old.doc)), true, about);
			if (k % 3) continue;
			const next = settled(p);
			assert.deepEqual([wholePage(p.doc) === end, next.result.sheets, next.result.exact], [true, one.result.sheets, true], `${about}: counted again`);
		}
	}
});

test('a page whose last sheet its list saved is settled from smaller spaces for its holes with the list in columns first, then in one where that page was no better, and is kept for what the page is then', () => {
	// lastsheet.js > THE LIST IN THE TRIES AGAINST HOLES: "The list of addresses that an asking set in columns stands so in the tries against holes, and the factors whose page so is no better are settled once more with the
	// list in one column, after every factor was tried with the columns". 24 lines, a picture of 620 px that misses their sheet, a line, a piece of 860 px that misses the next: two holes; and 31 lines and ten addresses, two of them on a fifth sheet. The spaces at 0.92 bring the
	// picture back to the first sheet, drawn at 0.63 (the second hole stays, whatever the spaces), and leave the two addresses over as they were: with the list in one column that page has five sheets where four stand.
	// So 0.92 is the better page with the list in columns, and need not be tried in one; 0.85 closes no more, and is tried so as well, on a sheet too many
	assert.deepEqual([0.92, 0.85].map((factor) => [spacedAt(() => HOLE_CLOSES(0), factor).result.sheets, without(spacedPage(HOLE_CLOSES, factor)).result.holes.left.length]), [[5, 1], [5, 1]]);
	const { p, result, step, spaces, ended, back, whys, laid, seen, from, issues } = columnsFrom(HOLE_CLOSES, 'spaces');
	assert.deepEqual(step, { sheets: 5, held: 104, room: 31, above: 5, saved: true, list: 2, to: 4 });
	assert.deepEqual(spaces, { holes: 2, sheets: 4, tried: [{ factor: 0.92, list: 2, sheets: 4, holes: 1 }, { factor: 0.85, list: 2, sheets: 4, holes: 1 }, { factor: 0.85, list: 1, sheets: 5, holes: 1 }], kept: 0.92, list: 2 });
	assert.deepEqual([ended, result.sheets, laid.sheets, result.spaces, result.holes.left.length, columnsOf(p), issues], [null, 4, 4, 0.92, 1, '2', []]);
	// (two looks at the page, one before the tries and one after them; and once its spaces are smaller the list is asked back in one column, in vain: the page would have a sheet more)
	const runs = from.reduce((list, columns, i) => (list.length && list.at(-1)[0] === columns ? list : [...list, [columns, i]]), []).map(([columns]) => columns);
	assert.deepEqual([from.length > 10, runs, back], [true, ['2', null, '2', null, '2'], null], `${whys.join(' ')}: in every try but the last, and in the page that is kept, made again from its notes`);
	const tried = whys.lastIndexOf('spaces') + 1;
	assert.deepEqual(whys.slice(tried).map((why, i) => [why, seen[tried + i]]), [['last', '2'], ['last', '2'], ['holes', null], ['number', null], ['last', null], ['final', '2']]);
	const made = () => {
		const one = HOLE_CLOSES();
		one.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', '2');
		return one;
	};
	const small = spacedAt(made, 0.92);
	assert.equal(wholePage(p.doc), wholePage(small.p.doc));
	assert.deepEqual(pageOnly(result), pageOnly(small.result));
	// (where nothing is better the page that stood is made again, its list in columns: HOLE_STAYS has such a page)
	const stays = columnsFrom(HOLE_STAYS.list, 'spaces');
	assert.deepEqual([stays.step.list, stays.spaces.kept, stays.spaces.tried.map(({ factor, list }) => [factor, list]), columnsOf(stays.p), stays.from.at(-1)], [2, false, [[0.92, 2], [0.85, 2], [0.92, 1], [0.85, 1]], '2', '2']);
});

// ---------------------------------------------------------------- the clock, and what each ending costs

test('the page does not depend on the clock, with a hole left and without: however long a layout takes, the same changes', () => {
	// (what the tries against holes may cost is reckoned from the page's weight: lastsheet.js > settleCost, and spaces-holes.test.mjs has its tests)
	const holed = [...[2, 25, 303, 143, 214].map((seed) => () => drawnPage(seed)), LIST_ONCE_KEPT]; // in vain, at 0.85, at 0.92 and not 0.85, and with a picture or a list that saves the last sheet
	for (const make of [SAVED_BY_SPACES, SAVED_BY_PICTURE, SAVED_BY_LIST, LIST_THEN_SPACES, PART_BEFORE_LIST, GIVEN_UP, ...holed]) {
		const still = make();
		const one = settled(still);
		assert.equal(one.spaces !== null, holed.includes(make), 'a page with a hole left, or one without');
		const moving = make();
		let at = 0;
		moving.win.performance.now = () => {
			at = at * 1.5 + 700;
			return at;
		};
		const other = settled(moving);
		assert.ok(at > 10 * HOLE_TIME, `${at} ms have gone by, far more than the tries may be reckoned to cost`);
		assert.equal(wholePage(moving.doc) === wholePage(still.doc), true);
		assert.deepEqual([other.step, other.part, other.spaces, other.ended, other.whys, facts(other.result)], [one.step, one.part, one.spaces, one.ended, one.whys, facts(one.result)]);
	}
});

test('a page saved in one stay is the same in the next: the notes make its spaces, its picture and the columns of its list again', () => {
	for (const make of [SAVED_BY_SPACES, SAVED_BY_PICTURE, SAVED_BY_LIST, LIST_ONCE_KEPT, HOLE_CLOSES, PART_BEFORE_PICTURE, () => PART_BEFORE_LIST(19), () => PART_BEFORE_PICTURE(9)]) {
		const p = make();
		const { result } = settled(p);
		const once = wholePage(p.doc);
		p.ctx.ledger.restore();
		p.ctx = p.view.contextFor({ paper: 'letter' });
		const next = settled(p);
		assert.equal(next.result.again, true);
		assert.equal(wholePage(p.doc), once);
		assert.deepEqual([next.result.sheets, next.result.spaces], [result.sheets, result.spaces]);
		p.ctx.ledger.restore();
	}
});

test('a page saved by its spaces and the tight closing lines is made again with both, in its stay and in the next: the same factor, not a second one on top', () => {
	// settle.js, SETTLED AGAIN: "the result is the first settle's, with `again: true`". 22 texts: 0.92 of the spaces and
	// the 11pt of the closing lines save the fourth sheet.
	const p = lines(22);
	const tight = () => p.doc.querySelector('.pe-colophon').hasAttribute('data-pe-tight');
	const { result, step } = settled(p);
	assert.deepEqual([step.saved, step.factor, result.spaces, result.tightened, tight(), result.sheets], [true, 0.92, 0.92, true, true, 3]);
	const once = wholePage(p.doc);
	for (const stay of ['the same stay', 'the next stay']) {
		if (stay === 'the next stay') {
			p.ctx.ledger.restore();
			assert.equal(tight(), false, 'given back');
			p.ctx = p.view.contextFor({ paper: 'letter' });
		}
		const next = settled(p);
		assert.deepEqual([next.result.again, next.result.spaces, next.result.tightened, tight(), next.result.sheets], [true, 0.92, true, true, 3], stay);
		assert.equal(p.html.style.getPropertyValue('--pe-gap'), 'calc(9pt * 0.92)', stay);
		assert.equal(wholePage(p.doc), once, stay);
		assert.deepEqual([next.step, next.whys], [null, ['again', 'final']], `${stay}: the last sheet is not asked again`);
	}
	// settled afresh all the same it is that page, and one whose closing lines the first settle left alone stays so
	assert.equal(settled(p, { again: false }).result.spaces, 0.92);
	assert.equal(wholePage(p.doc), once);
	const loose = SAVED_BY_SPACES();
	assert.equal(settled(loose).result.tightened, false);
	settled(loose);
	assert.equal(loose.doc.querySelector('.pe-colophon').hasAttribute('data-pe-tight'), false);
});

/** Why the measures of a settle's steps are asked, up to its last sheet, where two rounds of the numbering do. */
const STEPS = 'tighten holes number number holes tighten';

test('what each ending costs: a try is one layout, the page settled afresh its own, and made again the page takes one whatever it was saved by', () => {
	// lastsheet.js, THE CONTRACT: "The factor is tried on the page as it stands (one layout)", "as many looks as looksFor() buys, TRIES at most",
	// "at the cost of two layouts (the try, and the page laid out again as it was for the measure that describes it)";
	// settle.js: "takes two, of one layout". One layout more anywhere shows here.
	const cases = [
		// [the page, why each measure was asked, layouts]
		['more than could go', () => drawnPage(71), `${STEPS} | last | final`, 2],
		// (SETTLED AFRESH ALL THE SAME: "the page is settled afresh all the same, at AFRESH_FACTORS, the mildest first, and each settle is taken for what it gives (WHICH PAGE IS BETTER): the answer ends the asking": a settle and a look
		// for each, in vain twice, saved at the first, saved at the second)
		['the least factor in vain, and two settles in the dark', TEN_TEXTS, `${ROUND} | last last | ${ROUND} | last | ${ROUND} | last | final`, 5],
		['the least factor in vain, and saved in the dark at 0.92', IN_THE_DARK, `${ROUND} | last last | tighten holes fit holes number holes tighten | last | final`, 4],
		['the least factor in vain, and saved in the dark at 0.85', () => drawnPage(6), `${STEPS} | last last | ${STEPS} | last | tighten holes fit holes number number holes tighten | last | final`, 8],
		['saved by a picture', SAVED_BY_PICTURE, `${STEPS} | last | holes number last | final`, 3],
		// (a page without a contents list: one round of the numbers, one layout less)
		['saved by its list', SAVED_BY_LIST, 'tighten holes number holes tighten | last | holes number last | final', 2],
		// (An earlier part's end asked about after it: one look, of the layout that stands, and what the spaces cost on any page; where there is no such end, not the look either. That
		// page took as many before a part's end was asked about in this place, and its sections' numbers their two rounds)
		['saved by its list, an earlier part ending on a sheet of its own', () => PART_BEFORE_LIST(17), `${STEPS} | last | holes number last | final`, 3],
		['saved by its list, an earlier part\'s end holding more than could go', () => inTwoParts(19, ['words', 5], ...LIST_PART), `${STEPS} | last | holes number last | last | final`, 3],
		['saved by its list, the least factor in vain for an earlier part\'s end, and two settles in the dark', () => PART_BEFORE_LIST(19), `${STEPS} | last | holes number last | last last | ${STEPS} | last | ${STEPS} | last | final`, 9],
		// (and the list asked back in one column once the spaces are smaller, in vain: one look more at the page as it stands, one layout without the columns, and one with them again)
		['saved by its list, and an earlier part\'s end by the reckoned factor', PART_BEFORE_LIST, `${STEPS} | last | holes number last | last last last | ${STEPS} | last | last holes number last | final`, 9],
		['saved by a picture, two settles afresh in vain for an earlier part\'s end', () => PART_BEFORE_PICTURE(9), `${STEPS} | last | holes number last | last last last | ${STEPS} | last | ${STEPS} | last | final`, 10],
		['saved by the reckoned factor', SAVED_BY_SPACES, `${STEPS} | last last last | ${STEPS} | last | final`, 6],
		['settled afresh in vain', GIVEN_UP, `tighten holes fit holes number number holes tighten | last last last | ${STEPS} | last | final`, 8],
		['three tries, and the second settle saves it', () => drawnPage(1), `tighten holes fit holes number number holes tighten | last last last last last | ${STEPS} | last | ${STEPS} | last | final`, 11],
		// (A HOLE AT THE FIRST FACTOR: "the next is made half way from its factor to 1, before the tighter one". With its first picture that page has no hole left: the picture gives for the block under it, and the first of the factors is kept)
		['three tries, the settle leaves a hole, and the one half way to 1 saves it', () => drawnPage(616, { bare: [1] }), `${STEPS} | last last last last last | ${STEPS} | last | tighten holes fit holes number number holes tighten | last | final`, 2 + 4 + 2 + 3],
		// (its two looks, a settle at the reckoned factor, one half way to 1 and one at the least, and the page as the list had left it made again: a layout for each look, two for each settle)
		['saved by its list, and three settles afresh for an earlier part\'s end, of which two leave a hole', PART_BEFORE_A_HOLE, `${STEPS} | last | holes number last | last last last | ${STEPS} | last | ${STEPS} | last | ${STEPS} | last | final`, 3 + 2 + 3 * 2 + 1],
		// (WHICH PAGE IS BETTER and WHAT A LOOK VOUCHES FOR. A page kept without the sheet that was asked about: four looks, the settle that is kept, the least factor in vain, and the page that was kept made again from its notes, a
		// layout. A page whose mildest better look has not that sheet back and whose least one has: the same settles, and the second one is the answer. A page with a sheet fewer at every look and no better page: four looks, and the two
		// settles in the dark)
		['a page kept without the sheet that was asked about', TWO_ENDS, `${STEPS} | last last last last last | ${STEPS} | last | ${STEPS} | last | final`, 2 + 4 + 2 + 2 + 1],
		['the sheet back with the second factor', () => pageOf(...part(...two(17)), ...part(['words', 41])), `${STEPS} | last last last last last | ${STEPS} | last | ${STEPS} | last | final`, 2 + 4 + 2 + 2],
		['a sheet fewer at the least factor, and no better page', () => pageOf(...NOT_LITTLE, ...part(['words', 52]), ...part(['words', 45])), `${STEPS} | last last last last last | ${STEPS} | last | ${STEPS} | last | final`, 2 + 4 + 2 + 2 + 1],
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

test('the layout handed to the preview is that of the page as it was saved, or put back', () => {
	for (const [make, sheets] of [[SAVED_BY_SPACES, 4], [SAVED_BY_PICTURE, 1], [SAVED_BY_LIST, 1], [LIST_WITH_SPACES, 1], [LIST_IN_VAIN, 2], [LIST_ONCE_KEPT, 2], [PART_BEFORE_LIST, 2], [PART_BEFORE_A_HOLE, 4], [GIVEN_UP, 3]]) {
		const plain = make();
		settled(plain, { standing: plain.standing, measure: undefined });
		const p = make();
		const kept = [];
		const standing = () => {
			const layout = p.standing();
			// (a layout is read only while the page is as it was laid out: t3-paper.mjs)
			return { ...layout, keep: (boxes, write) => { kept.push(layout.measure({ read: (api) => api.sheets }).answer); write(); return { W: 663 }; } };
		};
		const { result } = settled(p, { standing, measure: undefined, show: true });
		assert.deepEqual([kept, result.sheets, result.shown], [[sheets], sheets, { W: 663 }]);
		assert.equal(wholePage(p.doc), wholePage(plain.doc));
	}
});

test('a settle that has to be made once more (its walk of the boxes did not stand) looks at the last sheet afresh: nothing is made smaller twice', () => {
	for (const make of [SAVED_BY_SPACES, SAVED_BY_PICTURE, SAVED_BY_LIST, LIST_THEN_PICTURE, PART_BEFORE_LIST, GIVEN_UP]) {
		const once = make();
		const one = settled(once, { standing: once.standing, measure: undefined });
		const p = make();
		const standing = (ctx, { whole }) => ({ ...p.standing(), audit: () => whole });
		const result = settle(p.ctx, { standing });
		const { steps, issues } = p.log.read();
		assert.deepEqual(issues.map((issue) => issue.code), ['walk-not-whole']);
		assert.deepEqual(steps.filter((step) => step.name === 'last-sheet').map((step) => step.data), [one.step, one.part, one.step, one.part].filter(Boolean));
		assert.equal(wholePage(p.doc), wholePage(once.doc));
		assert.deepEqual(facts(result), facts(one.result));
	}
});

// ---------------------------------------------------------------- what goes wrong

test('a layout that fails while the last sheet is tried never leaves the page half tried: the count is the estimate, the page can be given back, and the next count is the count', () => {
	for (const make of [() => lines(22), SAVED_BY_PICTURE, SAVED_BY_LIST, LIST_THEN_PICTURE, LIST_THEN_SPACES, GIVEN_UP]) {
		const good = make();
		const one = settled(good);
		const end = wholePage(good.doc);
		const stands = make();
		without(stands);
		const first = one.whys.indexOf('last');
		assert.ok(first > 0);
		for (let k = first + 1; k <= one.whys.length; k += 1) {
			const p = make();
			const original = wholePage(p.doc);
			let n = 0;
			const failing = (ctx, how) => {
				n += 1;
				if (n === k) throw new Error('no layout');
				return p.measure(ctx, how);
			};
			const { result, issues } = settled(p, { measure: failing });
			const about = `the ${k}. measure of ${one.whys.length} (${one.whys[k - 1]})`;
			assert.deepEqual(issues.map((issue) => issue.code), ['failed:measure'], about);
			assert.deepEqual([result.exact, result.converged, result.spaces], [false, false, k === one.whys.length ? one.result.spaces : undefined], about);
			assert.ok(result.sheets >= 1, about);
			assert.equal(n, k, 'nothing is measured after it');
			// the page is the one the first settle left; only once its last sheet is saved is it the one that was saved
			assert.equal(wholePage(p.doc), k === one.whys.length ? end : wholePage(stands.doc), about);
			const next = settled(p);
			assert.equal(wholePage(p.doc), end, `${about}: counted again`);
			assert.deepEqual([next.result.sheets, next.result.exact], [one.result.sheets, true], about);
			p.ctx.ledger.restore();
			assert.equal(wholePage(p.doc), original, about);
		}
	}
});

/** Page 1058 of those drawn by lot, whose first settle cannot be made again from its notes; `stands`: whether its numbers stand once that was asked. */
function notMadeAgain(stands) {
	const p = drawnPage(1058);
	let gone = false;
	let n = 0;
	p.ctx.ledger = Object.create(p.ctx.ledger, { redo: { value: () => {
		gone = true;
		return false;
	} } });
	// (from then on the numbers change at every round, or they stand)
	const measure = (ctx, { read } = {}) => p.measure(ctx, { read: read && ((api) => read(gone && !stands ? { ...api, textSheetOf: () => (n += 1) } : api)) });
	return { p, ...settled(p, { measure }) };
}

test('where the first settle cannot be made again after a last sheet tried in vain, and what is settled in its place does not end firm, the holes it leaves are not asked about', () => {
	// (never seen: the notes name nodes that stand. The page is left with two holes, and its last sheet is settled afresh for in vain)
	for (const stands of [true, false]) {
		const { p, step, spaces, whys, result } = notMadeAgain(stands);
		assert.deepEqual([step.why, whys.includes('spaces'), Boolean(spaces), result.holes.left.length, result.converged], ['settled afresh it saves no sheet, and the first settle could not be made again', stands, stands, 2, stands]);
		// (where they are asked about the same happens after them: the page is settled a last time, as it was first)
		if (spaces) assert.deepEqual([spaces.kept, spaces.why, result.spaces], [false, 'the settle that stood could not be made again', undefined]);
		const plain = drawnPage(1058);
		without(plain);
		if (stands) assert.equal(wholePage(p.doc) === wholePage(plain.doc), true, 'the page its steps make');
	}
});

test('and nothing is said of its spaces that they did not do: they stand at their own size', () => {
	const { result, ended } = notMadeAgain(true);
	assert.equal(result.spaces, undefined);
	assert.notEqual(ended && ended.why, 'the spaces have given already');
});

/** A page whose styles cannot be read once its last sheet was looked at: `once`, or from then on. */
function withoutStyles({ once }) {
	const first = settled(SAVED_BY_SPACES()).whys.indexOf('last') + 1;
	const p = SAVED_BY_SPACES();
	const { getComputedStyle } = p.win;
	let n = 0;
	let broken = false;
	p.win.getComputedStyle = (node) => {
		if (broken && node === p.html) {
			broken = !once;
			throw new Error('no styles');
		}
		return getComputedStyle(node);
	};
	const measure = (ctx, how) => {
		const m = p.measure(ctx, how);
		n += 1;
		if (n === first) broken = true;
		return m;
	};
	return { p, measure };
}

test('what throws between two layouts: no exception, the page as it was before the settle, the count an estimate', () => {
	const { p, measure } = withoutStyles({ once: true });
	const original = wholePage(p.doc);
	const { result, issues } = settled(p, { measure });
	assert.deepEqual(issues.map((issue) => [issue.code, issue.data.message]), [['failed:settle', 'no styles']]);
	assert.deepEqual([result.exact, result.converged], [false, false]);
	assert.equal(wholePage(p.doc), original);
	assert.equal(p.ctx.ledger.size, 0);
});

test('(beside the last sheet) a settle never throws, whatever fails in it', () => {
	const { p, measure } = withoutStyles({ once: false });
	assert.doesNotThrow(() => settled(p, { measure }));
});

// ---------------------------------------------------------------- promises the code does not keep: a picture first

/**
 * Pages a picture drawn smaller saves: what they show: [the page, the scale that does it alone, the scale beside tight
 * closing lines], in whole hundredths. In px of 879, loose and tight: `space` 43.67 and 29 over of 400, `over` 91.67 and
 * 77 of 400, `foot` 19.67 and 5 of 560, `alone` 55.67 and 41 of 400.
 */
const PICTURE_PAGES = {
	space: [() => {
		const p = paper();
		p.words(10);
		p.picture(400);
		p.words(8);
		p.words(3);
		p.colophon();
		return p;
	}, 0.89, 0.92],
	over: [() => {
		const p = paper();
		p.words(10);
		p.picture(400);
		p.words(14);
		p.colophon();
		return p;
	}, 0.77, 0.8],
	foot: [() => {
		const p = paper();
		p.words(10);
		p.picture(560, { below: 0 });
		p.words(3);
		p.colophon();
		return p;
	}, 0.96, 0.99],
	alone: [() => {
		const p = paper();
		p.words(6);
		p.picture(400);
		p.words(6);
		p.words(6);
		p.words(3);
		p.colophon();
		return p;
	}, 0.86, 0.89],
};

test('(the four pages below end on a second sheet, and their picture drawn at 0.77 to 0.96 of its size saves it, with nothing else; at 0.8 to 0.99 beside tight closing lines)', () => {
	for (const [name, [make, alone, beside]] of Object.entries(PICTURE_PAGES)) {
		const p = make();
		const picture = p.doc.querySelector('img');
		const { sheets, used } = p.lay();
		assert.ok(sheets === 2 && used[1] <= LAST_FILL * p.H);
		const sheetsAt = (scale) => {
			picture.style.setProperty('height', `${Math.floor(picture.naturalHeight * scale)}px`);
			return p.lay().sheets;
		};
		assert.deepEqual([alone + 0.01, alone].map(sheetsAt), [2, 1], `${name}: ${alone}`);
		p.doc.querySelector('.pe-colophon').setAttribute('data-pe-tight', '');
		assert.deepEqual([beside + 0.01, beside].map(sheetsAt), [2, 1], `${name}: ${beside} beside the closing lines`);
	}
});

const pictureGives = (name) => () => {
	const p = PICTURE_PAGES[name][0]();
	const { result, step } = settled(p);
	assert.equal(result.sheets, 1, JSON.stringify(step));
	assert.equal(step.picture, p.log.el(p.doc.querySelector('img')));
	assert.ok(step.scale >= PICTURE_PAGES[name][2] - 0.02, String(step.scale));
	assert.equal(p.html.style.cssText, '', 'no space of the page changes');
	assert.deepEqual(p.text.children.filter((block) => block.hasAttribute('style')).map((block) => block.getAttribute('style')), [], 'nor any of the sheet');
	assert.deepEqual([result.tightened, isTight(p)], [true, true], 'but the one above the closing lines');
};

test('a picture first: where a paragraph opens the last sheet', pictureGives('space'));

test('a picture first: it gives, the closing lines with it, and nothing else changes', pictureGives('alone'));

test('a picture first: where the last text goes on over the edge', pictureGives('over'));

test('a picture first: where the picture itself ends the sheet', pictureGives('foot'));

/** Three sheets: a picture of 500 px opens the second, a third of the first is empty before it. */
function PICTURE_AFTER_A_HOLE() {
	const p = paper();
	p.words(10);
	p.words(18);
	p.picture(500, { width: 660 });
	p.words(6);
	p.words(6);
	p.words(3);
	p.words(3);
	p.colophon();
	return p;
}

test('(a picture that a hole before it would need at 0.57 of its size is left as it is, and so is the hole)', () => {
	const p = PICTURE_AFTER_A_HOLE();
	const { result } = without(p);
	assert.deepEqual(result.holes.left.map(({ why, need }) => [why, need]), [['too-small', 0.566]]);
	assert.equal(p.sizeOf(p.doc.querySelector('img')).height, 500);
});

test('a picture the last sheet drew smaller is not drawn smaller again for a hole: never under the share a hole may draw it at', () => {
	const p = PICTURE_AFTER_A_HOLE();
	settled(p);
	const share = p.sizeOf(p.doc.querySelector('img')).height / 500;
	assert.ok(share >= 0.6, `${share} of its size`);
});

/** Two sheets: a picture, eight lines each a text of its own, and a section that is on the first of them only because its spaces were squeezed. */
function SQUEEZED_PAGE() {
	const p = paper();
	p.picture(510);
	for (let k = 0; k < 8; k += 1) p.words(1);
	p.heading('A part', 'part');
	p.words(3);
	p.words(3);
	p.colophon();
	return p;
}

/** The share the space under the page's first line of text is drawn at. */
const shareOf = (p) => {
	const block = p.text.children[1];
	return (amount(block.style.getPropertyValue('margin-bottom')) ?? p.token('--pe-gap')) / p.token('--pe-gap');
};

test('(a section that missed the first sheet is brought back by drawing the spaces of that sheet at 0.76, a hundredth above the least there is)', () => {
	const p = SQUEEZED_PAGE();
	const { result } = without(p);
	assert.deepEqual([result.sheets, result.holes.closed.map((hole) => hole.squeeze), Math.round(shareOf(p) * 100) / 100], [2, [0.76], 0.76]);
});

test('a sheet squeezed for a hole is not squeezed again once the picture on it gave: no space is drawn under 0.75 of its size', () => {
	const p = SQUEEZED_PAGE();
	settled(p);
	assert.ok(shareOf(p) >= 0.745, `${shareOf(p)} of their size`);
});

test('the edition\'s own QR code is no picture to draw smaller: its size is the one that still reads from paper', () => {
	const p = paper();
	p.words(10);
	p.words(17);
	// a card (css/print/_paper-forms.scss): a line of text beside its code, 7pt above and below them
	const size = `${CODE_PLACE.least}in`;
	const code = drawElement(p.doc, { matrix: encode('https://site.test/docs/sample#first', 'L'), size, label: 'QR' });
	const own = amount(size);
	const tall = () => amount(code.style.getPropertyValue('height')) ?? own;
	const words = p.make('div', { class: 'pe-online-text' }, 'VIDEO play it at site.test/docs/sample');
	p.block(p.make('figure', { class: 'pe-card', 'data-pe-gen': '' }, p.make('div', { class: 'pe-online' }, words, p.make('div', { class: 'pe-online-qr' }, code))), {
		above: '--pe-gap', below: '--pe-gap',
		rows: () => [{ height: Math.max(43, tall()) + 14 * (4 / 3), node: words.childNodes[0], inside: (row) => [[code, { left: row.left + 560, right: row.left + 560 + tall(), top: row.top + 7 * (4 / 3), bottom: row.top + 7 * (4 / 3) + tall(), width: tall(), height: tall() }]] }],
	});
	// a list of one-line items (2pt apart) runs over to a second sheet
	for (let k = 0; k < 7; k += 1) p.words(1, { below: '--pe-item-gap' });
	p.colophon();
	const { step } = settled(p);
	assert.equal(tall(), own, `${tall()} px: ${JSON.stringify(step)}`);
});

// ---------------------------------------------------------------- promises the code does not keep: the spaces

/** Pages of plain paragraphs, each with the sheets it has, and a factor that saves its last sheet. */
const PLAIN_PAGES = { over: [() => lines(21), 4, 0.985], long: [() => lines(190), 28, 0.985], thin: [() => lines(84), 13, 0.985] };

test('(the three pages below, settled with their spaces at 0.985, have a sheet fewer, and their last sheet holds more than a little)', () => {
	for (const [make, sheets, factor] of Object.values(PLAIN_PAGES)) {
		const before = without(make());
		assert.equal(before.result.sheets, sheets);
		assert.ok(before.laid.used[sheets - 1] <= LAST_FILL * 879);
		const { result, laid } = spacedAt(make, factor);
		assert.equal(result.sheets, sheets - 1);
		assert.ok(laid.used[sheets - 2] > LAST_FILL * 879);
	}
});

test('the largest factor that saves the sheet: where the last text goes on over the edge', () => {
	const { step } = settled(PLAIN_PAGES.over[0]());
	assert.ok(step.saved && step.factor >= 0.9, JSON.stringify(step));
});

test('the largest factor that saves the sheet: on a long page', () => {
	const { step } = settled(PLAIN_PAGES.long[0]());
	assert.ok(step.saved && step.factor >= 0.9, JSON.stringify(step));
});

test('a page whose last sheet was saved does not end on a last sheet that holds little', () => {
	const { step, laid } = settled(PLAIN_PAGES.thin[0]());
	const last = laid.used[laid.sheets - 1] / 879;
	assert.ok(last > LAST_FILL, `${JSON.stringify(step)}: ${last.toFixed(2)} of the last sheet is used`);
});

/** How high a row of a table is drawn: its line in whole px, the space above and below it in half px, a rule of 0.75pt. */
function rowOf(p) {
	const nearest = (px, step) => Math.round(px / step) * step;
	return nearest(0.88 * p.token('--pe-base') * p.token('--pe-table-leading'), 1) + 2 * nearest(p.token('--pe-cell-pad'), 0.5) + 1;
}

/** A text and a table of 27 rows, two of which open a second sheet. */
function TABLE_PAGE() {
	const p = paper();
	p.words(4);
	const rows = Array.from({ length: 27 }, (_, k) => p.make('tr', {}, p.make('td', {}, `Row ${k + 1}`)));
	p.block(p.make('table', {}, p.make('tbody', {}, ...rows)), {
		below: '--pe-table-gap',
		rows: () => rows.map((row, k) => ({ height: rowOf(p), node: row.childNodes[0].childNodes[0], holder: row, keep: k === 1 || k === rows.length - 1 })),
	});
	p.colophon();
	return p;
}

test('(a table\'s rows are drawn in whole px, so they give in steps: 28 px each down to a factor of 0.94, 27 from 0.935, 26 from 0.89; a page of them is saved at 0.935)', () => {
	const rules = readFileSync(new URL('../../../css/print/_tables.scss', import.meta.url), 'utf8');
	for (const rule of ['font-size: 0.88em !important;', 'line-height: round(nearest, calc(var(--pe-table-leading) * 1em), 1px);', 'padding-block: round(nearest, var(--pe-cell-pad), 0.5px) !important;', 'border-bottom: 0.75pt solid var(--pe-hair) !important;']) assert.ok(rules.includes(rule), rule);
	const high = (factor) => rowOf(spacedAt(TABLE_PAGE, factor).p);
	assert.deepEqual([1, 0.94, 0.935, 0.895, 0.89, 0.85].map(high), [28, 28, 27, 27, 26, 26]);
	assert.equal(without(TABLE_PAGE()).result.sheets, 2);
	assert.equal(spacedAt(TABLE_PAGE, 0.935).result.sheets, 1);
});

test('on a page of tables the sheet is saved with a factor milder than the least one, though not with the mildest there is', () => {
	// (the rows give in steps, and the reckoning takes what the least factor gave for a line: 0.92 is reckoned and
	// holds at the first try, where 0.935 would do)
	const { step } = settled(TABLE_PAGE());
	assert.deepEqual([step.saved, step.factor], [true, 0.92], JSON.stringify(step));
});

// ---------------------------------------------------------------- settled afresh all the same

/** A page `count` sheets longer: before `blocks` so many times 22 lines and a picture of 480 px, which has 0.883 of its size on their sheet and is drawn at that: a hole closed, for two measures. */
const behind = (count, ...blocks) => pageOf(...Array.from({ length: count }, () => [['words', 22], ['picture', 480]]).flat(), ...blocks);

/** A page whose text is said to have `elements` elements: what a measure of it is reckoned to cost (lastsheet.js > settleCost). */
function weighing(p, elements) {
	const { querySelectorAll } = p.text;
	p.text.querySelectorAll = (selector) => (selector === '*' ? { length: elements } : querySelectorAll.call(p.text, selector));
	return p;
}

/** The blocks of IN_THE_DARK and of TEN_TEXTS, to stand behind others. */
const DARK_BLOCKS = [['picture', 730], ['picture', 150], ['words', 38]];
const TEN_BLOCKS = Array.from({ length: 10 }, () => ['words', 4]);

test('(a page the least factor saves nothing of as it stands, and that has a sheet fewer once it is settled afresh with such spaces: a picture then fits the foot it had missed, and everything behind it moves up)', () => {
	// lastsheet.js > SETTLED AFRESH ALL THE SAME: "that look knows nothing of what a settle does with smaller spaces: a foot that was short by a block that would not fit is repaired where the block now nearly fits, and
	// everything behind it moves up". 730 px and a picture of 150, which would have to be drawn at 0.9 of its size at least (holes.js > NEAR_FIT_MIN), with 3 px under it: (879 - 730 - 12 - 3) / 150 = 0.893, and with the
	// space at 0.92 (137.96 - 3) / 150 = 0.8997, 0.9 in thousandths. It then ends 730 + 11.04 + 135 = 876.04 px down, and the 38 lines behind it, 735.87 px, stand on the second sheet with the 66.67 of the closing lines.
	// As the page stands the lines go on behind that picture on the second sheet, and at 0.85 the last two are over its edge still, with the closing lines: 37.64 + 12 + 40 = 89.6 px.
	const before = without(IN_THE_DARK());
	assert.deepEqual([before.result.sheets, filled(before.laid)], [3, [730, 862, 126.67]]);
	assert.deepEqual([0.95, 0.92, 0.85].map((factor) => spacedAt(IN_THE_DARK, factor).result.sheets), [3, 2, 2]);
	assert.deepEqual(filled(spacedAt(IN_THE_DARK, 0.92).laid), [876.04, 802.54]);
	assert.deepEqual([1, 0.92, 0.85].map((factor) => spacedAt(TEN_TEXTS, factor).result.sheets), [2, 2, 2], 'ten texts have as many sheets then');
	assert.equal(without(TEN_TEXTS(), { standing: undefined }).result.sheets, 2);
});

test('where the least factor saves no sheet as the page stands it is settled afresh all the same, at 0.92 and then at 0.85, at the least factor alone, or not at all: as far as the time buys such settles', () => {
	// "with LAST_TIME at what a settle of the page is reckoned to cost (afreshFor: both factors, the least one alone, or none on a page too heavy)". 800 ms; a measure is reckoned at 3 ms, 0.1 for each sheet and 1 for each
	// 1500 elements. The page's steps take 5 measures and two for each picture before it that is drawn smaller: 21 behind 8 of them, on 11 sheets, 29 behind 12, on 15.
	const step = { held: 127, room: 17 };
	const tokens = SPACES.length + TYPE.length + LEADING.length;
	const [saved, vain] = [{ saved: true, afresh: true }, { saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 90 }];
	const cases = [
		// [pictures before it, elements, what a settle costs, what the step says besides, how small the spaces are]
		[8, 1500, 107.1, { ...saved, factor: 0.92, type: 0.984, to: 10, tokens }, 0.92], // 21 * (3 + 1.1 + 1)
		[8, 40000, 646.1, { ...saved, factor: 0.85, type: 0.97, to: 10, tokens }, 0.85], // 21 * (3 + 1.1 + 26.667): one settle, the least factor
		[12, 40000, 903.8, { ...vain, untried: [0.92, 0.85], cost: 904 }, undefined], // 29 * (3 + 1.5 + 26.667)
	];
	for (const [count, elements, cost, said, factor] of cases) {
		const make = () => weighing(behind(count, ...DARK_BLOCKS), elements);
		const [p, plain] = [make(), make()];
		const now = settled(p, { standing: p.standing, measure: undefined });
		const old = without(plain, { standing: plain.standing, measure: undefined });
		const about = `behind ${count} pictures, ${elements} elements`;
		assert.equal(Math.round(settleCost(now.whys.indexOf('last'), elements, count + 3) * 10) / 10, cost, about);
		assert.deepEqual(now.step, { sheets: count + 3, ...step, ...said }, about);
		assert.deepEqual([old.result.sheets, now.result.spaces, old.result.layouts], [count + 3, factor, count + 1], about);
		// (the try at the least factor; then a settle, of as many layouts as the first one took, for each that was bought; or the page laid out again as it was)
		assert.equal(now.result.layouts, old.result.layouts + 1 + (factor ? old.result.layouts + 1 : 1), about);
		// the page is to the letter the one those spaces give from the start, or the page as it was
		assert.equal(wholePage(p.doc) === wholePage((factor ? spacedAt(make, factor).p : plain).doc), true, about);
		if (!factor) assert.deepEqual([facts(now.result), p.ctx.ledger.size], [facts(old.result), plain.ctx.ledger.size], about);
	}
});

test('no sheet fewer at the least factor costs two layouts where the time buys no settle afresh: the try, and the page laid out again as it was for the measure that describes it; and one settle more for each that is made in vain, at 0.92 and 0.85, or at 0.85 alone', () => {
	// "where it buys none the page is put back, at the cost of two layouts (the try, and the page laid out again as it was for the measure that describes it)"
	const look = { sheets: 2, held: 107, room: 11, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 90 };
	const why = 'settled afresh it saves no sheet';
	// [pictures before it, elements, what the step says besides, the settles that are made afresh]
	for (const [count, elements, said, settles] of [[0, 1500, { afresh: { at: [0.92, 0.85], why } }, 2], [8, 40000, { afresh: { at: [0.85], why } }, 1], [12, 40000, { untried: [0.92, 0.85], cost: 901 }, 0]]) {
		const make = () => weighing(behind(count, ...TEN_BLOCKS), elements);
		const [p, plain] = [make(), make()];
		const now = settled(p, { standing: p.standing, measure: undefined });
		const old = without(plain, { standing: plain.standing, measure: undefined });
		const about = `behind ${count} pictures, ${elements} elements`;
		assert.deepEqual(now.step, { ...look, sheets: count + 2, ...said }, about);
		assert.deepEqual([old.result.layouts, now.result.layouts], [count + 1, (count + 1) * (1 + settles) + 2], about);
		// whatever was tried, nothing of it is left: the page, what the result says of it, and the changes that are to be taken back when the print is over
		assert.equal(wholePage(p.doc) === wholePage(plain.doc), true, about);
		assert.deepEqual([facts(now.result), p.ctx.ledger.size], [facts(old.result), plain.ctx.ledger.size], about);
		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc) === wholePage(make().doc), true, `${about}: given back`);
	}
});

// ---------------------------------------------------------------- which page is better

/** `count` texts of two lines, a part of `blocks` behind a break the page asks for, and what an asking tried on the way to its answer. */
const two = (count) => Array.from({ length: count }, () => ['words', 2]);
const part = (...blocks) => [NEXT_PART, ...blocks];

/**
 * What the askings about a page's last sheet tried, in order, up to the tries against its holes: 0.85 for a look at the page as it stands, its spaces that small, 'settled 0.85' for a page settled afresh from them, and '0.85, columns' and
 * 'settled 0.85, columns' where its list of addresses stood in columns. (A look follows another look; the one after a settle's steps ends that settle.) `after`: the same of the askings after those tries, the page they
 * are about ('settled 1') first.
 */
function triedOn(p) {
	const seen = [];
	const list = p.doc.querySelector('.pe-end ol');
	const measure = (ctx, how) => {
		const written = /\* ([\d.]+)\)$/.exec(p.html.style.getPropertyValue('--pe-gap'));
		seen.push([written ? Number(written[1]) : 1, Boolean(list && list.hasAttribute('data-pe-end-cols'))]);
		return p.measure(ctx, how);
	};
	const one = settled(p, { measure });
	const between = (from, until) => one.whys.flatMap((why, i) => {
		if (why !== 'last' || i < from || i >= until) return [];
		const [factor, columns] = seen[i];
		const looked = one.whys[i - 1] === 'last';
		return [looked && !columns ? factor : `${looked ? '' : 'settled '}${factor}${columns ? ', columns' : ''}`];
	});
	const tried = between(0, one.whys.includes('spaces') ? one.whys.indexOf('spaces') : one.whys.length);
	assert.equal(tried.shift(), 'settled 1', 'the page as its steps left it');
	return { p, ...one, tried, after: between(one.whys.lastIndexOf('spaces') + 1, one.whys.length) };
}

/** A page of two parts of which the first ends 40 px down its second sheet, which the spaces from 0.905 on bring back, and the last 146.67 px down its own, which nothing does. */
const TWO_ENDS = () => pageOf(...two(18), ...part(['words', 45]));

/** 89 texts of a line, 27 a sheet, of which eight stand on a fourth: 244 px, 0.28 of it and no end that holds little. At 0.88 thirty go on a sheet, and the fourth goes. */
const NOT_LITTLE = Array.from({ length: 89 }, () => ['words', 1]);

test('a page settled afresh that has a sheet fewer stands also where the sheet that was asked about did not come back: another that held little went, or none of those did, and the step says which', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "a page to keep is one on which that sheet still holds little. The asking goes on ..., and where nothing brings that sheet back the page that was kept is made again from its notes and stands (`gone` in
	// its step: 'another' end that held little is back, or 'none')". 17 texts of two lines and their 16 spaces are 872 px, and the next 40; a heading
	// (28.8), 10.67 and 41 lines are 859.47, and four lines (80), 26.67 and the closing lines (40) are left. At 0.88 a line is 20 * 0.976 * 0.976 = 19.05 px and a space 10.56: 18 texts are 685.85 + 179.52, 865.37, and
	// 28.2 + 9.39 + 43 lines are 856.81, two and the closing lines 104.77 on. (The least factor leaves 104.3 there: nothing brings that back.)
	//   What the pages are held to cost. An end of 40 px (0.046 of a sheet) counts in full, one of 146.67 (0.167) 0.284, of 104.77 (0.119) 0.523, of 244 (0.278) 0.008, of 80 (0.091) 0.699. So TWO_ENDS costs 4 + 2 * 1.284 = 6.57 and at 0.88
	// 3 + 2 * 0.523 = 4.05. The second 6 + 2 * 0.292 = 6.58 and 5 + 1.05 = 6.05: the last sheet holds less than it did, and that costs 0.48 of the sheet that went. The third 8 + 2 * 0.991 = 9.98 and 7 + 2 * 1.222 = 9.44
	const cases = [
		// [the page, how far down its sheets are filled, the ends that hold little by the sheet each stands on; and the same of the page that stands, what went and at which factor]
		[TWO_ENDS, [872, 40, 859.47, 146.67], [2, 4], [865.37, 856.81, 104.77], [3], { gone: 'another', factor: 0.88 }],
		// (a sheet went that held 0.28 of its height, which is no end that holds little)
		[() => pageOf(...NOT_LITTLE, ...part(['words', 45])), [852, 852, 852, 244, 859.47, 146.67], [6], [877.79, 877.79, 848.17, 856.81, 104.77], [5], { gone: 'none', factor: 0.88 }],
		// (told apart by the block that ends each and not by the sheet it stands on: a piece of 80 px, for which a part of 16 texts has no room at 0.88 either, 805.64 + 10.56 + 80, ends the sixth sheet and then the fifth. It is the same end, a sheet up)
		[() => pageOf(...NOT_LITTLE, ...part(...two(16), ['piece', 80]), ...part(['words', 45])), [852, 852, 852, 244, 859.47, 80, 859.47, 146.67], [6, 8], [877.79, 877.79, 848.17, 805.64, 80, 856.81, 104.77], [5, 7], { gone: 'none', factor: 0.88 }],
	];
	for (const [make, was, ends, now, left, { gone, factor }] of cases) {
		const plain = make();
		const old = without(plain);
		assert.deepEqual([filled(old.laid), [...littleOf(plain).values()]], [was, ends]);
		const { p, step, result, laid, tried, issues } = triedOn(make());
		assert.deepEqual(step, { sheets: was.length, held: 147, room: 20, saved: true, gone, factor, type: 0.976, to: now.length, tokens: 38 });
		assert.ok(isCheaper(costOf(p), costOf(plain)), 'held to cost less by a quarter of a sheet or more');
		assert.deepEqual([filled(laid), [...littleOf(p).values()], result.sheets, result.spaces, issues], [now, left, now.length, factor, []]);
		// "A page that is kept does not end the asking: it goes on as if nothing had been saved": the least factor is no better, and the page is the one that its own factor makes from the start
		assert.deepEqual(tried.slice(-2), [`settled ${factor}`, 'settled 0.85']);
		const small = spacedAt(make, factor);
		assert.equal(wholePage(p.doc) === wholePage(small.p.doc), true);
		assert.deepEqual(facts(result), { ...facts(small.result), spaces: factor });
		// and it is made so again in the next stay, from its notes, and given back to the letter
		const once = wholePage(p.doc);
		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc) === wholePage(make().doc), true);
		p.ctx = p.view.contextFor({ paper: 'letter' });
		const next = settled(p);
		assert.deepEqual([next.result.again, next.step, next.result.spaces, wholePage(p.doc) === once], [true, null, factor, true]);
	}
});

/** 19 texts of two lines, of which 17 stand on a sheet: 92 px on a second, two of them; from 0.92 down a sheet has 18, and one is left. */
const ONE_LEFT = two(19);
/** A part of 35 such texts under a heading, 92 px of them on a third sheet, which 0.9 has back; and one of 15 with a piece of 150 px that has no room under them down to 0.88. */
const TEXTS_BACK = part(...two(35));
const PIECE_BACK = part(...two(15), ['piece', 150]);

test('a part that comes to end on a text alone is no better page, but it is taken where two others no longer end on little, which a look may have shown or a settle in the dark: with one other the page stays as it is', () => {
	// lastsheet.js, IN RESERVE: "a page that is refused for its new bare end ALONE, that would else be the better one by the price, and that has at least RESERVE_ENDS ends fewer that hold LAST_FILL or less than the page that stands, is kept in reserve ... and it is the answer where nothing else is better. The looks say
	// which factors could give such a page, and where no look keeps a page those factors are settled at."
	// (92 px are 0.105 of a sheet and not as good as bare, 0.611; the text that is left is 0.043 of it and counts in full; the page's own end, 45 lines of which seven go over with the closing lines, 0.284 and then 0.523)
	//   Ten sheets, and three such parts: 10 + 2 * (3 * 0.611 + 0.284) = 14.23. At 0.88 8 + 2 * (1 + 0.523) = 11.05, and one of the two sheets more: 12.05. Eight sheets with the pieces: 8 + 2 * (0.611 + 2 * 0.268 + 0.284) = 10.86, and at 0.85 6 + 2 * (1 + 0.526) = 9.05 and one: 10.05
	const own = part(['words', 45]);
	const cases = [
		// [the page, how far down its sheets are filled, the ends that hold little by their sheets; the same of the page that stands; what the step says; what was tried]
		[() => pageOf(...ONE_LEFT, ...TEXTS_BACK, ...TEXTS_BACK, ...own), [872, 92, 859.47, 872, 92, 859.47, 872, 92, 859.47, 146.67], [2, 5, 8, 10], [865.37, 38.1, 854.3, 865.37, 854.3, 865.37, 856.81, 104.77], [2, 8], { factor: 0.88, type: 0.976 }, 0.88],
		// (the page as it stands, laid out from smaller spaces, breaks where it broke: no look has a piece back, the settle at 0.85 has both)
		[() => pageOf(...ONE_LEFT, ...PIECE_BACK, ...PIECE_BACK, ...own), [872, 92, 807.47, 150, 807.47, 150, 859.47, 146.67], [2, 4, 6, 8], [850.85, 37.64, 872.25, 872.25, 846.3, 104.3], [2, 6], { afresh: true, factor: 0.85, type: 0.97 }, null],
	];
	for (const [make, was, ends, now, left, says, vouched] of cases) {
		const plain = make();
		const old = without(plain);
		assert.deepEqual([filled(old.laid), [...littleOf(plain).values()]], [was, ends]);
		const { p, step, result, laid, tried, issues } = triedOn(make());
		assert.deepEqual(step, { sheets: was.length, held: 147, room: 20, saved: true, gone: 'another', ...says, to: now.length, tokens: 38 });
		assert.deepEqual([filled(laid), [...littleOf(p).values()], result.sheets, result.spaces, issues], [now, left, now.length, says.factor, []]);
		assert.deepEqual([endsBy(plain).near, endsBy(p).bare, isCheaper(costOf(p), costOf(plain))], [0, 1, true], 'its new bare end alone is against it');
		// (all is asked all the same: the factors in the dark and those that a look named, the mildest first)
		assert.deepEqual(tried.filter((one) => typeof one === 'string'), ['settled 0.92', ...(vouched ? [`settled ${vouched}`] : []), 'settled 0.85']);
		const small = spacedAt(make, says.factor);
		assert.equal(wholePage(p.doc) === wholePage(small.p.doc), true);
		assert.deepEqual(facts(result), { ...facts(small.result), spaces: says.factor });
		// and it is made so again in the next stay, from its notes, and given back to the letter
		const once = wholePage(p.doc);
		p.ctx.ledger.restore();
		assert.equal(wholePage(p.doc) === wholePage(make().doc), true);
		p.ctx = p.view.contextFor({ paper: 'letter' });
		const next = settled(p);
		assert.deepEqual([next.result.again, next.step, next.result.spaces, wholePage(p.doc) === once], [true, null, says.factor, true]);
	}
	// "One short end fewer is no reason: the line alone is the worse end of the two." 7 + 2 * (2 * 0.611 + 0.284) = 10.01 and 6 + 2 * 1.523 = 9.05; with a piece 8.32 and 8.05, 0.27 less. And either is the page as it stood, to the letter
	for (const [back, sheets, look] of [[TEXTS_BACK, 7, { why: 'the least factor leaves no better page' }], [PIECE_BACK, 6, { why: 'the least factor saves no sheet', still: 90 }]]) {
		const make = () => pageOf(...ONE_LEFT, ...back, ...own);
		const plain = make();
		without(plain);
		const small = spacedAt(make, 0.85);
		assert.deepEqual([endsBy(plain).few, endsBy(small.p).few, small.result.sheets, isCheaper(costOf(small.p), costOf(plain))], [3, 2, sheets - 1, true]);
		const { p, step } = triedOn(make());
		assert.deepEqual(step, { sheets, held: 147, room: 20, saved: false, ...look, factor: 0.85, afresh: { at: [0.92, 0.85], why: 'it saves a sheet and leaves another that holds little' } });
		assert.equal(wholePage(p.doc) === wholePage(plain.doc), true);
	}
});

test('a page that has a sheet fewer and is not held to cost less by a quarter of a sheet is no page at all, whether or not the sheet that was asked about is back on it; and one that is, with that sheet back, is the answer whatever holds little on it then', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "A page with a sheet fewer that is not better is no page at all: 'it saves a sheet and leaves another that holds little'"; and WHAT A LOOK VOUCHES FOR: "Where no look leaves a better page (the least
	// factor saves no sheet, or saves one and leaves ends that hold less), nothing vouches for a settle, and what is settled all the same is settled in the dark". Between the two parts of the page above a text of 52 lines,
	// of which 41 stand under its heading and 11 on a sheet of their own: 220 px, a quarter of a sheet and 0.25 more. At 0.88 it is 44 and 8: 152.41 px, and the fourth sheet is gone, at 0.85 as well (45 and 8, 150.54)
	//   8 sheets, and 0.008 for the 244 px, 0.040 for the 220 and 0.284 for the last: 8.66. At 0.88 7 and 0.256 and 0.523: 8.56, a tenth of a sheet less; at 0.85 8.58
	const make = () => pageOf(...NOT_LITTLE, ...part(['words', 52]), ...part(['words', 45]));
	const plain = make();
	const old = without(plain);
	assert.deepEqual([filled(old.laid).slice(4), [...littleOf(plain).values()]], [[859.47, 220, 859.47, 146.67], [8]]);
	const vain = { saved: false, why: 'the least factor leaves no better page', factor: 0.85, afresh: { at: [0.92, 0.85], why: 'it saves a sheet and leaves another that holds little' } };
	const smaller = spacedAt(make, 0.88);
	assert.deepEqual([filled(smaller.laid).slice(3), [...littleOf(smaller.p).values()], isCheaper(costOf(smaller.p), costOf(plain))], [[875.86, 152.41, 856.81, 104.77], [5, 7], false]);
	const { p, step, result, tried } = triedOn(make());
	assert.deepEqual(step, { sheets: 8, held: 147, room: 20, ...vain });
	// (three looks at milder factors, none of a better page: the settles are those in the dark)
	assert.deepEqual([tried[0], tried.slice(1, 4).every((factor) => factor > 0.85), tried.slice(4)], [0.85, true, ['settled 0.92', 'settled 0.85']]);
	assert.equal(wholePage(p.doc) === wholePage(plain.doc), true);
	assert.deepEqual([facts(result), p.ctx.ledger.size], [facts(old.result), plain.ctx.ledger.size]);
	// With the end between them 92 px down its sheet, 18 texts of two lines (0.610), and then 38.1 or 37.64, one of them, which counts in full: 8 + 2 * 0.902 = 9.80 and 7 + 2 * 1.523 = 10.05, a sheet fewer and dearer
	const dearer = () => pageOf(...NOT_LITTLE, ...part(...two(18)), ...part(['words', 45]));
	const fewer = spacedAt(dearer, 0.85);
	assert.deepEqual([filled(without(dearer()).laid).slice(3), filled(fewer.laid).slice(3), fewer.result.sheets], [[244, 859.47, 92, 859.47, 146.67], [840.13, 37.64, 846.3, 104.3], 7]);
	assert.deepEqual(triedOn(dearer()).step, { sheets: 8, held: 147, room: 20, ...vain });
	// And with the sheet that was asked about back: 34 lines, pieces of 200 and 40 px, and 16 texts under a heading. The two pieces are 252 px on a sheet of their own (0.003), the last one with the closing lines 106.67 (0.511): 4 + 2 * 0.514 =
	// 5.03. At 0.92 the larger piece stands under the lines, 658.41 + 11.04 + 200, the smaller one is alone on the second sheet, which counts in full, and the last sheet is back: 3 + 2, a fortieth of a sheet less
	const moved = () => pageOf(['words', 34], ['piece', 200], ['piece', 40], ...part(...two(16)));
	const stood = moved();
	assert.deepEqual([filled(without(stood).laid), [...littleOf(stood).values()]], [[680, 252, 807.47, 106.67], [4]]);
	for (const [factor, down] of [[0.92, [869.45, 40, 875.5]], [0.85, [850.01, 40, 858.97]]]) {
		const small = spacedAt(moved, factor);
		assert.deepEqual([filled(small.laid), [...littleOf(small.p).values()], isCheaper(costOf(small.p), costOf(stood))], [down, [2], false], `at ${factor}`);
	}
	const kept = triedOn(moved());
	assert.deepEqual(kept.step, { sheets: 4, held: 107, room: 72, above: 12, ...vain });
	assert.equal(wholePage(kept.p.doc) === wholePage(stood.doc), true);
	// "the answer is one on which the sheet that was asked about is back: it ends the asking" (an end that stood just over a quarter of its sheet and stands just under it now is a new one by the number alone, and costs little more): 54 lines,
	// 43 and 11, and then 45 and 9 (173.22 px); and 16 texts of two lines under a heading, 807.47 px and one of them with the closing lines on: 106.67. 4 + 2 * (0.040 + 0.511) = 5.10, and 3 + 2 * 0.170 = 3.34
	const back = () => pageOf(['words', 54], ...part(...two(16)));
	const first = back();
	assert.deepEqual([filled(without(first).laid), [...littleOf(first).values()]], [[860, 220, 807.47, 106.67], [4]]);
	const one = triedOn(back());
	assert.deepEqual(one.step, { sheets: 4, held: 107, room: 72, above: 12, saved: true, factor: 0.905, type: 0.981, to: 3, tokens: 38 });
	assert.deepEqual([filled(one.laid), [...littleOf(one.p).values()], one.tried], [[866.12, 173.22, 868.79], [2], [0.85, 0.905, 'settled 0.905']], 'at once');
});

test('of the pages that are kept while the asking goes on the one with the fewest sheets stands, and it is made again from its own notes: what the options step is told of wide pieces is that page\'s too', () => {
	// "Of two such pages the first stays, which is the milder, unless the later one is held to cost less by WORTH or more". The first part ends 60 px over (17 texts of two lines
	// and one of three), which 0.85 brings back, the second 40, which 0.915 does (17 under a heading: 911.47 px, 879.39 then, less the space that opens nothing), and the last stays. Held to cost 5 + 2 * (the first end, 57.7 px, 0.88, and the
	// last, 105.3, 0.52), 7.8, at 0.915, and 4 + 2 * 0.525, 5.05, at 0.85
	const make = () => pageOf(...two(17), ['words', 3], ...part(...two(17)), ...part(['words', 45]));
	const { p, step, tried, laid } = triedOn(make());
	assert.deepEqual([filled(spacedAt(make, 0.915).laid).length, filled(laid)], [5, [869.67, 840.13, 846.3, 104.3]]);
	assert.deepEqual([tried.slice(-2), step], [['settled 0.915', 'settled 0.85'], { sheets: 6, held: 147, room: 20, saved: true, gone: 'another', factor: 0.85, type: 0.97, to: 4, tokens: 38 }]);
	assert.equal(wholePage(p.doc) === wholePage(spacedAt(make, 0.85).p.doc), true);
	// TWO_ENDS with a wide table in its second part, which is drawn at 0.875 of its size with the type of 0.88 and at 0.881 with that of 0.85, which is tried after it and is no better
	const withOne = () => pageOf(...two(18), ...part(['table', 66], ['words', 41]));
	const scaleOf = (page) => piecesOf(page.ctx)[0].scale.portrait;
	const q = triedOn(withOne());
	const [stands, later] = [0.88, 0.85].map((factor) => spacedAt(withOne, factor).p);
	assert.deepEqual([q.step.gone, q.step.factor, q.tried.slice(-2)], ['another', 0.88, ['settled 0.88', 'settled 0.85']]);
	assert.deepEqual([scaleOf(q.p), scaleOf(stands), scaleOf(later)], [0.875, 0.875, 0.881]);
	assert.deepEqual(toldOfPieces(q.p), toldOfPieces(stands));
	assert.ok(piecesOf(q.p.ctx).every((piece) => q.p.doc.querySelectorAll('table, img').includes(piece.el)), 'and they are the page\'s own');
});

test('and so it is whichever asking kept the page: the second one, the one after the tries against holes, and the one of a page that had to be settled once more as it was first', () => {
	// settle.js: "what a settle leaves beside the page, taken and put back with a page that an asking keeps and makes again". Each of these pages keeps one that is a sheet shorter without the sheet that is asked about, and is then settled at 0.85 as
	// well, in vain; a table of 66 em, in the last part or the one before, is drawn at a share of its size that tells the two settles apart.
	// (No end that stays may have as little left as a line where it had more, NO NEW BARE END: a piece keeps its height, where two texts of 92 px would leave one of 38)
	const columns = (make) => () => {
		const p = make();
		p.doc.querySelector('.pe-end ol').setAttribute('data-pe-end-cols', '2');
		return p;
	};
	const cases = [
		// The list saves the page's own last sheet. A piece of 80 px stands alone on the second sheet and stays (17 texts of two lines before it, 872 px, 819 at 0.885 and 803 at 0.85, and 10.6 or 10.2 between), and 50 texts behind the table end
		// 92 px down the sixth: that one 0.885 brings back
		['part', () => pageOf(...two(17), ['piece', 80], ...part(['table', 66], ...two(50)), ...LIST_PART), columns, 0.885, 0.875],
		// A picture of 150 px stands under one of 730 at 0.92 (as in IN_THE_DARK, above), and the five of 40 lines that were on a third sheet are back; the last sheet stays. The spaces with the list in columns had waited for the tries against the
		// hole under the 18 lines (0.55 of a sheet), and those keep nothing: from 0.92 on the piece of 478 px stands under the lines, the four behind it stand otherwise, and there are two holes for one. They leave 0.28 and 0.29 empty, 0.02 more
		// together, which is no price in holes for a page settled for its last sheet (HOLES_SLACK)
		['late', () => pageOf(['picture', 730], ['picture', 150], ['words', 40], ...part(['words', 18], ['piece', 478], ['piece', 380], ['piece', 245], ['piece', 620], ['piece', 300], ['piece', 500]), ...part(['table', 66], ['words', 38], ['addresses', 5])), columns, 0.92, 0.868],
		// 17 texts under a heading end 40 px down the second sheet, which 0.915 brings back; the last sheet stays. With a hole left nothing is settled past that page, so it is the answer as it stands. It is not made again after the tries against
		// its hole (never seen), and is asked about once more as it was first
		['ended', () => pageOf(...part(...two(17)), ...part(['words', 27], ['picture', 830]), ...part(['table', 66], ['words', 41])), null, 0.915, 0.869, (p) => notTheTime(p, 1)],
	];
	const scaleOf = (page) => piecesOf(page.ctx).at(-1).scale.portrait;
	for (const [asking, make, as, factor, scale, never = (p) => p] of cases) {
		const one = triedOn(never(make()));
		assert.deepEqual([one[asking].gone, one[asking].factor], ['another', factor], asking);
		if (asking === 'late') assert.deepEqual([one.step.waits, one.spaces.tried, one.late.list, one.late.afresh], [true, [0.92, 0.85].map((by) => ({ factor: by, sheets: 8, holes: 2 })), 2, true], 'what had waited, once the tries kept nothing');
		const settles = (asking === 'part' ? one.tried : one.after).filter((what) => /^settled 0/.test(what)).map((what) => Number.parseFloat(what.slice(8)));
		assert.deepEqual(settles.slice(0, 2), [factor, 0.85], `${asking}: and the least factor after it`);
		const [stands, least] = [factor, 0.85].map((by) => spacedAt(as ? as(make) : make, by).p);
		assert.equal(wholePage(one.p.doc) === wholePage(stands.doc), true, asking);
		assert.deepEqual([scaleOf(one.p), scaleOf(stands), scaleOf(least)], [scale, scale, 0.881], asking);
		assert.deepEqual(toldOfPieces(one.p), toldOfPieces(stands), asking);
	}
});

test('past a page that is kept the settles that the look has the sheet asked about back with are made as ever, whatever the time buys and whether or not the page waits; every other is bought, and with nothing left to buy one the asking ends', () => {
	// lastsheet.js, WHICH PAGE IS BETTER: "Past a page that a settle gave which a look had vouched for (`would`), what is tried is a try in the dark and is bought as those are (LAST_TIME). But for what a look vouches for of the very sheet that
	// was asked about: where the page as it stands, laid out at the least factor, is a better page with that sheet back (`back`), the way's settles are made whatever is kept and whatever waits".
	//   The first part ends 40 px over, which 0.92 brings back; the page's own end is 41 lines under a heading and the closing lines (106.67 px
	// over), which 0.905 does, 45 lines, which nothing does, or 41 and a list of four addresses (184.46), which neither the spaces nor the list bring back
	const ends = { back: [['words', 41]], stays: [['words', 45]], list: [['words', 41], ['addresses', 4]] };
	const about = (count, end, elements) => () => weighing(behind(count, ...part(...two(17)), ...part(...ends[end])), elements);
	const least = 'settled 0.85';
	const alone = '0.85, columns'; // of the page with the list: the look at the least factor with the columns
	// A settle is 11 measures of a page of 4 sheets, 29 behind 8 pictures on 12 sheets, 35 behind 12 on 16: at 30 ms each and more, for 40 000 elements, 679 and 938 ms (lastsheet.js > settleCost): one settle, and none
	// And a measure, which a look is, at 3 + 0.4 + 1 = 4.4 ms, 3 + 1.2 + 26.67 = 30.87 and 31.27: three looks at milder factors, and two (looksFor)
	const costs = [[0, 1500, 2, 3], [8, 40000, 1, 2], [12, 40000, 0, 2]];
	for (const [count, elements, buys, looks] of costs) {
		const what = `behind ${count} pictures, ${buys} settles bought, ${looks} looks`;
		const looked = (...factors) => [0.85, ...factors.slice(0, looks)];
		// (its last sheet is back at the least factor, so that is settled with all the same)
		const back = triedOn(about(count, 'back', elements)());
		assert.deepEqual([back.tried, back.step.gone, back.step.factor, back.step.to], [[...looked(0.99, 0.92, 0.955), 'settled 0.92', least], undefined, 0.85, count + 2], what);
		const stays = triedOn(about(count, 'stays', elements)());
		assert.deepEqual([stays.tried, stays.step.gone, stays.step.factor, stays.step.to], [[...looked(0.975, 0.91, 0.94), 'settled 0.91', ...(buys ? [least] : [])], 'another', 0.91, count + 3], what);
		// ("told only where that page could not be made again": a way that is not settled past such a page costs its one look, and nothing is said of it)
		const list = triedOn(about(count, 'list', elements)());
		const then = { 2: [least, alone, '0.975, columns', '0.91, columns', '0.94, columns', 'settled 0.91, columns'], 1: [least, alone], 0: [alone] }[buys];
		assert.deepEqual([list.tried, list.step], [[...looked(0.965, 0.905, 0.935), 'settled 0.905', ...then], { sheets: count + 4, held: 184, room: 20, above: 27, saved: true, gone: 'another', factor: 0.905, type: 0.981, to: count + 3, tokens: 38 }], what);
		assert.equal(columnsOf(list.p), null, what);
		assert.equal(wholePage(list.p.doc) === wholePage(spacedAt(about(count, 'list', elements), 0.905).p.doc), true, what);
	}
	// The same with a hole that nothing closes, under 27 lines before a picture of 830 px in a part between the two: "no settle is made in the dark while a hole is left", and none is made past the page that is kept
	const holed = (end) => () => pageOf(...part(...two(17)), ...part(['words', 27], ['picture', 830]), ...part(...ends[end]));
	const [back, stays] = ['back', 'stays'].map((end) => triedOn(holed(end)()));
	assert.deepEqual([back.tried, back.step.gone, back.step.factor, back.step.to, back.result.holes.left.length], [[0.85, 0.99, 0.92, 0.955, 'settled 0.92', least], undefined, 0.85, 4, 1]);
	assert.deepEqual([stays.tried, stays.step.gone, stays.step.factor, stays.step.to, stays.result.holes.left.length], [[0.85, 0.975, 0.91, 0.94, 'settled 0.91'], 'another', 0.91, 5, 1]);
	assert.deepEqual([stays.step.waits, stays.late, stays.spaces.tried.map(({ factor }) => factor)], [undefined, null, [0.85]], 'nothing had waited: the page is saved');
});

test('every asking of a settle reckons what it may settle in the dark from what the first settle took: the second one, the one after the tries against holes, and the one of a page that was settled once more as it was first', () => {
	// "so they are bought as the tries against holes are: with LAST_TIME at what a settle of the page is reckoned to cost (afreshFor: both factors, the least one alone, or none on a page too heavy)"; and settle.js: "what the steps took: a settle
	// afresh from other spaces is reckoned to take as many". The steps take 6 measures of each of these pages, 22 behind 8 pictures and 30 behind 12: for 40 000 elements 677 to 684 ms, and 935 to 944 (3 ms a measure, a tenth for each sheet and 26.67)
	for (const [count, elements, buys] of [[0, 1500, 2], [8, 40000, 1], [12, 40000, 0]]) {
		const make = (...blocks) => weighing(behind(count, ...blocks), elements);
		const what = `behind ${count} pictures, ${buys} settles bought`;
		const at = [0.92, 0.85].slice(2 - buys);
		const vain = 'settled afresh it saves no sheet';
		// The list saves the last sheet, and the first part of 19 texts is asked about, which nothing brings back
		const second = triedOn(make(...two(19), ...LIST_PART));
		const about = { sheets: count + 3, part: count + 2, held: 92, room: 7, above: 12, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 38 };
		assert.deepEqual(second.part, { ...about, ...(buys ? { afresh: { at, why: vain } } : { untried: [0.92, 0.85], cost: 935 }) }, what);
		// A piece of 360 px and one of 870, whose hole nothing closes, 14 lines, a picture of 470, 3 lines and five addresses, which nothing saves. No settle is made in the dark while a hole is left; the spaces with the list in columns wait for
		// the tries against it, whatever the time buys, and are settled in the dark after them as often as it does. (A settle of 5, 21 and 29 measures: 907 ms behind 12 pictures)
		const late = triedOn(make(['piece', 360], ['piece', 870], ['words', 14], ['picture', 470], ['words', 3], ['addresses', 5]));
		const alone = { sheets: count + 4, held: 205, room: 45, above: 27, saved: false, why: 'the least factor saves no sheet', factor: 0.85, still: 186, ...(buys ? {} : { untried: [0.92, 0.85], cost: 907 }), waits: true };
		assert.deepEqual([late.step, late.tried], [alone, [0.85]], what);
		const both = { why: 'the least factor saves no sheet', factor: 0.85, still: 141, ...(buys ? { afresh: { at, why: vain } } : { untried: [0.92, 0.85], cost: 907 }) };
		assert.deepEqual([late.late.both, late.after], [both, ['settled 1', '0.85, columns', ...at.map((factor) => `settled ${factor}, columns`)]], what);
		// And the page of the test above that is kept at 0.91 with a hole left. After the tries against that it cannot be made again, which is the first time it is asked for (never seen): it is settled as it was first and asked about once more,
		// and nothing waits now. The least factor is settled with past the page that is kept where the time buys it
		const again = triedOn(notTheTime(make(...part(...two(17)), ...part(['words', 27], ['picture', 830]), ...part(['words', 45])), 1));
		assert.deepEqual([again.spaces.why, again.ended.gone, again.ended.factor], ['the settle that stood could not be made again', 'another', 0.91], what);
		assert.deepEqual(again.after, ['settled 1', ...again.tried, ...(buys ? ['settled 0.85'] : [])], what);
	}
});

test('what the first two askings about the last sheet settled the page afresh at is known to the tries against holes, which do not settle it there again: the page is the very one that is told', () => {
	// lastsheet.js, NOTHING SETTLED TWICE: "The asking about the last sheet tells what every page it settled afresh came to (`known` ...). A try at such a factor whose page is no better than the one it is held against is not made again". settle.js makes ONE list of it a settle and hands it to the first asking, to the second one, which comes after
	// a sheet saved by a list or a picture, and to fewerHoles(). It hands none to the asking about the page that those tries kept, whose spaces have given and which settles nothing; to the one of a page that was settled once more as it was first; to the one that had waited for the tries (`late`); nor to
	// listBack(): all of them come after the tries, which are made once a settle, so that nobody would read what they wrote down.
	// Two pages drawn by lot with a hole that nothing closes: the first one's own last sheet, and an earlier part's end of the second one after a picture had saved a sheet, are asked about in vain, the page settled at 0.85 among others
	for (const [asking, make] of [['step', () => drawnPage(1058)], ['part', () => drawnPage(760, { parts: true })]]) {
		const one = triedOn(make());
		assert.equal(Boolean(one.part), asking === 'part', 'the ground: which asking it was');
		assert.deepEqual([one[asking].saved, one[asking].why, one[asking].factor, one.tried.at(-1)], [false, 'settled afresh it saves no sheet', 0.85, 'settled 0.85']);
		const made = [0.92, 0.85].map((factor) => spacedAt(make, factor));
		assert.deepEqual(one.spaces.tried, made.map(({ result }, at) => ({ factor: [0.92, 0.85][at], sheets: result.sheets, holes: result.holes.left.length, ...(at ? { known: true } : {}) })));
		assert.ok(!one.tried.includes('settled 0.92'), 'the page was not settled at 0.92 for its last sheet');
		// (one look at the page that stands, and one after each settle)
		assert.equal(one.whys.filter((why) => why === 'spaces').length, 2, 'one settle, not two');
	}
});

test('a page kept from a settle in the dark ends nothing: the spaces with the list in columns, which a look vouches for, are settled after it as ever, and the page that has the sheet asked about back stands', () => {
	// "A page kept from a settle in the dark ends nothing, and what a look vouches for is tried after it as it always was." Two pictures of 660 and 227 px and 43 lines: the second picture would fit under the first at 204 / 227, 0.899 of
	// its size, and at 0.92 at (879 - 660 - 11.04 - 3) / 227, 0.903, which is near enough to be drawn so (holes.js > NEAR_FIT_MIN: 0.9). Then the 43 lines, 32 of which stood under it, are on a sheet alone, 832.7 px, and the eleven on the third
	// (220 px, over a quarter) with them. The page's own last sheet holds three addresses of seven and the closing lines, 124.85 px. At the least factor with the list in two columns its part is 696.24 px, 22.67, the label (38.67) and
	// four rows of 16.73, 824.49, with 12 and the closing lines 876.49; and with the list in one it is 891.94 before them
	const make = (may) => pageOf(['picture', 660], ['picture', 227], ['words', 43], ...part(['words', 5], ['picture', 300], ['words', 13], ['addresses', 7, { may }]));
	const plain = make(2);
	assert.deepEqual([filled(without(plain).laid), [...littleOf(plain).values()]], [[660, 879, 220, 867.93, 124.85], [5]]);
	// (a list that may stand in one column only: nothing is left to try, and the page a sheet shorter stands)
	const dark = triedOn(make(0));
	assert.deepEqual([dark.tried, filled(dark.laid)], [[0.85, 'settled 0.92', 'settled 0.85'], [875.04, 832.7, 869.35, 103]]);
	const said = { sheets: 5, held: 125, room: 11, above: 5, saved: true };
	assert.deepEqual(dark.step, { ...said, afresh: true, gone: 'none', factor: 0.92, type: 0.984, to: 4, tokens: 38 });
	const both = triedOn(make(2));
	assert.deepEqual(both.tried, [0.85, 'settled 0.92', 'settled 0.85', '0.85, columns', '0.92, columns', '0.885, columns', 'settled 0.85, columns']);
	assert.deepEqual([both.step, filled(both.laid), columnsOf(both.p)], [{ ...said, factor: 0.85, type: 0.97, list: 2, to: 3, tokens: 38 }, [874.2, 809.17, 876.49], '2']);
});

test('a layout that fails once a page is kept leaves that page, made again from its notes; before that, the page as it was', () => {
	// lastsheet.js, THE CONTRACT: "'a layout failed' where a measure did, which is not the page saving nothing"; and once one has, "so does every one after it": the asking ends, and "the best page kept is made again from its notes and stands"
	const good = triedOn(TWO_ENDS());
	const [kept, old] = [TWO_ENDS(), TWO_ENDS()];
	without(old);
	const at = good.whys.indexOf('last');
	// (the looks, and the settle at 0.88: its steps and the look that ends it)
	const until = good.whys.indexOf('last', good.whys.indexOf('tighten', at)) + 1;
	assert.deepEqual([good.whys.slice(at, at + 5), good.whys.slice(until - 1)], [Array(5).fill('last'), ['last', ...STEPS.split(' '), 'last', 'final']], 'and past it the settle at 0.85, and the page described');
	settled(kept);
	for (let k = at + 1; k <= good.whys.length; k += 1) {
		const p = TWO_ENDS();
		let n = 0;
		const measure = (ctx, how) => {
			n += 1;
			if (n === k) throw new Error('no layout');
			return p.measure(ctx, how);
		};
		const { result, step, issues } = settled(p, { measure });
		const about = `the ${k}. measure of ${good.whys.length} (${good.whys[k - 1]}): ${JSON.stringify(step)}`;
		assert.deepEqual([issues.map((issue) => issue.code), n, result.exact], [['failed:measure'], k, false], `${about}: and nothing is measured after it`);
		const stands = k > until;
		assert.equal(wholePage(p.doc) === wholePage((stands ? kept : old).doc), true, about);
		// (the first look failing nothing is told; and on the way to the page that is kept that is the reason)
		if (k > at + 1) assert.deepEqual([step.saved, step.gone, step.why], stands ? [true, 'another', undefined] : [false, undefined, 'a layout failed'], about);
		else assert.equal(step, null, about);
		assert.equal(result.spaces, stands ? 0.88 : undefined, about);
	}
});

// ---------------------------------------------------------------- a page that ends on few lines once more

test('a page whose own last sheet its list saved and that ends on few lines once more is asked about a second time: the spaces save that one too, or a picture, or nothing does and the first answer stands', () => {
	// lastsheet.js, A SHEET SAVED IS THE ANSWER: "The same is said where the page that the list or a picture saved ends on a sheet that holds little once more: a list of 90 addresses gives nearly a sheet when it goes into columns, and the page
	// then ended ten addresses into the sheet before (4 of 32 such pages drawn by lot; asked once more, each lost that sheet as well)"
	const cases = [
		// [blocks, how full its sheets are, and then as the first asking leaves them; what the second says, how full they are at the end, and what it tried]
		// (a row of two addresses is 17.19 px: 41 of the 43 stand under the last two lines, 24.53 and the label on the second sheet, and two with the closing lines on the third. Back in one column at 0.895 the page would have four sheets)
		[[['picture', 790], ['words', 5], ['addresses', 85, { may: 2 }]], [862, 875.79, 875.21, 187.7], [862, 810.31, 101.06], { held: 101, room: 69, saved: true, factor: 0.895, type: 0.979, to: 2, tokens: 38 }, [858.25, 878.16],
			['0.85, columns', '0.895, columns', 'settled 0.895, columns', '0.895, columns', 'settled 0.895']],
		// (three columns; and there a picture gives, as for any last sheet)
		[[['picture', 540], ['addresses', 62, { may: 3 }]], [873.01, 875.21, 208.65], [863.25, 169.83], { held: 170, room: 16, saved: true, picture: '/img[1]', scale: 0.734, to: 1 }, [874.42], ['settled 1, columns']],
		// (settled afresh in the dark, and with the list as it stands in columns)
		[[['words', 29], ['words', 43], ['addresses', 58, { may: 3 }]], [872, 871.11, 875.21, 166.75], [872, 868.86, 187.03], { held: 187, room: 10, saved: false, why: LEAST, factor: 0.85, still: 85, afresh: { at: [0.92, 0.85], why: AFRESH } }, [872, 868.86, 187.03],
			['0.85, columns', 'settled 0.92, columns', 'settled 0.85, columns']],
		[[['words', 19], ['addresses', 66, { may: 2 }]], [859.65, 875.21, 145.8], [875.2, 204.22], { held: 204, room: 4, saved: false, why: GATE, need: 210 }, [875.2, 204.22], []],
	];
	for (const [blocks, was, then, says, now, tries] of cases) {
		const make = () => pageOf(...blocks);
		const about = JSON.stringify(blocks);
		const [, , { may }] = blocks.at(-1);
		assert.deepEqual([filled(without(make()).laid), filled(firstAsked(make).laid)], [was, then], about);
		const { p, step, part: second, back, late, laid, tried, result, issues } = triedOn(make());
		assert.deepEqual([step.saved, step.list, step.to], [true, may, was.length - 1], about);
		assert.deepEqual([second, filled(laid), issues], [{ sheets: was.length - 1, ...says }, now, []], about);
		// ("and the list stands in columns through that asking as well". First the list was tried, and the page looked at once more)
		assert.deepEqual([tried, columnsOf(p), back, late], [['settled 1, columns', '1, columns', ...tries], String(may), null, null], about);
		assert.deepEqual([result.sheets, result.spaces], [now.length, says.factor && says.saved ? says.factor : undefined], about);
		if (!says.saved) assert.equal(wholePage(p.doc) === wholePage(firstAsked(make).p.doc), true, about);
	}
	// "and a page without such a part is spared the layout that takes"
	assert.equal(settled(SAVED_BY_LIST()).part, null);
});

// ---------------------------------------------------------------- promises the code does not keep: a wide piece

/** A page with a fitted table `em` em wide, that ends on a thin last sheet. */
function withTable(options, em, count) {
	const p = paper(options);
	p.words(4);
	addTable(p, em);
	for (let k = 0; k < count; k += 1) p.words(3 + (k % 5));
	p.colophon();
	return p;
}

/** A small page whose table is drawn at 0.95 of its own size, a large one whose table is at 0.82, and at 0.84 with the smaller type: too wide, under 0.9 (landscape.js, TOO_WIDE). */
const SMALL = (wide) => withTable({ size: 's', wide }, 66, 16);
const LARGE = () => withTable({ size: 'l' }, 60, 13);

test('(the small page is saved by its spaces where no piece may turn; the large one is saved too, and its table is told as wide without that)', () => {
	const small = settled(SMALL('fit'));
	assert.deepEqual([small.result.sheets, small.step.saved], [2, true]);
	const large = LARGE();
	without(large);
	assert.equal(large.ctx.facts.landscape.wide, 1);
	assert.equal(settled(LARGE()).step.saved, true);
});

test('nothing turned to landscape: the page settled with smaller spaces turns no piece the page before did not', () => {
	const { step, result } = settled(SMALL('landscape'));
	assert.equal(result.sheets, 2, JSON.stringify(step));
});

test('the page as it was: what the options step is told of wide pieces is the page\'s that stands', () => {
	const p = SMALL('landscape');
	settled(p);
	assert.deepEqual([p.ctx.facts.landscape.turned.length, piecesOf(p.ctx).map((piece) => piece.turned)], [p.doc.querySelectorAll('.pe-land').length, [false]]);
});

/** Three sheets with a table drawn at 0.82 of its own size (0.84 with the type of the least factor), which two settles afresh, at 0.87 and at 0.85, do not save. */
function GIVEN_UP_WITH_TABLE(options = {}) {
	const p = paper({ size: 'l', ...options });
	p.words(6);
	addTable(p, 60);
	p.picture(471, { width: 386 });
	for (const count of [8, 1, 5, 3, 5, 6]) p.words(count);
	p.picture(412, { width: 420 });
	p.words(1);
	p.colophon();
	return p;
}

/** What a settle leaves for the preview's buttons and the options step (landscape.js > turnedOf), without the nodes. */
const toldOfPieces = (p) => ({ facts: p.ctx.facts.landscape, hand: handOf(p.ctx), pieces: piecesOf(p.ctx).map(({ name, kind, n, turned, by, byOption, scale, unwrap }) => ({ name, kind, n, turned, by, byOption, scale, unwrap })) });

test('a page given up after two settles afresh has the wide pieces, the reader\'s list and the facts of the settle that stands, not those of the last one tried', () => {
	// landscape.js > turnedOf: "the preview's buttons and the options step then read the page that stands, not the settle
	// before it"; the second page is one whose reader kept the table upright against the option
	for (const [options, hand] of [[{}, []], [{ wide: 'landscape', turned: ['!/table[1]'] }, ['!/table[1]']]]) {
		const make = () => GIVEN_UP_WITH_TABLE(options);
		assert.equal(piecesOf(spacedAt(make, 0.85).p.ctx)[0].scale.portrait, 0.843, 'what the last settle tried told of the table');
		const plain = make();
		without(plain);
		const p = make();
		const { step, whys, result } = settled(p);
		assert.deepEqual([step.saved, step.why, step.factor, whys.filter((why) => why === 'last').length], [false, 'settled afresh it saves no sheet', 0.85, 5]);
		assert.deepEqual([result.sheets, handOf(p.ctx), piecesOf(p.ctx)[0].scale.portrait], [3, hand, 0.817]);
		assert.deepEqual(toldOfPieces(p), toldOfPieces(plain));
		assert.ok(piecesOf(p.ctx).every((piece) => p.doc.querySelectorAll('table, img').includes(piece.el)), 'and they are the page\'s own');
		// made again in the next stay, it is told the same
		p.ctx.ledger.restore();
		p.ctx = p.view.contextFor({ paper: 'letter', size: 'l', ...options });
		assert.equal(settled(p).result.again, true);
		assert.deepEqual(toldOfPieces(p), toldOfPieces(plain));
	}
});

test('a table too wide for the page is still offered a landscape sheet once the last sheet was saved', () => {
	const p = LARGE();
	settled(p);
	assert.equal(p.ctx.facts.landscape.wide, 1);
});

/** A page with a table too wide for it, settled, given back, and settled again in a later stay: what each stay was told of wide pieces. */
function twoStays() {
	const p = withTable({}, 80, 3);
	settled(p);
	const first = p.ctx.facts.landscape;
	p.ctx.ledger.restore();
	p.ctx = p.view.contextFor({ paper: 'letter' });
	const { result } = settled(p);
	return { first, again: result.again, second: p.ctx.facts.landscape };
}

test('(a page with a wide table is told of it, and its second stay is made from the notes of the first)', () => {
	const { first, again } = twoStays();
	assert.deepEqual([first.wide, again], [1, true]);
});

test('(beside the last sheet) a page settled again in a later stay tells the options step of its wide pieces as the first time', () => {
	const { first, second } = twoStays();
	assert.deepEqual(second, first);
});


// ---------------------------------------------------------------- promises the code does not keep: a page without closing lines, a gate

/** Pages of a site that leaves the closing lines out (`forms: { colophon: false }`, furniture/colophon.js): lines of their last text, and the px their picture has to give. */
const WITHOUT_CLOSING_LINES = [[13, 5], [15, 45], [16, 65]];

test('(the three pages below end on a second sheet their own last text goes on to, and their picture of 400 px saves it when it is 5, 45 or 65 px lower)', () => {
	for (const [count, gives] of WITHOUT_CLOSING_LINES) {
		const make = () => pictureAnd((p) => p.words(count), { colophon: false });
		const { result, laid } = without(make());
		assert.ok(result.sheets === 2 && laid.used[1] <= LAST_FILL * 879);
		assert.deepEqual([gives - 1, gives].map((by) => sheetsWithPicture(make(), 400 - by)), [2, 1], `${count} lines`);
	}
});

test('a picture first: where the page\'s own last text goes on over the edge', () => {
	// lastsheet.js: "A PICTURE FIRST. Where the sheet before the last holds a picture that, drawn a little smaller, makes
	// the room (...), the picture gives and nothing else changes"; readEnd: "asks for more, never for less"
	for (const [count, gives] of WITHOUT_CLOSING_LINES) {
		const p = pictureAnd((page) => page.words(count), { colophon: false });
		const { result, step } = settled(p);
		assert.ok(step.saved && 'picture' in step && result.sheets === 1, `${count} lines: ${JSON.stringify(step)}`);
		assert.ok(400 - p.sizeOf(p.doc.querySelector('img')).height <= gives + 5);
	}
});

/** Two sheets of eight short sections and four lines, the last with 60 px of its own below it (a box of a site's own), and closing lines `high` px high. */
function SPACE_BELOW(high) {
	const p = paper();
	for (let k = 0; k < 8; k += 1) {
		p.heading(`Part ${k}`, `part-${k}`);
		p.words(1);
	}
	for (let k = 0; k < 3; k += 1) p.words(1);
	p.words(1, { below: 60 });
	p.colophon(high);
	return p;
}

test('(the pages below, settled with their spaces at 0.87 or 0.85, have one sheet; with closing lines a px lower the same page is saved)', () => {
	assert.deepEqual([[53, 0.875], [54, 0.87], [66, 0.85]].map(([high, factor]) => spacedAt(() => SPACE_BELOW(high), factor).result.sheets), [1, 1, 1]);
	const { step } = settled(SPACE_BELOW(52));
	assert.deepEqual([step.saved, step.to], [true, 1]);
});

test('a last sheet the spaces and the tight closing lines could save is tried', () => {
	// lastsheet.js, THE CONTRACT: "Asked only: (...) and where what the last sheet holds could go at all (SAVE_MOST a
	// sheet, for what is wanted less what a tight colophon gives: that is given whatever the spaces do)"; SAVE_MOST:
	// "What FACTOR_LEAST can give on each sheet before the last"
	for (const high of [53, 54, 66]) {
		const { step } = settled(SPACE_BELOW(high));
		assert.equal(step.saved, true, `closing lines of ${high} px: ${JSON.stringify(step)}`);
	}
});
