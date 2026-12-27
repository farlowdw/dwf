/**
 * scripts/lib/print/proofScan.mjs: the look at every sheet of a printed PDF that the page's own checks cannot
 * give: how the sheets break. It works from positions only, never from pixels: the text pieces of each sheet and
 * the boxes it paints (proofPdf.mjs), and the PDF's outline. It reports
 *   blank sheets       nothing inside the text area
 *   early breaks       a sheet, not the last, whose text area is empty over its last third or more
 *   ink in the margins anything reaching past the text area's right side, or its left one (margin notes print
 *                      there on purpose; anything else did not mean to), between the top and bottom margins
 *   a thin last sheet  the last sheet holds less than a tenth of a text area
 *   stranded headings  an outline heading that is the last text of its sheet while its section went on to the next.
 *                      The outline says how high on its sheet a heading begins (`top`), and from there down the
 *                      sheet must hold the heading's own text and nothing else: a line further down that ends with
 *                      the same words, the heading's address on a card or a second heading of its name, is text
 *                      that follows it. Where the outline gives no top, the sheet's last line must read as the
 *                      heading. Only text is looked at: a heading with nothing but a picture under it on its sheet
 *                      is called stranded too. A heading followed at once by the next heading of its level or
 *                      higher is a run of headings (headingRuns), not a fault: a list of headings has to break
 *                      between two of them somewhere. Whether that next heading opens the next sheet is asked by
 *                      its place too: no line of that sheet stands above its top. Where the outline gives no top
 *                      it is looked for among the next sheet's first lines (NEXT_SHEET_LINES), and a heading whose
 *                      section is a line or two at the top of that sheet then counts as one of a run as well. A
 *                      page's last heading counts as stranded even when its section is empty and only what closes
 *                      the page (its references, say) went on: nothing in the PDF tells the two apart
 * It keeps no text: sheet numbers, shares and heading depths only.
 *
 * Text is read without the clips the sheet paints under, so text a box cuts off still counts as ink where it
 * would have been.
 *
 * Every reader takes the sheet margins the print was made with (proofSettings.mjs > sheetMargins, from the
 * print's options), and none has margins of its own to fall back on: a compact sheet's text area reaches further
 * up and down than a regular one's, and read with the regular margins its first and last lines went missing.
 *
 * HOW TO CHANGE IT
 *   The thresholds and the margins of each density: proofSettings.mjs. What a line is: placedLinesOf. When a
 *   heading is the last text of its sheet: endsSheet. When the next heading opens the next sheet: opensSheet. When
 *   a line reads as a heading: sameHeading, and how much may stand in front of the heading's words there:
 *   MAX_MARK_CHARS (proofSettings.mjs).
 */

import {
  COLUMN_SLACK_PT, EARLY_BREAK, LINE_TOLERANCE_PT, MARGIN_SLACK_PT, MAX_MARK_CHARS, MIN_HEADING_CHARS, NEXT_SHEET_LINES,
  PT_PER_IN, THIN_LAST,
} from './proofSettings.mjs';

/** A text piece's ink, from its baseline: descenders below it, capitals and ascenders above. */
const DESCENT = 0.25;
const ASCENT = 0.8;

/** A sheet darker than this grey (of 255) is a dark sheet. */
const DARK_GREY = 128;

/** The text area of a sheet, in points from its lower left: the sheet less `margins`, in inches (sheetMargins). */
export function textArea(sheet, margins) {
  return {
    left: margins.side * PT_PER_IN,
    right: sheet.width - margins.side * PT_PER_IN,
    bottom: margins.bottom * PT_PER_IN,
    top: sheet.height - margins.top * PT_PER_IN,
  };
}

/** The ink of a sheet's text pieces, as boxes. Spaces leave none. */
function textBoxes(items) {
  return items.filter((item) => item.str.trim() !== '').map((item) => ({
    x0: item.x, x1: item.x + item.width, y0: item.y - DESCENT * item.height, y1: item.y + ASCENT * item.height,
  }));
}

/** Rounded to `places` decimals. */
function round(value, places) {
  return Number(value.toFixed(places));
}

/**
 * How much of the text area a sheet uses, from the top down to its lowest ink, and what reaches into the side
 * margins: { used, emptyFoot, right, left }, the last two in points past the area's side, or null. `area` is the
 * sheet's textArea.
 */
export function sheetUse(sheet, area) {
  const boxes = [...textBoxes(sheet.items), ...sheet.boxes].filter((box) => box.y1 > area.bottom && box.y0 < area.top);
  const inColumns = boxes.filter((box) => box.x1 > area.left - COLUMN_SLACK_PT && box.x0 < area.right + COLUMN_SLACK_PT);
  const height = area.top - area.bottom;
  const lowest = inColumns.length === 0 ? null : Math.min(...inColumns.map((box) => Math.max(box.y0, area.bottom)));
  const past = (reach) => {
    const over = boxes.map(reach).filter((amount) => amount > MARGIN_SLACK_PT);
    return over.length === 0 ? null : round(Math.max(...over), 1);
  };
  return {
    used: lowest === null ? 0 : round((area.top - lowest) / height, 3),
    emptyFoot: lowest === null ? 1 : round((lowest - area.bottom) / height, 3),
    right: past((box) => box.x1 - area.right),
    left: past((box) => area.left - box.x0),
  };
}

/**
 * The lines of text inside a sheet's text area (`area`, its textArea), top first, each as { text, y }, `y` being its
 * baseline in points from the sheet's lower edge. Pieces whose baselines lie within LINE_TOLERANCE_PT of each other
 * are one line, read left to right. The running head and foot sit in the margins and are left out.
 */
export function placedLinesOf(sheet, area) {
  const pieces = sheet.items.filter((item) => item.str.trim() !== '' && item.y >= area.bottom && item.y <= area.top)
    .sort((a, b) => b.y - a.y || a.x - b.x);
  const lines = [];
  for (const piece of pieces) {
    const line = lines.at(-1);
    if (line !== undefined && Math.abs(line.y - piece.y) <= LINE_TOLERANCE_PT) line.pieces.push(piece);
    else lines.push({ y: piece.y, pieces: [piece] });
  }
  return lines.map((line) => ({ text: line.pieces.sort((a, b) => a.x - b.x).map((piece) => piece.str).join(' '), y: line.y }));
}

/** The same lines as text alone. */
export function linesOf(sheet, area) {
  return placedLinesOf(sheet, area).map((line) => line.text);
}

/**
 * A heading's or a line's letters, without spaces, case, soft hyphens, dashes, or the marks without a width that
 * a page's text can carry and a PDF's text may lack (the joiners, the word joiner, the byte order mark).
 */
function letters(text) {
  return text.toLowerCase().replace(/[\s\u00AD\u200B-\u200D\u2060\uFEFF\-\u2010\u2011\u2013\u2014]+/g, '');
}

/** A line without the section number a contents list or a numbered heading puts in front of it. */
function bareLine(line) {
  return letters(line.replace(/^\d+(?:\.\d+)*\s+/, ''));
}

/**
 * True when a line reads as the heading and nothing else: the same letters, the heading's last ones (a heading that
 * wrapped), or all of them after a few others, its number or a page mark (MAX_MARK_CHARS). A line that holds the
 * heading's letters twice is the heading with something after it, so the first place they stand has to end the line.
 */
export function sameHeading(title, line) {
  const heading = letters(title);
  if (heading === '' || line.length < MIN_HEADING_CHARS) return false;
  if (heading.endsWith(line)) return true;
  const before = line.indexOf(heading);
  return before >= 0 && before <= MAX_MARK_CHARS && before + heading.length === line.length;
}

/**
 * True when a heading is the last text of its sheet; `lines` are the sheet's, as placedLinesOf gives them. With its
 * top known, every line from there down is read, as one: the heading may wrap, and a page mark in the margin stands
 * beside its first line or a little above it. Without one, only the sheet's last line can be asked.
 */
function endsSheet(heading, lines) {
  const down = Number.isFinite(heading.top) ? lines.filter((line) => line.y <= heading.top + LINE_TOLERANCE_PT) : lines.slice(-1);
  return sameHeading(heading.title, bareLine(down.map((line) => line.text).join(' ')));
}

/**
 * True when `next`, the heading after one that ends sheet `before`, opens the sheet after it; `lines` are that
 * sheet's. With its top known it is asked by its place: no line of the sheet stands above it (a page mark in the
 * margin stands beside its first line or a little above it). Chrome can also put the entry of a heading that opens
 * a sheet at the foot of the sheet before: there it stands on `before` itself, under the heading that ends it.
 * Without a top, by its words: one of the sheet's first lines reads as it.
 */
function opensSheet(next, before, lines) {
  if (Number.isFinite(next.top)) {
    return next.sheet === before || (next.sheet === before + 1 && lines.every((line) => line.y <= next.top + LINE_TOLERANCE_PT));
  }
  return next.sheet === before + 1 && lines.slice(0, NEXT_SHEET_LINES).some((line) => sameHeading(next.title, bareLine(line.text)));
}

/** Stranded headings and runs of headings, from the outline and each sheet's lines (placedLinesOf). */
function strandedHeadings(outline, lines) {
  const stranded = [];
  let runs = 0;
  for (const [index, heading] of outline.entries()) {
    const sheetLines = heading.sheet === null ? undefined : lines[heading.sheet - 1];
    if (!heading.title || heading.sheet >= lines.length || sheetLines === undefined || sheetLines.length === 0) continue;
    if (!endsSheet(heading, sheetLines)) continue;
    const next = outline[index + 1];
    const opensNext = next !== undefined && next.depth <= heading.depth && opensSheet(next, heading.sheet, lines[heading.sheet] ?? []);
    if (opensNext) runs += 1;
    else stranded.push({ sheet: heading.sheet, depth: heading.depth });
  }
  return { stranded, runs };
}

/**
 * The scans of one PDF: `pages` as proofPdf.mjs reads them, `outline` as [{ depth, title, sheet, top }], `margins`
 * the sheet margins it was printed with (sheetMargins).
 */
export function scanSheets(pages, outline, margins) {
  const areas = pages.map((sheet) => textArea(sheet, margins));
  const uses = pages.map((sheet, index) => sheetUse(sheet, areas[index]));
  const lines = pages.map((sheet, index) => placedLinesOf(sheet, areas[index]));
  const last = uses.length - 1;
  const { stranded, runs } = strandedHeadings(outline, lines);
  const marginInk = uses.flatMap((use, index) => [
    ...(use.right === null ? [] : [{ sheet: index + 1, side: 'right', pt: use.right }]),
    ...(use.left === null ? [] : [{ sheet: index + 1, side: 'left', pt: use.left }]),
  ]);
  return {
    headings: outline.length,
    darkSheets: pages.filter((sheet) => sheet.grey < DARK_GREY).length,
    blankSheets: uses.flatMap((use, index) => (use.used === 0 ? [index + 1] : [])),
    earlyBreaks: uses.flatMap((use, index) => (index < last && use.used > 0 && use.emptyFoot >= EARLY_BREAK ? [{ sheet: index + 1, empty: use.emptyFoot }] : [])),
    marginInk,
    thinLast: uses.length > 1 && uses[last].used < THIN_LAST,
    lastUsed: last >= 0 ? uses[last].used : null,
    stranded,
    headingRuns: runs,
  };
}

/**
 * The text of every sheet inside its text area, in the order each sheet draws it, for the coverage check. `margins`
 * are the sheet margins the PDF was printed with (sheetMargins).
 */
export function paperText(pages, margins) {
  return pages.map((sheet) => {
    const area = textArea(sheet, margins);
    return sheet.items.filter((item) => item.y >= area.bottom && item.y <= area.top).map((item) => item.str).join('');
  }).join('\n');
}
