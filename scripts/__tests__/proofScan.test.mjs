/**
 * scripts/__tests__/proofScan.test.mjs: the sheet scans of `shared:print-proof` on sheets built by hand: blank
 * sheets, early breaks, ink in the margins, a thin last sheet, stranded headings and runs of headings, and the
 * text a sheet carries inside its text area, with the margins of the density the sheet was printed in. A sheet
 * here is a Letter page in points, as lib/print/proofPdf.mjs reads one.
 *
 * HOW TO CHANGE IT
 *   A new scan in lib/print/proofScan.mjs gets a test here. lineAt puts a line of text at a share of the regular
 *   text area's height, pieceAt at a height in points; sheet() builds a sheet from such lines and painted boxes.
 *   entryAt is the outline's entry for a heading set at a height, with the top Chrome gives one; an entry written
 *   out with no top is one the outline gives no height for.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { linesOf, paperText, placedLinesOf, sameHeading, scanSheets, sheetUse, textArea } from '../lib/print/proofScan.mjs';
import { LINE_TOLERANCE_PT, MAX_MARK_CHARS, NEXT_SHEET_LINES, sheetMargins } from '../lib/print/proofSettings.mjs';

const LETTER = { width: 612, height: 792 };
const REGULAR = sheetMargins({ density: 'regular' });
const COMPACT = sheetMargins({ density: 'compact' });
const AREA = textArea(LETTER, REGULAR);

/** A line of text whose baseline sits `down` of the way from the text area's top to its bottom. */
function lineAt(str, down, { x = AREA.left, width = 200, height = 10 } = {}) {
  return { str, x, y: AREA.top - down * (AREA.top - AREA.bottom), width, height };
}

/** A piece of text whose baseline sits `y` points above the sheet's foot, at the text area's left side. */
function pieceAt(str, y, x = AREA.left) {
  return { str, x, y, width: 200, height: 10 };
}

/**
 * The outline's entry for a heading whose first line pieceAt set at `y`, on sheet `on`: its top is where the tallest
 * letter of a 12.6 pt heading reaches, as Chrome gives it (9.1 pt over the baseline, printed and read back).
 */
function entryAt(title, y, { on = 1, depth = 1 } = {}) {
  return { depth, title, sheet: on, top: y + 9.1 };
}

function sheet(items, boxes = []) {
  return { ...LETTER, items, boxes, grey: 255 };
}

/** A sheet filled from top to bottom with lines of body text. */
function fullSheet(words = 'body') {
  return sheet(Array.from({ length: 10 }, (unused, index) => lineAt(`${words} ${index}`, 0.02 + index * 0.1)));
}

test('textArea is the sheet less its margins, in points from the lower left', () => {
  assert.deepEqual(textArea(LETTER, REGULAR), { left: 57.6, right: 554.4, bottom: 64.8, top: 723.6 });
});

test('textArea on a compact sheet reaches further up and down, and keeps its sides', () => {
  assert.deepEqual(textArea(LETTER, COMPACT), { left: 57.6, right: 554.4, bottom: 54, top: 734.4 });
  assert.deepEqual(textArea({ width: 792, height: 612 }, COMPACT), { left: 57.6, right: 734.4, bottom: 54, top: 554.4 }, 'a landscape sheet, turned');
});

test('sheetUse measures the text area down to its lowest ink and what reaches past its sides', () => {
  const half = sheetUse(sheet([lineAt('text', 0.5)]), AREA);
  assert.ok(half.used > 0.5 && half.used < 0.52, `used ${half.used}`);
  assert.equal(half.right, null);
  assert.equal(half.left, null);
  const wide = sheetUse(sheet([lineAt('text', 0.1)], [{ x0: 100, x1: AREA.right + 20, y0: 300, y1: 320 }]), AREA);
  assert.equal(wide.right, 20);
  assert.deepEqual(sheetUse(sheet([]), AREA), { used: 0, emptyFoot: 1, right: null, left: null });
});

test('sheetUse leaves out the running head and foot, which sit in the top and bottom margins', () => {
  const head = { str: 'Running head', x: AREA.left, y: AREA.top + 20, width: 600, height: 9 };
  const foot = { str: '3', x: 590, y: 30, width: 6, height: 9 };
  assert.deepEqual(sheetUse(sheet([head, foot]), AREA), { used: 0, emptyFoot: 1, right: null, left: null });
});

test('linesOf groups pieces on one baseline, left to right, top line first', () => {
  const items = [lineAt('world', 0.1, { x: 200 }), lineAt('hello', 0.1, { x: 60 }), lineAt('second', 0.3)];
  assert.deepEqual(linesOf(sheet(items), AREA), ['hello world', 'second']);
});

test('linesOf on a compact sheet keeps its first and last lines, between the compact and the regular margins', () => {
  // As a compact sheet prints them (Letter, 2026-12-21): the head at 753.8 pt, a first line at 730, a last one at
  // 62.3 (bctci/highlights sheet 53), the foot at 38.3.
  const items = [pieceAt('HEAD', 753.8), pieceAt('first', 730), pieceAt('middle', 400), pieceAt('last', 62.3), pieceAt('53 / 64', 38.3)];
  assert.deepEqual(linesOf(sheet(items), textArea(LETTER, COMPACT)), ['first', 'middle', 'last']);
  assert.deepEqual(linesOf(sheet(items), textArea(LETTER, REGULAR)), ['middle'], 'the regular area leaves both out');
});

test('placedLinesOf gives each of those lines with the baseline of its highest piece, top line first', () => {
  // The piece on the right is the higher one, so its line begins with it by height and has to be put left to right.
  const items = [pieceAt('second', 300), pieceAt('world', 501.5, 200), pieceAt('hello', 500, 60)];
  assert.deepEqual(placedLinesOf(sheet(items), AREA), [{ text: 'hello world', y: 501.5 }, { text: 'second', y: 300 }]);
});

test('sameHeading takes the heading whole or wrapped, never a scrap', () => {
  assert.equal(sameHeading('Big Theta', 'bigtheta'), true);
  assert.equal(sameHeading('A heading that wrapped onto two lines', 'twolines'), true);
  assert.equal(sameHeading('Notes', 'no'), false);
  assert.equal(sameHeading('Notes', 'es'), false);
});

test('sameHeading lets a number or a page mark stand in front of the heading, and no more than that', () => {
  for (const mark of ['12.10.3.', 'p.1234', 'p.127.2']) assert.equal(sameHeading('Proofs', `${mark}proofs`), true, mark);
  assert.equal(sameHeading('Proofs', `${'9'.repeat(MAX_MARK_CHARS)}proofs`), true);
  assert.equal(sameHeading('Proofs', `${'9'.repeat(MAX_MARK_CHARS + 1)}proofs`), false);
  assert.equal(sameHeading('Proofs', 'example.com/docs/page#proofs'), false);
});

test('sameHeading does not take a line that says the heading twice, or goes on after it', () => {
  assert.equal(sameHeading('Notes', 'notesnotes'), false);
  assert.equal(sameHeading('Notes', 'p.12notesnotes'), false);
  assert.equal(sameHeading('Notes', 'notesonaproof'), false);
});

test('scanSheets finds blank sheets, early breaks and a thin last sheet', () => {
  const pages = [fullSheet(), sheet([lineAt('short', 0.2)]), sheet([]), fullSheet(), sheet([lineAt('end', 0.02)])];
  const scan = scanSheets(pages, [], REGULAR);
  assert.deepEqual(scan.blankSheets, [3]);
  assert.deepEqual(scan.earlyBreaks.map((found) => found.sheet), [2]);
  assert.equal(scan.thinLast, true);
  assert.deepEqual(scan.marginInk, []);
  assert.equal(scan.darkSheets, 0);
});

test('scanSheets finds ink in a side margin', () => {
  const scan = scanSheets([sheet([lineAt('note', 0.1, { x: 20, width: 30 })]), fullSheet()], [], REGULAR);
  assert.deepEqual(scan.marginInk, [{ sheet: 1, side: 'left', pt: 37.6 }]);
});

test('scanSheets: a heading that ends its sheet while its text goes on is stranded', () => {
  const first = fullSheet();
  first.items.push(lineAt('2 Proofs', 0.95));
  const pages = [first, fullSheet('proof text')];
  const outline = [{ depth: 0, title: 'Proofs', sheet: 1 }];
  const scan = scanSheets(pages, outline, REGULAR);
  assert.deepEqual(scan.stranded, [{ sheet: 1, depth: 0 }]);
  assert.equal(scan.headingRuns, 0);
});

test('scanSheets: a heading followed at once by the next one is a run of headings, not stranded', () => {
  const first = fullSheet();
  first.items.push(lineAt('Proofs', 0.95));
  const second = sheet([lineAt('Lemmas', 0.02), ...fullSheet().items.slice(1)]);
  const outline = [{ depth: 0, title: 'Proofs', sheet: 1 }, { depth: 0, title: 'Lemmas', sheet: 2 }];
  const scan = scanSheets([first, second], outline, REGULAR);
  assert.deepEqual(scan.stranded, []);
  assert.equal(scan.headingRuns, 1);
});

test('scanSheets: with their tops known, a run of headings that breaks between two of them is still a run', () => {
  const first = sheet([pieceAt('body', 700), pieceAt('4 Proofs', 133.5), pieceAt('5 Lemmas', 114), pieceAt('6 Examples', 93.75)]);
  const second = sheet([pieceAt('7 Exercises', 696.75), pieceAt('8 Answers', 676), pieceAt('body', 640)]);
  const outline = [entryAt('4 Proofs', 133.5), entryAt('5 Lemmas', 114), entryAt('6 Examples', 93.75), entryAt('7 Exercises', 696.75, { on: 2 }), entryAt('8 Answers', 676, { on: 2 })];
  const scan = scanSheets([first, second], outline, REGULAR);
  assert.deepEqual(scan.stranded, []);
  assert.equal(scan.headingRuns, 1);
});

test('scanSheets: a run of headings is still one when the next heading wraps at the head of its sheet, a page mark over it', () => {
  const first = sheet([pieceAt('body', 700), pieceAt('4 Proofs', 93.75)]);
  const second = sheet([pieceAt('p. 1234', 702, 31.2), pieceAt('5 A heading long enough that it', 696.75), pieceAt('has to wrap', 681), pieceAt('body', 640)]);
  const scan = scanSheets([first, second], [entryAt('4 Proofs', 93.75), entryAt('5 A heading long enough that it has to wrap', 696.75, { on: 2 })], REGULAR);
  assert.deepEqual([scan.stranded, scan.headingRuns], [[], 1]);
});

test('scanSheets: a heading whose first subheading opens the next sheet is stranded, not one of a run', () => {
  const first = sheet([pieceAt('body', 700), pieceAt('4 Proofs', 93.75)]);
  const second = sheet([pieceAt('4.1 By hand', 696.75), pieceAt('body', 640)]);
  const scan = scanSheets([first, second], [entryAt('4 Proofs', 93.75), entryAt('4.1 By hand', 696.75, { on: 2, depth: 2 })], REGULAR);
  assert.deepEqual(scan.stranded, [{ sheet: 1, depth: 1 }]);
  assert.equal(scan.headingRuns, 0);
});

test('scanSheets: a heading whose text opens the next sheet is stranded, though the next heading stands further down there', () => {
  const first = sheet([pieceAt('body', 700), pieceAt('4 Proofs', 93.75)]);
  const text = Array.from({ length: NEXT_SHEET_LINES }, (unused, index) => pieceAt(`proof text ${index}`, 703.5 - 16.5 * index));
  const second = sheet([...text, pieceAt('5 Lemmas', 600), pieceAt('body', 580)]);
  const scan = scanSheets([first, second], [entryAt('4 Proofs', 93.75), entryAt('5 Lemmas', 600, { on: 2 })], REGULAR);
  assert.deepEqual([scan.stranded, scan.headingRuns], [[{ sheet: 1, depth: 1 }], 0]);
});

test('scanSheets: with their tops known, a heading whose section is one line at the head of the next sheet is stranded, though the next heading follows at once', () => {
  const first = sheet([pieceAt('body', 700), pieceAt('4 Proofs', 93.75)]);
  const second = sheet([pieceAt('proof text', 703.5), pieceAt('5 Lemmas', 680), pieceAt('body', 640)]);
  const scan = scanSheets([first, second], [entryAt('4 Proofs', 93.75), entryAt('5 Lemmas', 680, { on: 2 })], REGULAR);
  assert.deepEqual([scan.stranded, scan.headingRuns], [[{ sheet: 1, depth: 1 }], 0]);
});

test('scanSheets: without tops the same sheets read as a run of headings: the next one is among the next sheet\'s first lines', () => {
  const first = sheet([pieceAt('body', 700), pieceAt('4 Proofs', 93.75)]);
  const second = sheet([pieceAt('proof text', 703.5), pieceAt('5 Lemmas', 680), pieceAt('body', 640)]);
  const outline = [{ depth: 1, title: '4 Proofs', sheet: 1 }, { depth: 1, title: '5 Lemmas', sheet: 2 }];
  const scan = scanSheets([first, second], outline, REGULAR);
  assert.deepEqual([scan.stranded, scan.headingRuns], [[], 1]);
});

test('scanSheets: a run of headings is still one when the next heading\'s entry stands at the foot of the sheet before and its words open the next', () => {
  const first = sheet([pieceAt('body', 700), pieceAt('4 Proofs', 93.75)]);
  const second = sheet([pieceAt('5 Lemmas', 696.75), pieceAt('body', 640)]);
  const outline = [entryAt('4 Proofs', 93.75), { depth: 1, title: '5 Lemmas', sheet: 1, top: 72 }];
  const scan = scanSheets([first, second], outline, REGULAR);
  assert.deepEqual([scan.stranded, scan.headingRuns], [[], 1]);
});

test('scanSheets: a heading that opens the next sheet under a line of other text is no run, whatever its words: the next heading must stand first', () => {
  const first = sheet([pieceAt('body', 700), pieceAt('4 Proofs', 93.75)]);
  const second = sheet([pieceAt('5 Lemmas', 703.5), pieceAt('5 Lemmas', 680), pieceAt('body', 640)]);
  // (the first line reads as the next heading and is not it: the heading's own entry stands a line further down)
  const scan = scanSheets([first, second], [entryAt('4 Proofs', 93.75), entryAt('5 Lemmas', 680, { on: 2 })], REGULAR);
  assert.deepEqual([scan.stranded, scan.headingRuns], [[{ sheet: 1, depth: 1 }], 0]);
});

test('scanSheets: a heading is read through the marks without a width, in the outline and on the sheet', () => {
  assert.equal(sameHeading('\u200DPro\u2060ofs\uFEFF', 'proofs'), true);
  const first = fullSheet();
  first.items.push(lineAt('2 Pro\u200Cofs', 0.95));
  const scan = scanSheets([first, fullSheet('proof text')], [{ depth: 0, title: 'Proofs', sheet: 1 }], REGULAR);
  assert.deepEqual(scan.stranded, [{ sheet: 1, depth: 0 }]);
});

test('scanSheets: a page mark whose baseline is within the line tolerance above the next heading\'s top does not stand above it', () => {
  const first = sheet([pieceAt('body', 700), pieceAt('4 Proofs', 93.75)]);
  const marked = (above) => sheet([pieceAt('p. 1234', 696.75 + 9.1 + above, 31.2), pieceAt('5 Lemmas', 696.75), pieceAt('body', 640)]);
  const outline = [entryAt('4 Proofs', 93.75), entryAt('5 Lemmas', 696.75, { on: 2 })];
  const near = scanSheets([first, marked(LINE_TOLERANCE_PT - 0.5)], outline, REGULAR);
  assert.deepEqual([near.stranded, near.headingRuns], [[], 1]);
  const far = scanSheets([first, marked(LINE_TOLERANCE_PT + 0.5)], outline, REGULAR);
  assert.deepEqual([far.stranded, far.headingRuns], [[{ sheet: 1, depth: 1 }], 0], 'a line higher than that is text over the heading');
});

test('scanSheets: a heading that ends its sheet is stranded when the next heading opens a later sheet than the next', () => {
  const first = sheet([pieceAt('body', 700), pieceAt('4 Proofs', 93.75)]);
  const third = sheet([pieceAt('5 Lemmas', 696.75), pieceAt('body', 640)]);
  // (with tops: every line of the sheet in between stands lower than the next heading does on its own sheet)
  const text = sheet([pieceAt('proof text', 690), pieceAt('more of it', 640)]);
  const tops = scanSheets([first, text, third], [entryAt('4 Proofs', 93.75), entryAt('5 Lemmas', 696.75, { on: 3 })], REGULAR);
  assert.deepEqual([tops.stranded, tops.headingRuns], [[{ sheet: 1, depth: 1 }], 0]);
  // (without tops: the sheet in between opens with the next heading's words, and is not where that heading is)
  const words = sheet([pieceAt('5 Lemmas', 696.75), pieceAt('proof text', 640)]);
  const outline = [{ depth: 1, title: '4 Proofs', sheet: 1 }, { depth: 1, title: '5 Lemmas', sheet: 3 }];
  const plain = scanSheets([first, words, third], outline, REGULAR);
  assert.deepEqual([plain.stranded, plain.headingRuns], [[{ sheet: 1, depth: 1 }], 0]);
});

test('scanSheets: a heading that ends the last sheet is not stranded: nothing went on after it', () => {
  const last = sheet([pieceAt('body', 700), pieceAt('9 Exercises', 192.75)]);
  const scan = scanSheets([fullSheet(), last], [entryAt('9 Exercises', 192.75, { on: 2 })], REGULAR);
  assert.deepEqual([scan.stranded, scan.headingRuns], [[], 0]);
});

test('scanSheets: a heading with a card under it is not stranded, though the card ends with the heading\'s address', () => {
  // The address on one line, and broken over two with next to nothing in front of the heading's words.
  for (const address of [['example.com/docs/page#3---sorting'], ['example.com/docs/page', '#3---sorting']]) {
    const card = address.map((line, index) => pieceAt(line, 108 - 10.5 * index, 303));
    const first = sheet([pieceAt('body', 700), pieceAt('3 - Sorting', 183), pieceAt('Task Hint Solution', 165), pieceAt('Try it at', 119), ...card]);
    const scan = scanSheets([first, fullSheet()], [entryAt('3 - Sorting', 183)], REGULAR);
    assert.deepEqual([scan.stranded, scan.headingRuns], [[], 0], address.join(' | '));
  }
});

test('scanSheets: a heading followed on its sheet by its own words again is not stranded', () => {
  for (const under of [['Notes'], ['See my', 'Notes']]) {
    const first = sheet([pieceAt('body', 700), pieceAt('Notes', 183), ...under.map((line, index) => pieceAt(line, 165 - 15.75 * index))]);
    assert.deepEqual(scanSheets([first, fullSheet()], [entryAt('Notes', 183)], REGULAR).stranded, [], under.join(' | '));
  }
});

test('scanSheets: of two headings with one title on a sheet, the first is not stranded for the second that ends it', () => {
  const first = sheet([pieceAt('5.14 Examples', 411.75), pieceAt('5.15 Lemmas', 392.25), pieceAt('5.16 Examples', 93.75)]);
  const second = sheet([pieceAt('6 Exercises', 696.75), pieceAt('body', 640)]);
  const outline = [
    entryAt('5.14 Examples', 411.75, { depth: 2 }), entryAt('5.15 Lemmas', 392.25, { depth: 2 }),
    entryAt('5.16 Examples', 93.75, { depth: 2 }), entryAt('6 Exercises', 696.75, { on: 2 }),
  ];
  const run = scanSheets([first, second], outline, REGULAR);
  assert.deepEqual([run.stranded, run.headingRuns], [[], 1], 'the second one runs on into the next heading');
  const text = scanSheets([first, fullSheet()], outline.slice(0, 3), REGULAR);
  assert.deepEqual([text.stranded, text.headingRuns], [[{ sheet: 1, depth: 2 }], 0], 'with text on the next sheet the second is stranded, once');
});

test('scanSheets: a page\'s last heading is stranded when only what closes the page went on to the next sheet', () => {
  const first = sheet([pieceAt('8 Examples', 700), pieceAt('body', 680), pieceAt('9 Exercises', 192.75)]);
  const second = sheet([pieceAt('REFERENCES', 703.5), pieceAt('[1] A book.', 687)]);
  const scan = scanSheets([first, second], [entryAt('8 Examples', 700), entryAt('9 Exercises', 192.75)], REGULAR);
  assert.deepEqual(scan.stranded, [{ sheet: 1, depth: 1 }]);
});

test('scanSheets: a heading that wraps over two or three lines at a sheet\'s foot is stranded', () => {
  const lines = ['3.4 A heading long enough that it', 'has to wrap onto a second line, or', 'onto a third'];
  for (const count of [2, 3]) {
    const own = lines.slice(0, count);
    const first = sheet([pieceAt('body', 700), ...own.map((line, index) => pieceAt(line, 120 - 15.75 * index))]);
    const scan = scanSheets([first, fullSheet()], [entryAt(own.join(' '), 120)], REGULAR);
    assert.deepEqual(scan.stranded, [{ sheet: 1, depth: 1 }], `${count} lines`);
  }
});

test('scanSheets: a page mark in the margin beside a stranded heading does not hide it', () => {
  // A mark has a size of its own, so its baseline lies from a little under the heading's, beside the smallest
  // headings, to some points over it, beside the largest.
  for (const higher of [-0.75, 0, 2.25, 5.25]) {
    const first = sheet([pieceAt('body', 700), pieceAt('p. 1234', 93.75 + higher, 31.2), pieceAt('5.16', 93.75), pieceAt('Examples', 93.75, 86.7)]);
    const scan = scanSheets([first, fullSheet()], [entryAt('5.16 Examples', 93.75)], REGULAR);
    assert.deepEqual(scan.stranded, [{ sheet: 1, depth: 1 }], `the mark ${higher} pt above the heading's baseline`);
  }
});

test('scanSheets: a heading is read from the line tolerance above its top, and text higher up is not read with it', () => {
  const strandedWithTop = (top) => scanSheets([sheet([pieceAt('body', 700), pieceAt('Proofs', 93.75)]), fullSheet()], [{ depth: 1, title: 'Proofs', sheet: 1, top }], REGULAR).stranded.length;
  assert.deepEqual([strandedWithTop(93.75 - LINE_TOLERANCE_PT), strandedWithTop(93.75 - LINE_TOLERANCE_PT - 0.5)], [1, 0]);
  // A paragraph's last line as close over the heading as print sets one.
  const first = sheet([pieceAt('the last words of a paragraph', 93.75 + 14), pieceAt('Proofs', 93.75)]);
  assert.deepEqual(scanSheets([first, fullSheet()], [entryAt('Proofs', 93.75)], REGULAR).stranded, [{ sheet: 1, depth: 1 }]);
});

test('scanSheets: a heading with no text of its sheet from its top down is not stranded: its words open the next sheet', () => {
  const second = sheet([pieceAt('Proofs', 696.75), pieceAt('body', 640)]);
  assert.deepEqual(scanSheets([fullSheet(), second], [{ depth: 1, title: 'Proofs', sheet: 1, top: AREA.bottom }], REGULAR).stranded, []);
});

test('scanSheets: without a top a heading is stranded when the sheet\'s last line reads as it, a number or a mark before it', () => {
  for (const last of ['Proofs', '2 Proofs', '12.10.11.12 Proofs', 'p. 12 2.1 Proofs']) {
    const scan = scanSheets([sheet([pieceAt('body', 700), pieceAt(last, 93.75)]), fullSheet()], [{ depth: 0, title: 'Proofs', sheet: 1, top: null }], REGULAR);
    assert.deepEqual(scan.stranded, [{ sheet: 1, depth: 0 }], last);
  }
});

test('scanSheets: without a top a last line that only ends with the heading\'s words, a long address, is not the heading', () => {
  const first = sheet([pieceAt('3 - Sorting', 183), pieceAt('example.com/docs/page#3---sorting', 97.5)]);
  assert.deepEqual(scanSheets([first, fullSheet()], [{ depth: 1, title: '3 - Sorting', sheet: 1, top: null }], REGULAR).stranded, []);
});

test('scanSheets on compact sheets reads their whole text area: the last line in the foot band ends the sheet', () => {
  // bctci/highlights, Letter, compact (2026-12-21): sheet 53 ends with the heading "43 Chapter 42" at 62.3 pt, under
  // the regular foot (64.8 pt), and sheet 54 opens with "44 Chapter 43". Read with the regular margins, "42 Chapter
  // 41" was the last line, and since the next heading was on the same sheet it was called stranded.
  const first = sheet([pieceAt('Chapter 40', 700), pieceAt('42 Chapter 41', 102.8), pieceAt('43 Chapter 42', 62.3), pieceAt('53 / 64', 38.3)]);
  const second = sheet([pieceAt('44 Chapter 43', 711), pieceAt('More text', 600)]);
  const outline = [{ depth: 1, title: '42 Chapter 41', sheet: 1 }, { depth: 1, title: '43 Chapter 42', sheet: 1 }, { depth: 1, title: '44 Chapter 43', sheet: 2 }];
  const compact = scanSheets([first, second], outline, COMPACT);
  assert.deepEqual(compact.stranded, []);
  assert.equal(compact.headingRuns, 1);
  assert.deepEqual(scanSheets([first, second], outline, REGULAR).stranded, [{ sheet: 1, depth: 1 }], 'the reading the regular margins gave');
});

test('scanSheets on a compact sheet: a line in the top band is ink, so the sheet is not blank', () => {
  const pages = [fullSheet(), sheet([pieceAt('one line at the very top', 730)]), fullSheet()];
  assert.deepEqual(scanSheets(pages, [], COMPACT).blankSheets, []);
  assert.deepEqual(scanSheets(pages, [], REGULAR).blankSheets, [2], 'the reading the regular margins gave');
});

test('paperText keeps the text inside each text area, sheet after sheet', () => {
  const head = { str: 'HEAD', x: AREA.left, y: AREA.top + 20, width: 40, height: 9 };
  const text = paperText([sheet([head, lineAt('one', 0.1), lineAt('two', 0.2)]), sheet([lineAt('three', 0.1)])], REGULAR);
  assert.equal(text, 'onetwo\nthree');
});

test('paperText on compact sheets keeps the lines between the compact and the regular margins, not the head or foot', () => {
  const pages = [sheet([pieceAt('HEAD', 753.8), pieceAt('first', 730), pieceAt('middle', 400), pieceAt('last', 62.3), pieceAt('1 / 2', 38.3)]), sheet([pieceAt('next', 700)])];
  assert.equal(paperText(pages, COMPACT), 'firstmiddlelast\nnext');
  assert.equal(paperText(pages, REGULAR), 'middle\nnext', 'the reading the regular margins gave');
});
