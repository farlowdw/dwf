/**
 * scripts/__tests__/proofPdf.test.mjs: how `shared:print-proof` reads a PDF. The sheet count from the page tree,
 * the names of destinations, and the painted boxes of a sheet need no library and are tested on hand-made input.
 * readPdf is tested on small PDFs written here (pdfOf), with the pdfjs-dist the site has; on a site without it
 * those tests are skipped, with the reason.
 *
 * HOW TO CHANGE IT
 *   A new painting operator in paintedBoxes gets a case here, in the operator names of OPS. A new thing readPdf
 *   reads gets a piece in TWO_SHEETS.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  greyOf, idsOfName, loadPdfjs, paintedBoxes, pathBox, readPdf, sheetCountFromBytes, shrinkOfScale,
} from '../lib/print/proofPdf.mjs';

const TESTS_FOLDER = path.dirname(fileURLToPath(import.meta.url));
const PDFJS = loadPdfjs(TESTS_FOLDER);
const NEEDS_PDFJS = { skip: PDFJS === null && 'pdfjs-dist is not installed in this site' };

const LETTER = { width: 612, height: 792 };

/** Operator numbers of this test's own; paintedBoxes reads them by name, as it does pdfjs's OPS. */
const OPS = Object.fromEntries([
  'save', 'restore', 'transform', 'constructPath', 'fill', 'stroke', 'endPath', 'clip', 'setFillRGBColor', 'setStrokeRGBColor',
  'setLineWidth', 'setGState', 'paintImageXObject', 'paintFormXObjectBegin', 'paintFormXObjectEnd', 'showText',
  'moveTo', 'lineTo', 'curveTo', 'curveTo2', 'curveTo3', 'closePath', 'rectangle',
].map((name, index) => [name, index + 1]));

/** An operator list from [name, args] pairs. */
function list(...steps) {
  return { fnArray: steps.map(([name]) => OPS[name]), argsArray: steps.map(([, args]) => args ?? null) };
}

/** A path as pdfjs gives it: its operators and their arguments, from [name, ...numbers] pieces. */
function pathOp(...pieces) {
  return ['constructPath', [pieces.map(([name]) => OPS[name]), pieces.flatMap(([, ...numbers]) => numbers), null]];
}

function rect(x, y, width, height) {
  return pathOp(['rectangle', x, y, width, height]);
}

/** The part of a Bézier circle of radius 1 around (0, 0) between two of its four quarter points, counterclockwise. */
const KAPPA = 0.5523;
const QUARTERS = [
  ['curveTo', 1, KAPPA, KAPPA, 1, 0, 1], ['curveTo', -KAPPA, 1, -1, KAPPA, -1, 0],
  ['curveTo', -1, -KAPPA, -KAPPA, -1, 0, -1], ['curveTo', KAPPA, -1, 1, -KAPPA, 1, 0],
];

function boxesOf(steps) {
  return paintedBoxes(steps.fnArray, steps.argsArray, OPS, LETTER);
}

/** A PDF of numbered objects, with a correct cross-reference table. */
function pdfOf(objects) {
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, index) => {
    const offset = Buffer.byteLength(out, 'latin1');
    out += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

function stream(content) {
  return `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`;
}

/**
 * Two Letter sheets. The first: a line of text and a red box in the left margin. The second: filled dark, with
 * text. Named destinations: "intro" on the first, "big-θ" on the second (written percent-encoded, as Chrome
 * writes an id that is not ASCII). The outline: one item by name, one by an explicit destination.
 */
const TWO_SHEETS = pdfOf([
  '<< /Type /Catalog /Pages 2 0 R /Dests 6 0 R /Outlines 7 0 R >>',
  '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 10 0 R >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 11 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /intro [3 0 R /XYZ 0 792 0] /big-#25CE#25B8 [4 0 R /XYZ 0 700 0] >>',
  '<< /Type /Outlines /First 8 0 R /Last 9 0 R /Count 2 >>',
  '<< /Title (Intro) /Parent 7 0 R /Next 9 0 R /Dest /intro >>',
  '<< /Title (Big theta) /Parent 7 0 R /Prev 8 0 R /Dest [4 0 R /XYZ 0 700 0] >>',
  stream('BT /F1 12 Tf 1 0 0 1 72 700 Tm (Hello sheet one) Tj ET 0.9 0.1 0.1 rg 20 400 30 30 re f'),
  stream('0.1 0.1 0.1 rg 0 0 612 792 re f 0.12 0.12 0.12 rg 100 100 50 50 re f BT /F1 12 Tf 1 0 0 1 72 600 Tm (Second) Tj ET'),
]);

test('sheetCountFromBytes reads the root of the page tree, and null when there is none to read', () => {
  assert.equal(sheetCountFromBytes(TWO_SHEETS), 2);
  const nested = Buffer.from('1 0 obj << /Type /Pages /Kids [2 0 R 3 0 R] /Count 5 >> endobj 2 0 obj << /Type /Pages /Parent 1 0 R /Count 4 >> endobj');
  assert.equal(sheetCountFromBytes(nested), 5);
  assert.equal(sheetCountFromBytes(Buffer.from('%PDF-1.7\n1 0 obj << /Type /ObjStm /N 9 >> endobj')), null);
});

test('idsOfName gives back the id a page wrote, plain and percent-encoded', () => {
  assert.deepEqual(idsOfName('intro'), ['intro']);
  assert.deepEqual(idsOfName('big-%CE%B8'), ['big-%CE%B8', 'big-θ']);
  assert.deepEqual(idsOfName(Buffer.from('café', 'utf8').toString('latin1')), ['café']);
  assert.deepEqual(idsOfName('100%'), ['100%']);
});

test('greyOf weighs red, green and blue as a scanner does', () => {
  assert.equal(greyOf([255, 255, 255]), 255);
  assert.equal(Math.round(greyOf([255, 0, 0])), 76);
});

test('paintedBoxes: a fill over the sheet sets its colour and hides what was painted before it', () => {
  const found = boxesOf(list(
    ['setFillRGBColor', [255, 0, 0]], rect(10, 10, 20, 20), ['fill'],
    ['setFillRGBColor', [30, 30, 30]], rect(0, 0, 612, 792), ['fill'],
    ['setFillRGBColor', [34, 34, 34]], rect(100, 100, 50, 50), ['fill'],
    ['setFillRGBColor', [230, 230, 230]], rect(200, 200, 10, 10), ['fill'],
  ));
  assert.equal(found.grey, 30);
  assert.deepEqual(found.boxes, [{ x0: 200, x1: 210, y0: 200, y1: 210 }]);
});

test('paintedBoxes: a clip cuts what is painted under it, and restore ends it', () => {
  const found = boxesOf(list(
    ['save'], rect(0, 0, 100, 100), ['clip'], ['endPath'],
    ['setFillRGBColor', [0, 0, 0]], rect(50, 50, 100, 100), ['fill'],
    ['restore'], rect(300, 300, 10, 10), ['fill'],
  ));
  assert.deepEqual(found.boxes, [{ x0: 50, x1: 100, y0: 50, y1: 100 }, { x0: 300, x1: 310, y0: 300, y1: 310 }]);
});

test('paintedBoxes: transforms, form boxes, strokes, pictures and faint fills', () => {
  const found = boxesOf(list(
    ['transform', [2, 0, 0, 2, 10, 10]], rect(0, 0, 5, 5), ['fill'],
    ['setLineWidth', [2]], rect(10, 10, 5, 0), ['stroke'],
    ['paintFormXObjectBegin', [[1, 0, 0, 1, 100, 0], [0, 0, 10, 10]]], rect(0, 0, 50, 50), ['fill'], ['paintFormXObjectEnd'],
    ['paintImageXObject', ['img']],
    ['setGState', [[['ca', 0.05]]]], rect(0, 0, 50, 50), ['fill'],
  ));
  assert.deepEqual(found.boxes, [
    { x0: 10, x1: 20, y0: 10, y1: 20 },
    { x0: 28, x1: 42, y0: 28, y1: 32 },
    { x0: 210, x1: 230, y0: 10, y1: 30 },
    { x0: 10, x1: 12, y0: 10, y1: 12 },
  ]);
});

test('pathBox counts a curve to its true extremes, which pdfjs\'s own box of a path leaves out', () => {
  const round = (box) => box.map((value) => Math.round(value * 1000) / 1000);
  assert.deepEqual(round(pathBox([OPS.moveTo, ...QUARTERS.map(() => OPS.curveTo)], [1, 0, ...QUARTERS.flatMap(([, ...n]) => n)], OPS)), [-1, 1, -1, 1]);
  const slice = pathOp(['moveTo', 0, 0], ['lineTo', -1, 0], QUARTERS[2], QUARTERS[3], ['closePath']);
  assert.deepEqual(round(pathBox(slice[1][0], slice[1][1], OPS)), [-1, 1, -1, 0]);
  const tilted = pathBox([OPS.moveTo, OPS.curveTo], [0, 0, 0, -1, 1, -1, 1, 0], OPS);
  assert.deepEqual(round(tilted), [0, 1, -0.75, 0]);
  assert.deepEqual(pathBox([OPS.moveTo, OPS.curveTo2], [0, 0, 2, 2, 2, 0], OPS).map((value) => Math.round(value * 100) / 100), [0, 2, 0, 0.89]);
  assert.equal(pathBox([], [], OPS), null);
});

test('paintedBoxes reads a painted circle whole', () => {
  const found = boxesOf(list(['transform', [10, 0, 0, 10, 100, 100]], pathOp(['moveTo', 1, 0], ...QUARTERS), ['fill']));
  assert.deepEqual(found.boxes.map((box) => Object.values(box).map(Math.round)), [[90, 110, 90, 110]]);
});

test('paintedBoxes reads the scale most text is drawn at, and shrinkOfScale what it means', () => {
  const found = boxesOf(list(['transform', [0.6, 0, 0, 0.6, 0, 0]], ['showText', [[]]], ['showText', [[]]]));
  assert.equal(found.textScale, 0.6);
  assert.equal(shrinkOfScale(0.6), 1.25);
  assert.equal(shrinkOfScale(0.75), null);
  assert.equal(shrinkOfScale(null), null);
});

test('loadPdfjs is null for a folder with no pdfjs-dist', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'shared-print-proof-'));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  assert.equal(loadPdfjs(folder), null);
});

test('readPdf reads sheets, text, boxes, destinations and the outline', NEEDS_PDFJS, async () => {
  const read = await readPdf(PDFJS.pdfjs, TWO_SHEETS);
  assert.equal(read.sheets, 2);
  assert.deepEqual(read.size, [612, 792]);
  assert.deepEqual([...read.sheetOf.entries()], [['intro', 1], ['big-%CE%B8', 2], ['big-θ', 2]]);
  assert.deepEqual(read.outline, [{ depth: 0, title: 'Intro', sheet: 1, top: 792 }, { depth: 0, title: 'Big theta', sheet: 2, top: 700 }]);
  const [first, second] = read.pages;
  assert.deepEqual(first.items.map(({ str, x, y }) => ({ str, x, y })), [{ str: 'Hello sheet one', x: 72, y: 700 }]);
  assert.deepEqual(first.boxes, [{ x0: 20, x1: 50, y0: 400, y1: 430 }]);
  assert.equal(first.grey, 255);
  assert.equal(first.textScale, 1);
  assert.ok(second.grey < 128, `the second sheet is dark, grey ${second.grey}`);
  assert.deepEqual(second.boxes, []);
});

test('readPdf gives an outline entry its height over the sheet\'s lower edge, as text has its own, and null where it names none', NEEDS_PDFJS, async () => {
  // Two sheets, their lower edges at 100 and at 50, and an entry of each kind: a height on each of them, the whole
  // sheet, a box (its second number up the sheet is the box's foot), no height, no place.
  const places = ['[3 0 R /XYZ 0 800 0]', '[6 0 R /XYZ 0 800 0]', '[3 0 R /Fit]', '[3 0 R /FitR 0 200 300 400]', '[3 0 R /XYZ null null null]', '/nowhere'];
  const read = await readPdf(PDFJS.pdfjs, pdfOf([
    '<< /Type /Catalog /Pages 2 0 R /Outlines 7 0 R >>',
    '<< /Type /Pages /Kids [3 0 R 6 0 R] /Count 2 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 100 612 892] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    stream('BT /F1 12 Tf 1 0 0 1 72 791 Tm (A heading) Tj ET'),
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 50 612 842] >>',
    `<< /Type /Outlines /First 8 0 R /Last ${7 + places.length} 0 R /Count ${places.length} >>`,
    ...places.map((place, index) => `<< /Title (A heading) /Parent 7 0 R ${index === places.length - 1 ? '' : `/Next ${9 + index} 0 R `}/Dest ${place} >>`),
  ]));
  assert.deepEqual(read.outline.map(({ sheet, top }) => [sheet, top]), [[1, 700], [2, 750], [1, null], [1, null], [1, null], [null, null]]);
  assert.equal(read.pages[0].items[0].y, 691);
});

test('readPdf gives an outline entry that stands inside another right after it, one level deeper', NEEDS_PDFJS, async () => {
  const read = await readPdf(PDFJS.pdfjs, pdfOf([
    '<< /Type /Catalog /Pages 2 0 R /Outlines 4 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>',
    '<< /Type /Outlines /First 5 0 R /Last 7 0 R /Count 3 >>',
    '<< /Title (One) /Parent 4 0 R /Next 7 0 R /First 6 0 R /Last 6 0 R /Count 1 /Dest [3 0 R /XYZ 0 700 0] >>',
    '<< /Title (Inside one) /Parent 5 0 R /Dest [3 0 R /XYZ 0 600 0] >>',
    '<< /Title (Two) /Parent 4 0 R /Prev 5 0 R /Dest [3 0 R /XYZ 0 500 0] >>',
  ]));
  assert.deepEqual(read.outline.map(({ title, depth }) => [title, depth]), [['One', 0], ['Inside one', 1], ['Two', 0]]);
});
