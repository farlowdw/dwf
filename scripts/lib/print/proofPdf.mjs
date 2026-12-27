/**
 * scripts/lib/print/proofPdf.mjs: reads a PDF that Chrome printed, in Node, without drawing it. With the site's
 * pdfjs-dist (its legacy build, which runs in Node, and no canvas) it reads every sheet's text with positions,
 * the boxes every sheet paints (from the operator list: paths, pictures, shadings, under their transform and
 * clip, and only where their colour differs from the sheet's), the named destinations Chrome writes for every
 * id, and the outline. With no pdfjs-dist, sheetCountFromBytes still reads the sheet count from the PDF's page
 * tree, and the run says what it could not judge.
 *
 * pdfjs-dist tries the canvas package on loading, to draw: nothing is drawn here, so its two warnings about
 * that are dropped (quietly). Anything else it prints passes through.
 *
 * HOW TO CHANGE IT
 *   What counts as ink, the tolerance of a sheet's own colour: proofSettings.mjs. A painting operator that
 *   is not read yet: its case in paintedBoxes, with a line in proofPdf.test.mjs.
 */

import { createRequire } from 'node:module';
import path from 'node:path';
import { INK_GREY_STEP, PT_PER_IN, PX_PER_IN, SHEET_FILL_SHARE, SHRINK_EPSILON } from './proofSettings.mjs';

/** Chrome writes a page at this many points to a CSS px: a text drawn at any other scale was shrunk or zoomed. */
const PT_PER_PX = PT_PER_IN / PX_PER_IN;

/** The two lines pdfjs-dist prints when it finds no working canvas package. The proof draws nothing. */
const CANVAS_WARNING = /^Warning: Cannot polyfill `(?:DOMMatrix|Path2D)`/;

/** Runs `load` with pdfjs-dist's canvas warnings left out of the output. */
function quietly(load) {
  const log = console.log;
  console.log = (...parts) => {
    if (!CANVAS_WARNING.test(String(parts[0]))) log(...parts);
  };
  try {
    return load();
  } finally {
    console.log = log;
  }
}

/** pdfjs-dist from a folder's node_modules: { pdfjs, version }, or null when the folder has none. */
export function loadPdfjs(folder) {
  const load = createRequire(path.join(folder, 'package.json'));
  try {
    load.resolve('pdfjs-dist/legacy/build/pdf.js');
  } catch {
    return null;
  }
  const { version } = load('pdfjs-dist/package.json');
  return { pdfjs: quietly(() => load('pdfjs-dist/legacy/build/pdf.js')), version };
}

/**
 * The sheet count from the PDF's own page tree, with no library: the largest /Count of a /Type /Pages dictionary,
 * which is the root's. Null when none is readable, as in a PDF that keeps its objects in compressed streams.
 */
export function sheetCountFromBytes(bytes) {
  const text = Buffer.from(bytes).toString('latin1');
  let count = null;
  for (const [dictionary] of text.matchAll(/<<(?:(?!<<|>>)[\s\S])*?\/Type\s*\/Pages\b(?:(?!<<|>>)[\s\S])*?>>/g)) {
    const found = dictionary.match(/\/Count\s+(\d+)/);
    if (found) count = Math.max(count ?? 0, Number(found[1]));
  }
  return count;
}

/** m1 after m2, as PDF matrices [a b c d e f]. */
function multiply(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1], m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3], m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4], m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

/** The box, in sheet points, that a box [x0, x1, y0, y1] of user space covers under the matrix. */
function boxUnder(m, [x0, x1, y0, y1]) {
  const xs = [];
  const ys = [];
  for (const [x, y] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]]) {
    xs.push(m[0] * x + m[2] * y + m[4]);
    ys.push(m[1] * x + m[3] * y + m[5]);
  }
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
}

/** The values a cubic Bézier takes along one axis at its ends and where it turns: its extremes are among them. */
function cubicExtremes(p0, p1, p2, p3) {
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = p1 - p0;
  let turns = [];
  if (Math.abs(a) > 1e-12) {
    const discriminant = b * b - 4 * a * c;
    if (discriminant >= 0) turns = [(-b + Math.sqrt(discriminant)) / (2 * a), (-b - Math.sqrt(discriminant)) / (2 * a)];
  } else if (Math.abs(b) > 1e-12) {
    turns = [-c / b];
  }
  const at = (t) => (1 - t) ** 3 * p0 + 3 * (1 - t) ** 2 * t * p1 + 3 * (1 - t) * t ** 2 * p2 + t ** 3 * p3;
  return [p0, p3, ...turns.filter((t) => t > 0 && t < 1).map(at)];
}

/**
 * The box [minX, maxX, minY, maxY] of a path in its own space, null for an empty one. pdfjs's own box of a path
 * leaves its curves out (only moves, lines and rectangles count), so a circle or a pie slice would be read as far
 * smaller than it is; here each curve counts to its true extremes.
 */
export function pathBox(pathOps, coords, ops) {
  let [minX, maxX, minY, maxY] = [Infinity, -Infinity, Infinity, -Infinity];
  let x = 0;
  let y = 0;
  let start = [0, 0];
  let next = 0;
  const take = (count) => {
    next += count;
    return coords.slice(next - count, next);
  };
  const add = (xs, ys) => {
    for (const value of xs) [minX, maxX] = [Math.min(minX, value), Math.max(maxX, value)];
    for (const value of ys) [minY, maxY] = [Math.min(minY, value), Math.max(maxY, value)];
  };
  const curve = (x1, y1, x2, y2, x3, y3) => {
    add(cubicExtremes(x, x1, x2, x3), cubicExtremes(y, y1, y2, y3));
    [x, y] = [x3, y3];
  };
  for (const op of pathOps) {
    if (op === ops.moveTo || op === ops.lineTo) {
      [x, y] = take(2);
      if (op === ops.moveTo) start = [x, y];
      add([x], [y]);
    } else if (op === ops.curveTo) {
      curve(...take(6));
    } else if (op === ops.curveTo2) {
      const [x2, y2, x3, y3] = take(4);
      curve(x, y, x2, y2, x3, y3);
    } else if (op === ops.curveTo3) {
      const [x1, y1, x3, y3] = take(4);
      curve(x1, y1, x3, y3, x3, y3);
    } else if (op === ops.rectangle) {
      const [left, bottom, width, height] = take(4);
      add([left, left + width], [bottom, bottom + height]);
      [x, y] = [left, bottom];
      start = [x, y];
    } else if (op === ops.closePath) {
      [x, y] = start;
    }
  }
  return minX === Infinity ? null : [minX, maxX, minY, maxY];
}

/** How much a matrix scales an area, as a length. */
function scaleOf(m) {
  return Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
}

/** A clip that shows nothing: whatever is painted under it is hidden. */
const NOWHERE = Object.freeze({ x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity });

/** The common part of two boxes, null for none; a missing clip is the whole sheet. */
function intersect(box, clip) {
  if (box === null) return null;
  if (clip === null) return box;
  const common = { x0: Math.max(box.x0, clip.x0), x1: Math.min(box.x1, clip.x1), y0: Math.max(box.y0, clip.y0), y1: Math.min(box.y1, clip.y1) };
  return common.x0 <= common.x1 && common.y0 <= common.y1 ? common : null;
}

function areaOf(box) {
  return (box.x1 - box.x0) * (box.y1 - box.y0);
}

/** The grey (0 black, 255 white) of an RGB colour of 0 to 255, as a scanner's grey channel weighs it. */
export function greyOf([red, green, blue]) {
  return 0.299 * red + 0.587 * green + 0.114 * blue;
}

/**
 * What a sheet paints that is not text, from its operator list: { boxes, grey, textScale }. `boxes` are the
 * painted boxes, in points from the sheet's lower left, that differ from the sheet's own colour: a fill over the
 * whole sheet is the sheet's colour (`grey`), not ink, and so is anything painted before it, which it covers.
 * Pictures, shadings and pattern fills always count. `textScale` is the scale most of the sheet's text is drawn
 * at, in points per user unit of the page's content. `ops` maps operator names to numbers (pdfjs's OPS).
 */
export function paintedBoxes(fnArray, argsArray, ops, sheet) {
  const name = Object.fromEntries(Object.entries(ops).map(([key, value]) => [value, key]));
  const whole = sheet.width * sheet.height;
  let state = { ctm: [1, 0, 0, 1, 0, 0], clip: null, fill: { grey: 0, alpha: 1, pattern: false }, stroke: { grey: 0, alpha: 1, pattern: false }, lineWidth: 1 };
  const saved = [];
  const copy = () => ({ ...state, fill: { ...state.fill }, stroke: { ...state.stroke } });
  let shape = null;
  let clipNext = false;
  let sheetGrey = 255;
  let sheetAt = -1;
  const painted = [];
  const scales = new Map();
  /** Keeps what a painting shows through the clip; returns it, or null when the clip hides it all. */
  const paint = (box, colour, always = false) => {
    const shown = intersect(box, state.clip);
    if (shown !== null) painted.push({ ...shown, grey: colour.grey, alpha: colour.alpha, always: always || colour.pattern });
    return shown;
  };
  const paintPath = (filled, stroked) => {
    if (shape !== null && filled) {
      const shown = paint(shape, state.fill);
      if (shown !== null && !state.fill.pattern && areaOf(shown) >= SHEET_FILL_SHARE * whole) {
        sheetGrey = state.fill.alpha * state.fill.grey + (1 - state.fill.alpha) * sheetGrey;
        sheetAt = painted.length - 1;
      }
    }
    if (shape !== null && stroked) {
      const half = (state.lineWidth * scaleOf(state.ctm)) / 2;
      paint({ x0: shape.x0 - half, x1: shape.x1 + half, y0: shape.y0 - half, y1: shape.y1 + half }, state.stroke);
    }
    if (clipNext && shape !== null) state.clip = intersect(shape, state.clip) ?? NOWHERE;
    clipNext = false;
    shape = null;
  };
  for (let index = 0; index < fnArray.length; index += 1) {
    const args = argsArray[index];
    switch (name[fnArray[index]]) {
      case 'save': case 'beginGroup': saved.push(copy()); break;
      case 'restore': case 'endGroup': state = saved.pop() ?? state; break;
      case 'transform': state.ctm = multiply(state.ctm, args); break;
      case 'paintFormXObjectBegin': {
        saved.push(copy());
        if (Array.isArray(args[0])) state.ctm = multiply(state.ctm, args[0]);
        if (Array.isArray(args[1])) {
          const [x0, y0, x1, y1] = args[1];
          state.clip = intersect(boxUnder(state.ctm, [x0, x1, y0, y1]), state.clip) ?? NOWHERE;
        }
        break;
      }
      case 'paintFormXObjectEnd': state = saved.pop() ?? state; break;
      case 'setFillRGBColor': state.fill = { ...state.fill, grey: greyOf(args), pattern: false }; break;
      case 'setStrokeRGBColor': state.stroke = { ...state.stroke, grey: greyOf(args), pattern: false }; break;
      case 'setFillColorN': state.fill = { ...state.fill, pattern: true }; break;
      case 'setStrokeColorN': state.stroke = { ...state.stroke, pattern: true }; break;
      case 'setLineWidth': state.lineWidth = args[0]; break;
      case 'setGState':
        for (const [key, value] of args[0]) {
          if (key === 'ca') state.fill = { ...state.fill, alpha: value };
          if (key === 'CA') state.stroke = { ...state.stroke, alpha: value };
          if (key === 'LW') state.lineWidth = value;
        }
        break;
      case 'constructPath': {
        const box = pathBox(args[0], args[1], ops);
        shape = box === null ? null : boxUnder(state.ctm, box);
        break;
      }
      case 'clip': case 'eoClip': clipNext = true; break;
      case 'fill': case 'eoFill': paintPath(true, false); break;
      case 'stroke': case 'closeStroke': paintPath(false, true); break;
      case 'fillStroke': case 'eoFillStroke': case 'closeFillStroke': case 'closeEOFillStroke': paintPath(true, true); break;
      case 'endPath': paintPath(false, false); break;
      case 'paintImageXObject': case 'paintInlineImageXObject': case 'paintImageMaskXObject': case 'paintImageXObjectRepeat':
      case 'paintImageMaskXObjectRepeat': case 'paintImageMaskXObjectGroup': case 'paintSolidColorImageMask':
        paint(boxUnder(state.ctm, [0, 1, 0, 1]), state.fill, true);
        break;
      case 'shadingFill': paint(state.clip ?? { x0: 0, x1: sheet.width, y0: 0, y1: sheet.height }, state.fill, true); break;
      case 'showText': case 'showSpacedText': case 'nextLineShowText': case 'nextLineSetSpacingShowText': {
        const scale = Number(scaleOf(state.ctm).toFixed(4));
        scales.set(scale, (scales.get(scale) ?? 0) + 1);
        break;
      }
      default: break;
    }
  }
  const isInk = (box) => box.always || Math.abs(box.alpha * box.grey + (1 - box.alpha) * sheetGrey - sheetGrey) > INK_GREY_STEP;
  const boxes = painted.filter((box, index) => index > sheetAt && isInk(box)).map(({ x0, x1, y0, y1 }) => ({ x0, x1, y0, y1 }));
  const textScale = [...scales.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { boxes, grey: Math.round(sheetGrey), textScale };
}

/** How much Chrome shrank a print, from the scale its text is drawn at, or null when it did not. */
export function shrinkOfScale(textScale) {
  if (textScale === null) return null;
  const shrink = PT_PER_PX / textScale;
  return shrink > 1 + SHRINK_EPSILON ? Number(shrink.toFixed(4)) : null;
}

/**
 * A destination's name as the page wrote the id. pdfjs gives a PDF name as bytes, one character each; Chrome
 * writes an id that is not plain ASCII percent-encoded ("big-%CE%B8"). Both forms of such an id are kept.
 */
export function idsOfName(raw) {
  const text = /[\u0080-ÿ]/.test(raw) ? Buffer.from(raw, 'latin1').toString('utf8') : raw;
  if (!text.includes('%')) return [text];
  try {
    const plain = decodeURIComponent(text);
    return plain === text ? [text] : [text, plain];
  } catch {
    return [text];
  }
}

/** "num gen" of a PDF object reference, to look a sheet up by. */
function refKey(ref) {
  return ref && typeof ref === 'object' && Number.isInteger(ref.num) ? `${ref.num} ${ref.gen}` : null;
}

/**
 * The outline as [{ depth, title, sheet, top }] in reading order; `sheetOfDest` gives a destination's sheet. `top`
 * is how high on its sheet the entry's heading begins, in points from the sheet's lower edge as a text piece's y
 * is. It is read from the kind of destination Chrome writes, [sheet, XYZ, left, top, zoom], and is null for any
 * other kind, for one with no height in it, and for an entry with no sheet. Chrome points an entry at the top of
 * what the heading paints: the rule or the box it has, else its tallest letter, about 0.7 of the font size over its
 * first baseline.
 */
async function flatOutline(doc, sheetOfDest) {
  const flat = [];
  const topOf = async (dest, sheet) => {
    if (sheet === null || dest[1]?.name !== 'XYZ' || !Number.isFinite(dest[3])) return null;
    const page = await doc.getPage(sheet);
    return dest[3] - page.view[1];
  };
  const walk = async (items, depth) => {
    for (const item of items ?? []) {
      const dest = typeof item.dest === 'string' ? await doc.getDestination(item.dest) : item.dest;
      const sheet = sheetOfDest(dest);
      flat.push({ depth, title: item.title ?? '', sheet, top: await topOf(dest, sheet) });
      await walk(item.items, depth + 1);
    }
  };
  await walk(await doc.getOutline(), 0);
  return flat;
}

/** A sheet's text as pdfjs lays it out: its pieces in the order drawn, with the line ends pdfjs finds. */
function laidOutText(items) {
  return items.map((item) => `${item.str ?? ''}${item.hasEOL ? '\n' : ''}`).join('');
}

/** The address of every link annotation on a sheet, as written (a link inside the PDF has none). */
async function linkAddresses(page) {
  const annotations = await page.getAnnotations();
  return annotations.filter((note) => note.subtype === 'Link').map((note) => note.unsafeUrl ?? note.url).filter((url) => typeof url === 'string');
}

/**
 * Everything the proof reads from one PDF: { sheets, size, sheetOf, outline, pages }. `sheetOf` maps a heading id
 * to the sheet (from 1) its named destination is on. Each of `pages` is { width, height, items, boxes, grey,
 * textScale }, `items` being its text pieces in the order the sheet draws them: { str, x, y, width, height } in
 * points from the sheet's lower left, y at the baseline.
 * Two choices for other readers (shared:print-pdfs): `ink: false` leaves the operator list out, the slow part, so
 * a sheet has no boxes, grey or textScale; `words: true` adds what a word check reads, each sheet's `text` as
 * pdfjs lays it out and its `links` (the address of every link), and the document's `title`.
 */
export async function readPdf(pdfjs, bytes, { ink = true, words = false } = {}) {
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0,
  }).promise;
  try {
    const pages = [];
    const sheetByRef = new Map();
    for (let number = 1; number <= doc.numPages; number += 1) {
      const page = await doc.getPage(number);
      sheetByRef.set(refKey(page.ref), number);
      const [left, bottom, right, top] = page.view;
      const sheet = { width: right - left, height: top - bottom };
      const text = await page.getTextContent();
      const items = text.items.filter((item) => typeof item.str === 'string' && item.str !== '')
        .map((item) => ({ str: item.str, x: item.transform[4] - left, y: item.transform[5] - bottom, width: item.width, height: item.height }));
      const list = ink ? await page.getOperatorList() : null;
      const painted = list === null ? {} : paintedBoxes(list.fnArray, list.argsArray, pdfjs.OPS, sheet);
      const read = words ? { text: laidOutText(text.items), links: await linkAddresses(page) } : {};
      pages.push({ ...sheet, items, ...painted, ...read });
      page.cleanup();
    }
    const sheetOfDest = (dest) => (Array.isArray(dest) ? sheetByRef.get(refKey(dest[0])) ?? null : null);
    const sheetOf = new Map();
    for (const [raw, dest] of Object.entries(await doc.getDestinations())) {
      const sheet = sheetOfDest(dest);
      if (sheet !== null) for (const id of idsOfName(raw)) if (!sheetOf.has(id)) sheetOf.set(id, sheet);
    }
    const outline = await flatOutline(doc, sheetOfDest);
    const titled = words ? { title: (await doc.getMetadata()).info?.Title ?? null } : {};
    return { sheets: doc.numPages, size: pages[0] ? [pages[0].width, pages[0].height] : null, sheetOf, outline, pages, ...titled };
  } finally {
    await doc.destroy();
  }
}
