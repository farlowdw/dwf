/**
 * scripts/lib/print/proofSettings.mjs: every number `shared:print-proof` works with, in one place: the
 * papers and margins it prints with, the edition's sheet margins its scans read, its time limits, and the
 * thresholds of its checks and scans.
 *
 * HOW TO CHANGE IT
 *   Change a number here; nothing else spells one. SHEET_MARGINS_IN must match the sheet margins the
 *   edition prints with, density by density: the stylesheet's --pe-margin-* tokens in
 *   shared/css/print/_tokens.scss, which the engine writes into its @page rule. The text check and the scans
 *   find a print's text area from them, through sheetMargins, and __tests__/proofSettings.test.mjs fails when
 *   the two differ. A new density is a line in SHEET_MARGINS_IN (the test fails until it has one). A new check
 *   that can fail a run gets a name in CHECKS and a line in proofJudge.mjs > missedChecks.
 */

/** The papers a proof prints on, as Chrome's print dialog names them: A4 as the dialog gives it, in whole points. */
export const PAPERS = Object.freeze({
  letter: Object.freeze({ widthIn: 8.5, heightIn: 11 }),
  a4: Object.freeze({ widthIn: 8.27, heightIn: 11.69 }),
});

/** The tones and presets a proof prints when none are named. */
export const TONES = Object.freeze(['light', 'dark']);
export const DEFAULT_PRESETS = Object.freeze(['screen', 'complete']);

/**
 * How the paper is chosen. `on`: the edition pins its paper (its own `pin` option) and Chrome prefers the page's
 * CSS size, so the sheet is the edition's. `off`: the paper is given to the PDF call and the pin is off, the way
 * the prototype's baseline numbers were made.
 */
export const PIN_MODES = Object.freeze(['on', 'off']);

/** The PDF call's own margins: Chrome's dialog default. The edition's @page margins win over them. */
export const PDF_MARGIN_IN = 0.4;

/**
 * The edition's sheet margins, in inches, for each of its densities: the text area is what they leave. They are
 * the stylesheet's tokens --pe-margin-top, -side and -bottom (the first rule of _tokens.scss, and the compact rule
 * over it). The density is the one option that moves them. The paper, the pin and a landscape sheet change the
 * sheet itself, which the scans read from each page of the PDF; the running head, the foot and the page numbers
 * stand inside the margins and move nothing; margin notes take room from the left margin that the article gives
 * back, so the column stays. The engine rounds each margin so the text area is a whole number of px, which prints
 * it up to 0.7 pt smaller than here: no line's baseline comes that close to an edge.
 */
export const SHEET_MARGINS_IN = Object.freeze({
  regular: Object.freeze({ top: 0.95, side: 0.8, bottom: 0.9 }),
  compact: Object.freeze({ top: 0.8, side: 0.8, bottom: 0.75 }),
});

/**
 * The sheet margins of one print, from the options it printed with (the edition's own account of them, after the
 * site's defaults, where it gives one): those of its density, and the regular ones when the options name no
 * density the edition has, as the edition's own default is regular.
 */
export function sheetMargins(options) {
  const density = options?.density;
  return Object.hasOwn(SHEET_MARGINS_IN, density) ? SHEET_MARGINS_IN[density] : SHEET_MARGINS_IN.regular;
}

/** The reader's own colour mode while printing: a light print then proves the tone switch and its restore. */
export const READER_THEME = 'dark';

/** The window a page is loaded in, as a desktop reader has it. */
export const VIEWPORT = Object.freeze({ width: 1280, height: 900, deviceScaleFactor: 1 });

/**
 * The display scales --scale takes: how many device pixels Chrome lays a page out with for one CSS px. 1 is a plain
 * screen, 1.5 a window at 150 %, 2 a dense (Retina) screen. It is the browser's own scale: VIEWPORT's
 * deviceScaleFactor only changes what a page is told, never how it is laid out.
 */
export const SCALES = Object.freeze([1, 1.5, 2]);

/**
 * The check that the scale took hold reads a border this thin, in px. Chrome draws no border thinner than one device
 * pixel, so at every scale under 100 its used width is one device pixel: one over the scale, in px. A thicker border
 * will not do, because it is rounded down to whole device pixels: 1.5px comes out the same at a scale of 1.5 and of 3.
 */
export const HAIRLINE_PX = 0.01;

/** How far the scale read from that border may lie from the run's own: a used width has six digits. */
export const SCALE_SLACK = 0.001;

/** The files a run leaves in its out folder: a line per print, the summary, and what --against found. */
export const LINES_FILE = 'prints.jsonl';
export const SUMMARY_FILE = 'summary.json';
export const AGAINST_FILE = 'against.json';

/** CSS px per inch, and PDF points per inch. */
export const PX_PER_IN = 96;
export const PT_PER_IN = 72;

/** Time limits, one per step of a print, in ms. A step over its limit fails that print and says which step. */
export const LIMITS_MS = Object.freeze({
  load: 60_000,
  handle: 60_000,
  settle: 30_000,
  ready: 60_000,
  enter: 60_000,
  count: 60_000,
  pdf: 240_000,
  measure: 30_000,
  exit: 30_000,
  read: 120_000,
  print: 420_000,
});

/** A picture still loading after this long is left to load: the settle goes on without it. */
export const PICTURE_WAIT_MS = 8_000;

/** The pause before each half of the second round, so a late diagram or an editor has drawn itself. */
export const ROUND_PAUSE_MS = 900;

/** No step of the run may go this long without one finishing; past it, the run stops and says what it was doing. */
export const STALL_MS = 600_000;

/** The run refuses to start, and stops between prints, when the disk holding its output has less free than this. */
export const MIN_FREE_GIB = 78;
export const BYTES_PER_GIB = 1024 ** 3;

/**
 * The checks a run can fail on, each counted in prints that missed it. --allow moves a count above 0. `studio`:
 * the page set up the way the options step sets it up breaks as the print did (--no-studio-path leaves it out).
 * `dialog`: a page printed from its open options step gives a PDF with the sheets, bookmarks and heading tags of
 * one printed with no dialog open (--no-dialog-print leaves it out).
 */
export const CHECKS = Object.freeze(['count', 'contents', 'shrunk', 'wide', 'restore', 'studio', 'dialog']);

/**
 * The two ways into the edition, compared block by block: a block's height, rounded to whole CSS px, may differ
 * by this much (the rounding of a fraction) and the block still counts as the same.
 */
export const STUDIO_HEIGHT_SLACK_PX = 1;

/** The most pages of an embedded PDF the edition draws with docs "pages": DOC_MAX in lib/print/forms/document.js. */
export const DOC_PAGES_MAX = 12;

/** Chrome shrinks a print whose content is wider than the sheet; a factor this close to 1 is no shrink. */
export const SHRINK_EPSILON = 0.0005;

/** A text node shorter than this, spaces left out, is not looked for on paper. */
export const MIN_TEXT_CHARS = 2;

/** At most this many missing pieces of text are named per print, each cut to MISSING_CHARS. */
export const MISSING_SAMPLES = 8;
export const MISSING_CHARS = 60;

/** Scans. A sheet that is not the last and leaves this share of its text area empty at its foot broke early. */
export const EARLY_BREAK = 1 / 3;

/** The last sheet is thin under this share of a text area. */
export const THIN_LAST = 0.1;

/** Ink is outside the text area when it reaches further than this past the area's side, in points. */
export const MARGIN_SLACK_PT = 5.4;

/** Ink is inside the text area's columns up to this far past its side, in points. */
export const COLUMN_SLACK_PT = 3.6;

/** A colour this far from the sheet's own, in grey levels of 255, is ink. */
export const INK_GREY_STEP = 28;

/** A fill this close to the whole sheet, as a share of its area, is the sheet's own colour, not ink. */
export const SHEET_FILL_SHARE = 0.99;

/**
 * Two pieces of text whose baselines are this close, in points, are one line, and a line whose baseline is this
 * little above a heading's top still belongs to what begins there.
 */
export const LINE_TOLERANCE_PT = 2;

/** How many of the next sheet's first lines are read for the heading that opens it. */
export const NEXT_SHEET_LINES = 3;

/** Text shorter than this, spaces left out, is not compared with a heading. */
export const MIN_HEADING_CHARS = 3;

/**
 * A line that ends with a heading's words is the heading itself when no more than this many letters stand in front
 * of them, spaces left out: room for a section number the outline leaves out ("12.10.3.") or a page mark in the
 * margin ("p. 1234"), and too little for the address of the heading ("example.com/docs/page#proofs").
 */
export const MAX_MARK_CHARS = 8;
