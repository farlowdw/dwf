/**
 * preview/pager.js: the preview of every sheet that is about to print, for the options step.
 * The measure's column layout is left in place and shown inside sheets of paper drawn in the
 * options step: the same page, under the same rules, as the paper gets. No framework: the
 * options step's Preview component (components/PrintEdition/Studio/Preview.jsx) is its face and
 * calls only what createPager() returns.
 *
 * THREE WAYS OF SHOWING THE EDITION (MODES)
 *   stack    every sheet, one under the other, in a pane that scrolls (where the browser lays
 *            wrapped columns out as rows: Chrome 145 and later, CSS.supports('column-wrap')).
 *   sheets   one sheet at a time, turned with the buttons, the keys, a swipe or the wheel: the
 *            fall-back where the stack cannot be shown or does not match the measure.
 *   scroll   where the count is not exact (ctx.caps.exactCount false: not Chromium) no sheet edge
 *            can be shown truly: one long column under the print rules, scrolled, with no edges,
 *            and the options step says that the breaks are approximate (word key approxNote).
 *
 * HOW THE SHEETS ARE SHOWN
 *   measure(ctx, { show: true }) (measure/paginate.js) lays the edition out as it counts it: the
 *   print rules on, <body> a box of columns side by side, each column the text area of one
 *   sheet. The pager keeps that layout, and one transform on <body> (a translation and a scale)
 *   puts it where the paper is drawn; the host element (the preview pane, a see-through hole in
 *   the options step) gets the paper: its edge and shadow, the four margins painted as paper
 *   (Chrome clips a sheet's content at its text area, so whatever stands out of the column is
 *   left out as on paper), the running head and foot from describe(ctx) (furniture/running.js)
 *   with the real numbers, and the desk around it. Inside the margins the page shows through.
 *   The stack: the pager's own style element turns the kept columns into wrapped ones (STACK
 *   RULES: column-wrap: wrap, column-height H, height auto, a row gap), so that each column is a
 *   row of its own, one under the other. The columns are the same boxes, so the breaks are the
 *   same; only where a column stands changes. A landscape unit (measure/landscape.js, THE
 *   LAYOUT: its body is columns of the landscape size that run to the right, and an ::after
 *   block keeps the page's columns it takes) becomes wrapped columns of its own whose rows are
 *   spaced by the page's column height less its own, so that each lands on the top of a row of
 *   the page (the page breaks the unit's body at each of its columns), and its keeper goes off:
 *   the body itself is then as tall as the rows it takes. The unit is moved left by half the
 *   landscape column's extra width, so that its paper, turned, stands centred like the others.
 *   NEVER A BREAK PAPER WILL NOT HAVE: at every open, after the switch, the stack is checked
 *   against the measure (checkStack): as many rows as layout.sheets, every entry of its blocks
 *   (and every child of a unit's body, read in the columns before the switch) starting and
 *   ending on the rows the measure gives. Any difference is logged (preview:stack-mismatch, with
 *   the numbers), the stack rules come off again and the sheets are shown one at a time.
 *   The pane is a real scroller in the stack: a spacer as tall as the stack on screen gives the
 *   native scroll bar, wheel, touch and keys; a layer that stays in view (sticky) holds the
 *   papers, in a box moved by the scroll. Each scroll event (and each fit) sets <body>'s
 *   transform and that box's in the same callback, so text and paper never part. Only the
 *   sheets in or near the view (NEAR) get a frame; the desk is one element with a hole for each
 *   paper drawn (a clip-path). The sheet told to the face is the one at the middle of the pane.
 *   The paged mode: one frame, moved to sheet n by the transform alone (frameOf: a landscape
 *   sheet is drawn as the paper turned).
 *   Table heads: paper repeats a table's head at the top of every later sheet the table runs
 *   onto. Where the count is exact (Chrome) the columns repeat it too, under the edition's own
 *   print rule (measure/paginate.js, BROWSER_PRINT), in the stack as in the paged mode: the
 *   measure leaves no rows for heads there (layout.repeats is []) and the pager draws nothing.
 *   A measure that does leave such rows (layout.repeats: [{ row, table }], a browser that does
 *   not repeat heads in columns) gets a copy of the head drawn into each (drawHeads), in a box
 *   out of the flow, in every mode.
 *
 * THE TURN BUTTONS
 *   Each wide piece that can be turned (measure/landscape.js piecesOf) and gains from it
 *   (turnOffered: drawn smaller or wrapped on the portrait sheet, or turned already, to turn it
 *   back) gets one small button in the right margin of its paper, level with its top, pressed
 *   while it has a landscape sheet of its own. The face names it (how.turnLabel(piece, { n,
 *   sheet }): n counts the pieces of its kind on that sheet from its top) and acts on it
 *   (how.onTurn(piece)). Hover or focus on it outlines the piece on the paper.
 *
 * WHAT IT CHANGES, AND HOW IT IS TAKEN BACK
 *   The measure's layout (the measure takes it down: unshow(ctx)), one attribute on <html>
 *   (data-pe-pager, with the mode: the stylesheet's preview rules hang on it), one on the element
 *   under <body> that holds the host (data-pe-stage: the stylesheet keeps it on screen by that), one
 *   style element of its own (the transform, and the stack rules, all in @media screen), and the
 *   copies of table heads in the measure's rows (data-pe-pager-head). takeDown() removes all five.
 *   The edition's ledger holds it (ledger.undo: a change made another way; one entry for each
 *   stay in the edition, made at the first open, so the ledger does not grow after a count and the
 *   next count still starts from the page as enter left it), so leaving the edition (exit) takes
 *   the preview down even when nobody closes the pager, and close() calls it at once. The options
 *   step calls down() BEFORE it changes an option or leaves: the layout holds the page's inline
 *   styles as they were when it was made and must be gone before the ledger takes anything back.
 *   Before the browser prints, the pager takes everything down and puts it back afterwards: paper
 *   never sees it (A PRINT, below). Afterwards is a task of its own, never the afterprint event itself: Chrome sends
 *   afterprint as its dialog closes, while the page is still paused for it, and a walk of the page
 *   with a callback (the measure's) is refused there ("the provided callback is no longer
 *   runnable"; by test with the real dialog, cancelled). A try that fails is made again
 *   (RESTORE), and a browser that sends no afterprint at all is answered at the reader's next move
 *   in the window (BACK), which no print dialog lets through: a move made PRINT_WAIT_MS or more
 *   after the print began, since until its dialog is up a browser may be waiting for a face with
 *   the page's events running (faces.js > PRINT_WAIT_MS). The style element's rules sit in
 *   @media screen, so a measure that runs while the mark is up (it turns every media list to its
 *   paper answer) does not see them either. The same rule takes <body> out of the document's
 *   width while it is shown (BODY_RULE says why).
 *
 * THE COUNT'S OWN LAYOUT (stand, wants, take)
 *   A count lays the page out as the paper will have it, and that last layout is the very one the
 *   sheets are shown from. So the count does not take it down for the pager to make it again: the
 *   edition asks the pager first (wants(ctx): a pane stands, nothing prints), the settle keeps its
 *   last layout (measure/settle.js, `show`), and the edition hands it over in the same go
 *   (take(ctx, layout) > open(ctx, host, given)): the sheets are shown from it and the page is
 *   laid out once, not twice. The options step registers the pager with the edition
 *   (edition.taking(pager), lifecycle.js) and tells it the pane before the first count (stand()).
 *   A count for a print leaves nothing up (lifecycle.js counts with show: false then, and has told
 *   the pager of the print before it: before(), so wants() says no as well). The pager is asked
 *   before that count all the same, and makes its one entry in the edition's ledger then (heldBy).
 *
 * A PRINT (before, the listeners, `printing`, `owed`)
 *   From the moment a print begins until it is over, nothing of the pager's is on the page and
 *   nothing is laid out: `printing`. The edition tells the pager first (lifecycle.js onBeforePrint >
 *   before()), and the pager's own beforeprint listener says the same for a print the edition does
 *   not answer; both are one function, and the second call does nothing. (A print event that
 *   arrives while a phase of the edition runs is no print at all, but a piece's own: neither of
 *   the two hears it. See listen().) The edition has to tell
 *   it: a browser calls a window's own listeners in the order they were added, capturing or not (by
 *   test in Chrome), so the edition's listener, added as the page loaded, runs before the pager's,
 *   and a count it makes there took the sheets down through the ledger before the pager had heard
 *   of any print: nothing was marked as printing, and nothing brought the sheets back afterwards.
 *   open() does nothing while it prints: after beforeprint a browser can wait for a font file and
 *   run the page's tasks meanwhile (Chrome: up to 2 s), and the options step's count of that
 *   moment asked for its sheets (keep()); laid out then, they were what was printed, as one sheet
 *   with a picture of the options step. What was asked for meanwhile, like the sheets that stood
 *   as the print began, is `owed`: shown when the print is over. A print that began before the
 *   pager had a pane or an edition that was on (the options step still waiting to dress the page)
 *   is one it cannot have heard of: the edition tells it at the first count it is asked about
 *   (lifecycle.js count() > before()), and from then on that print is as any other.
 *
 * A COUNT WHILE THE SHEETS ARE SHOWN
 *   The edition's count takes the sheets down first (lifecycle.js count() > down(), as the options
 *   step does before a change of the choices), counts, and hands its own layout over (above): the
 *   sheets are shown from it. Every measure, and the settle before its first, takes a shown layout
 *   down before it starts as well (measure/paginate.js, measure/settle.js), for a caller that
 *   measures by itself; the mark and the pager's style element stay then, so the options step stays
 *   on screen and keeps the focus. The pager hears of it at once (it wraps the undo of the
 *   measure's kept layout, ctx.cache 'measure:shown'), turns its own rules off BEFORE that layout
 *   goes (unrule() says why), and lays the sheets out again itself in a microtask: after the
 *   measure, before the browser draws. So whoever counts or measures (the options step,
 *   window.__pe.count(), a print), the sheets shown are those of the page as counted.
 *   keep() is open() for a caller that only wants them shown: it does nothing while they are.
 *
 * THE PLACE OF THE READER
 *   When the layout goes down for a change of options or a print, the pager keeps the first
 *   character the reader can read at the top of the pane (a text node and an offset: at least half
 *   of it in view, firstAfter) and, in the stack, how far it stood below the pane's top. The next
 *   open() puts that character at the same height again (in the paged mode: shows the sheet it
 *   lands on). The node alone does not outlast the change: the rules of the line's end put the
 *   page's words into nodes of their own, afresh each time (fit/line-words.js, fit/line-ends.js).
 *   So the place is kept, too, as the page's own element the character stands in and the number of
 *   the page's letters before it there, and is found again by these (lasting, placeUsable). A count of the same choices (the layout taken away by a measure) keeps the scroll
 *   as it was. A change of the pane's size or of the fit keeps what stands at the top of the pane.
 *
 * HOW TO CHANGE IT
 *   The paper sizes: PAPER_PX (keep them the measure's); the room around the paper: EDGE; the
 *   smallest and largest scale: SCALE; the desk between two papers of the stack: DESK_GAP; how
 *   many sheets beyond the view keep a frame: NEAR; what a turn of the wheel does in the paged
 *   mode: WHEEL. What a sheet's head and foot hold is describe()'s (furniture/running.js); how the
 *   pane, the desk, the paper, the head and foot, the turn buttons and the controls look is the
 *   stylesheet's (css/print/_preview.scss), under the class names in PARTS. Which pieces get a
 *   button: turnOffered(). The keys and the gestures of the paged mode: KEY_MOVES and SWIPE. The
 *   rules that make the stack: stackRules().
 */

import { PRINT_WAIT_MS } from '../faces.js';
import * as paginate from '../measure/paginate.js';
import { piecesOf } from '../measure/landscape.js';
import * as running from '../furniture/running.js';

/** The attribute on <html> while the pager shows the edition; its value is the mode. */
export const PAGER_MARK = 'data-pe-pager';

/** The attribute on the box that holds a copy of a table's head, drawn where paper repeats the head. */
export const HEAD_MARK = 'data-pe-pager-head';

/**
 * The attribute on the element under <body> that holds the host, while the sheets are shown: the stylesheet
 * keeps that element on screen under the paper rules by this mark (css/print/_preview.scss says why a mark).
 */
export const STAGE_MARK = 'data-pe-stage';

/** On everything the pager puts into the host, so that it finds it again to take it out. */
const PART_MARK = 'data-pe-part';

/** On what the engine writes into the page (page.js, MADE): written afresh at every change of options. */
const MADE_MARK = 'data-pe-gen';

/** On the host while it shows the stack: the pane is a scroller then (the stylesheet's rule). It stays while the sheets are down, so the scroll stays too. */
export const STACK_MARK = 'data-stack';

/** The turn button's sign (a sheet and the arrow that turns it), in a 24 px box: drawn with the button's ink. */
const TURN_SIGN = 'M4.5 6.5h9v13h-9zM15.5 4.5a6 6 0 0 1 5 5M18.3 8.4l2.2 1.1 1.2-2.1';

/** The ways of showing the edition (see the header). */
export const MODES = Object.freeze({ stack: 'stack', sheets: 'sheets', scroll: 'scroll' });

/** The two sizes of the stack: every sheet whole in the pane, or the widest paper as wide as the pane. */
export const SIZES = Object.freeze({ whole: 'whole', width: 'width' });

/** The paper as Chrome lays it out, in CSS px: Letter exactly; A4 as the print dialog gives it, or the ISO size when pinned. */
const PAPER_PX = Object.freeze({
	letter: Object.freeze({ w: 816, h: 1056 }),
	a4: Object.freeze({ w: (596 * 4) / 3, h: (842 * 4) / 3 }),
	a4Pinned: Object.freeze({ w: (210 / 25.4) * 96, h: (297 / 25.4) * 96 }),
});

/** The sheet's margins: the root's custom property (in inches) and the value the stylesheet gives when it has none. */
const MARGINS = Object.freeze({
	top: Object.freeze({ property: '--pe-margin-top', inches: 0.95 }),
	side: Object.freeze({ property: '--pe-margin-side', inches: 0.8 }),
	bottom: Object.freeze({ property: '--pe-margin-bottom', inches: 0.9 }),
});

/** CSS px in an inch; Chrome's layout unit (a margin is rounded up to it); the hair the text area is kept under a whole px. */
const PX_PER_IN = 96;
const LAYOUT_UNIT = 64;
const AREA_SLACK = 0.02;

/** A page with margin notes: the mark on <html>, and the room the text area takes from the left margin, in px. */
const NOTES_MARK = 'data-pe-notes';
const NOTE_ROOM_PX = 48;

/** The room between the paper and the host's edge, in px, and the host width under which the narrow room is used (and the stack starts fitted to the width: a phone). */
const EDGE = Object.freeze({ wide: 24, narrow: 12, narrowBelow: 600 });

/** The paper is never drawn larger than life, nor smaller than this share of it. */
const SCALE = Object.freeze({ min: 0.12, max: 1 });

/** The desk between two papers of the stack, in px of the paper (drawn smaller with it). */
const DESK_GAP = 28;

/** How many sheets above and below the view keep their frame in the stack. */
const NEAR = 1;

/**
 * The wheel and the trackpad in the paged mode: `step` px of travel turn one sheet, and nothing more
 * turns until the gesture ends: `quietMs` without an event, a turn the other way, or a new stroke inside
 * it (an event at least `step` large and `rise` times the one before, or one that comes `notchMs` after
 * the one before: a wheel's notch; a trackpad's flick and its momentum send one every few ms). A line
 * and a page of a wheel that counts in lines or pages, in px: `line`, `page`.
 */
const WHEEL = Object.freeze({ step: 40, quietMs: 180, rise: 1.6, notchMs: 90, line: 16, page: 800 });

/** What each key does in the paged preview. */
const KEY_MOVES = Object.freeze({
	ArrowLeft: 'previous',
	ArrowUp: 'previous',
	PageUp: 'previous',
	ArrowRight: 'next',
	ArrowDown: 'next',
	PageDown: 'next',
	Home: 'first',
	End: 'last',
});

/** The moves there are. */
const MOVES = Object.freeze(['previous', 'next', 'first', 'last']);

/** A swipe: at least `min` px across, and more across than down by `slope`. */
const SWIPE = Object.freeze({ min: 40, slope: 1.2 });

/** After a print: how many times the sheets are put back when a try fails, and the ms between two tries. */
const RESTORE = Object.freeze({ tries: 6, everyMs: 150 });

/**
 * The reader's moves that say a print is over when no afterprint came (a print dialog lets none through to the
 * page). Not before PRINT_WAIT_MS have passed since the print began: the dialog is not up yet then.
 */
const BACK = Object.freeze(['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']);

/** The most differences between the stack and the measure the log keeps by name. */
const MISMATCH_NAMED = 5;

/** The class names of what the pager draws in the host (the stylesheet's names). */
export const PARTS = Object.freeze({
	frame: 'pe-preview-frame',
	strip: 'pe-preview-strip',
	furniture: 'pe-preview-furniture',
	head: 'pe-preview-head',
	foot: 'pe-preview-foot',
	box: 'pe-preview-box',
	number: 'pe-preview-number',
	layer: 'pe-preview-layer',
	sheets: 'pe-preview-sheets',
	desk: 'pe-preview-desk',
	spacer: 'pe-preview-spacer',
	turner: 'pe-preview-turner',
	outline: 'pe-preview-outline',
});

/** The four margins of a sheet, each painted as paper over what stands out of the text area. */
const SIDES = Object.freeze(['top', 'right', 'bottom', 'left']);

/** The six margin boxes of describe(), by row, in the order they are drawn. */
const BOXES = Object.freeze({ head: Object.freeze(['topLeft', 'topCenter', 'topRight']), foot: Object.freeze(['bottomLeft', 'bottomCenter', 'bottomRight']) });

/** Node.TEXT_NODE's filter for a tree walker. */
const SHOW_TEXT = 4;

/** The namespace of the turn button's sign. */
const SVG_NS = 'http://www.w3.org/2000/svg';

/** Where the measure keeps the layout of a measure with `show` ({ undo }), in ctx.cache (measure/paginate.js). */
const KEPT_LAYOUT = 'measure:shown';

/** The class names of a landscape unit and its body (measure/landscape.js: UNIT, BODY). */
const UNIT_CLASS = 'pe-land';
const UNIT_BODY_CLASS = 'pe-land-body';

/**
 * A piece printed at this share of its own size or more counts as full size: the records keep three places,
 * and a shrink of a hair (a listing at 0.998 on Letter, by count) is no reason for a sheet of its own.
 */
const FULL_SIZE = 0.99;

/** The marks of a piece the portrait sheet wraps: a listing too long to shrink, a formula broken into lines (measure/landscape.js reads the same). */
const WRAPS = Object.freeze({ code: ['data-pe-long'], formula: ['data-pe-wrap', 'data-pe-tight'] });

/**
 * What the pager's own rule gives <body> beside the transform. The columns stand out of the body to
 * the right, and a phone widens its window to the widest thing the document holds (it lays a fixed
 * box, the options step included, out in that widened window: the reader saw the desk and nothing
 * else). A fixed box does not count as the document's width, so the body is one while it is shown;
 * its size is the measure's own (width and height are set there), so nothing in it moves.
 */
const BODY_RULE = 'position: fixed !important; transform-origin: 0 0 !important;';

/**
 * The transform of <body> that moves the layout by (tx, ty) px of the window and draws it at `sigma` of its size.
 * `back` is the measure's (measure/scale.js): where the layout is made under a zoom, to have paper's scale on a
 * screen that has another, a px of it is drawn at one over `back`, and the body's own lengths, the two of this
 * transform among them, are too: both are multiplied by it. It is 1 on a screen of paper's scale, and the text
 * is then what it always was.
 */
export function transformCss(tx, ty, sigma, back = 1) {
	return `translate(${(tx * back).toFixed(3)}px, ${(ty * back).toFixed(3)}px) scale(${(sigma * back).toFixed(6)})`;
}

/**
 * The scale the page is drawn at while its sheets are shown, as a property of <body> beside the transform. A place
 * of the site's own under <body> that takes sizes as they are DRAWN reads every length times this scale meanwhile:
 * Mermaid lays a drawing out there and sizes each label's box by getBoundingClientRect(), so a diagram first drawn
 * while the sheets were shown had every box at 0.75 of its label (a window of 1440 px), and its labels stood cut on
 * the sheets and, for good, on the reader's own page. The stylesheet draws that place at one over this scale
 * (css/print/_pictures.scss, the place a drawing is made in).
 * It is a property that is NOT handed down (registerScale): a custom property is, unless the page says otherwise,
 * and one that changes on <body> has every element of the page styled anew, at each fit to the width and each step
 * of a window being resized (a page of 9,700 elements: 46 ms of style for 3). The place takes it from <body> by
 * name (`inherit`, in the stylesheet's rule), and nothing else is touched.
 */
const SCALE_PROPERTY = '--pe-shown-scale';

/**
 * Says of SCALE_PROPERTY that it is a number and not handed down, where the browser can be told (a page view
 * needs it once: told again, the browser throws, and so does one that cannot be told). Never throws: without
 * it the property is handed down as any custom property is, which costs time and changes nothing.
 */
function registerScale(win) {
	try {
		if (win.CSS && typeof win.CSS.registerProperty === 'function') win.CSS.registerProperty({ name: SCALE_PROPERTY, syntax: '<number>', inherits: false, initialValue: '1' });
	} catch {
		// told already, or not to be told: handed down, as before
	}
}

/** What a key does in the paged preview: 'previous', 'next', 'first', 'last', or null. */
export function moveOfKey(key) {
	return Object.prototype.hasOwnProperty.call(KEY_MOVES, key) ? KEY_MOVES[key] : null;
}

/** What a stroke of dx, dy px does: 'next' (a stroke to the left), 'previous' (to the right), or null. */
export function moveOfSwipe(dx, dy) {
	if (Math.abs(dx) < SWIPE.min || Math.abs(dx) < Math.abs(dy) * SWIPE.slope) return null;
	return dx < 0 ? 'next' : 'previous';
}

/** A sheet number (a number typed by the reader included) brought into 1..sheets; null when there are no sheets. */
export function clampSheet(n, sheets) {
	if (!(sheets >= 1)) return null;
	const whole = Math.round(Number(n));
	if (!Number.isFinite(whole)) return 1;
	return Math.min(sheets, Math.max(1, whole));
}

/** The paper of a set of options, in CSS px. */
export function paperOf(options) {
	if (!options || options.paper !== 'a4') return PAPER_PX.letter;
	return options.pin === 'on' ? PAPER_PX.a4Pinned : PAPER_PX.a4;
}

/** A length rounded up to Chrome's layout unit. */
function unit(px) {
	return Math.ceil(px * LAYOUT_UNIT) / LAYOUT_UNIT;
}

/**
 * One sheet in paper px: { w, h, top, left, right, bottom, area: { w, h }, notes }. `area` is the
 * text area the layout gives (unshrunk; with margin notes it includes their room), `inches` the
 * margins, `notes` the room margin notes take from the left margin. The margins follow the edition's
 * own rule for its @page margins: a text area of whole px, a hair (AREA_SLACK) under the room the
 * margins leave, each margin rounded up to the layout unit; the side margins alike, less the notes'
 * room on the left.
 */
export function sheetBox(paper, area, inches, notes = 0) {
	const top = unit(inches.top * PX_PER_IN);
	const side = unit((paper.w - (area.w - notes) + AREA_SLACK) / 2);
	const bottom = unit(paper.h - top - area.h + AREA_SLACK);
	return { w: paper.w, h: paper.h, top, left: side - notes, right: side, bottom, area, notes };
}

/**
 * Where the paper goes in a host whose box is `rect`: { scale, x, y, w, h } in screen px, the
 * paper's edges on whole px. A sheet is fitted whole and set in the middle; a column that scrolls
 * (`byWidth`) is fitted by its width and runs the host's whole height.
 */
export function fitPaper(box, rect, byWidth = false) {
	const edge = rect.width < EDGE.narrowBelow ? EDGE.narrow : EDGE.wide;
	const width = Math.round(rect.width);
	const height = Math.round(rect.height);
	const room = byWidth ? (width - 2 * edge) / box.w : Math.min((width - 2 * edge) / box.w, (height - 2 * edge) / box.h);
	const wanted = Math.max(SCALE.min, Math.min(SCALE.max, room));
	let across = Math.max(2, Math.floor(box.w * wanted));
	// (an even margin on each side: one px less, unless that goes under the smallest scale)
	if (Math.abs(width - across) % 2 === 1) across += across - 1 >= box.w * SCALE.min ? -1 : 1;
	const scale = across / box.w;
	const x = Math.round(rect.left) + (width - across) / 2;
	if (byWidth) return { scale, x, y: Math.round(rect.top), w: across, h: height };
	const down = Math.round(box.h * scale);
	return { scale, x, y: Math.round(rect.top) + Math.round((height - down) / 2), w: across, h: down };
}

/**
 * The scale of the stack in a host whose box is `rect` (one scale for every sheet: one transform
 * moves them all): { scale, x, w, edge }. `boxes` are the shapes its sheets have, the portrait one
 * first: fitted whole (`size` 'whole'), every shape fits the pane; fitted to the width, the widest
 * is as wide as the pane. Never larger than life. `x` and `w` are the portrait paper's left edge
 * and width, on whole px, set in the middle.
 */
export function fitStack(boxes, rect, size = SIZES.whole) {
	const edge = rect.width < EDGE.narrowBelow ? EDGE.narrow : EDGE.wide;
	const width = Math.round(rect.width);
	const height = Math.round(rect.height);
	const widest = Math.max(...boxes.map((box) => box.w));
	const tallest = Math.max(...boxes.map((box) => box.h));
	const across = (width - 2 * edge) / widest;
	const room = size === SIZES.width ? across : Math.min(across, (height - 2 * edge) / tallest);
	const wanted = Math.max(SCALE.min, Math.min(SCALE.max, room));
	const box = boxes[0];
	let w = Math.max(2, Math.floor(box.w * wanted));
	if (Math.abs(width - w) % 2 === 1) w += w - 1 >= box.w * SCALE.min ? -1 : 1;
	return { scale: w / box.w, x: Math.round(rect.left) + (width - w) / 2, w, edge };
}

/**
 * The rules that turn the measure's columns into a stack of rows (see the header), for the layout
 * `stack`: { H, R, landH, shift } in px of the layout (the page's column height, the gap between two
 * rows, a landscape unit's column height or 0, and how far a unit moves left). In @media screen
 * with the transform, so that a measure turns them off with the screen; under the mark's value, with
 * more weight than the measure's own rules (theirs are `body` and `.pe-land-body`, important too).
 */
export function stackRules({ H, R, landH = 0, shift = 0 }) {
	const at = `html[${PAGER_MARK}="${MODES.stack}"] body`;
	let css = ` ${at} { column-wrap: wrap !important; column-height: ${H}px !important; height: auto !important; row-gap: ${R}px !important; will-change: transform; }`;
	if (landH > 0) {
		// (the rows of a unit one layout unit further apart than the page's columns leave them: a row
		// that started a hair above the page's next column would be cut there)
		const gap = H - landH + 1 / LAYOUT_UNIT;
		css += ` ${at} .${UNIT_BODY_CLASS} { column-wrap: wrap !important; column-height: ${landH}px !important; height: auto !important; row-gap: ${gap}px !important; }`;
		css += ` ${at} .${UNIT_CLASS}[data-pe-land-i]::after { display: none !important; }`;
		if (shift) css += ` ${at} .${UNIT_CLASS} { position: relative !important; left: ${-shift}px !important; }`;
	}
	return css;
}

/**
 * True when a wide piece gets a turn button: it is turned already (to turn it back), or turning gains
 * something: a landscape sheet sets it on one line (unwrap), the portrait sheet wraps it (a listing too
 * long to shrink, a formula broken into lines: their marks), or the portrait sheet draws it smaller
 * (scale.portrait under FULL_SIZE) and the landscape sheet larger. A piece whose records do not say (no
 * scale) gets one: the engine cannot tell.
 */
export function turnOffered(piece) {
	if (!piece) return false;
	if (piece.turned || piece.unwrap) return true;
	const marks = WRAPS[piece.kind] || [];
	if (piece.el && typeof piece.el.hasAttribute === 'function' && marks.some((mark) => piece.el.hasAttribute(mark))) return true;
	const portrait = piece.scale ? Number(piece.scale.portrait) : Number.NaN;
	if (!Number.isFinite(portrait)) return true;
	const land = Number(piece.scale.land);
	return portrait < FULL_SIZE && !(Number.isFinite(land) && land <= portrait);
}

/**
 * The pieces of a layout, each with the sheets it is drawn on and its number among the pieces of its
 * kind on its first sheet, counted from the top (1, 2, 3): `found` is [{ piece, sheet, last, y }] in
 * reading order; the same objects come back with `n`.
 */
export function numberBySheet(found) {
	const counts = new Map();
	for (const entry of found) {
		const key = `${entry.sheet} ${entry.piece.kind}`;
		const n = (counts.get(key) || 0) + 1;
		counts.set(key, n);
		entry.n = n;
	}
	return found;
}

/**
 * A wheel for the paged mode (see WHEEL): feed it each wheel event ({ deltaX, deltaY, deltaMode,
 * timeStamp }); it answers 'next', 'previous' or null. One sheet for each step of a gesture: the
 * trackpad's momentum after a flick turns nothing more.
 */
export function createWheelTurner(settings = WHEEL) {
	let lastAt = Number.NEGATIVE_INFINITY;
	let lastSize = 0;
	let direction = 0;
	let travelled = 0;
	let locked = false;
	return function feed(event) {
		const factor = event.deltaMode === 1 ? settings.line : event.deltaMode === 2 ? settings.page : 1;
		const dy = (Number(event.deltaY) || 0) * factor;
		const dx = (Number(event.deltaX) || 0) * factor;
		const delta = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
		const size = Math.abs(delta);
		if (size === 0) return null;
		const at = Number(event.timeStamp) || 0;
		const gap = at - lastAt;
		const sign = Math.sign(delta);
		lastAt = at;
		const newStroke = size >= settings.step && (size > lastSize * settings.rise || gap >= settings.notchMs);
		if (gap > settings.quietMs || sign !== direction || (locked && newStroke)) {
			locked = false;
			travelled = 0;
		}
		lastSize = size;
		direction = sign;
		if (locked) return null;
		travelled += size;
		if (travelled < settings.step) return null;
		locked = true;
		travelled = 0;
		return sign > 0 ? 'next' : 'previous';
	};
}

/**
 * describe()'s text for one margin box of sheet n of `total`: { text, number }, where `number`
 * says the box holds the sheet's number. The first sheet's own boxes (described.first) win there.
 */
export function boxText(described, name, n, total) {
	const own = n === 1 && described && described.first && typeof described.first[name] === 'string' ? described.first[name] : null;
	const template = own !== null ? own : described ? described[name] : null;
	if (typeof template !== 'string' || template === '') return { text: '', number: false };
	return {
		text: template.split('{n}').join(String(n)).split('{N}').join(total >= 1 ? String(total) : ''),
		number: template.includes('{n}'),
	};
}

/**
 * Whether the head of sheet n has its rule: what describe() says (headRule, or first.headRule on
 * the first sheet), or else whenever the site's name or the page's title stands in it.
 */
export function headRuled(described, n) {
	const first = n === 1 && described && described.first ? described.first : null;
	if (first && typeof first.headRule === 'boolean') return first.headRule;
	if (described && typeof described.headRule === 'boolean' && !(first && ('topLeft' in first || 'topCenter' in first))) return described.headRule;
	return boxText(described, 'topLeft', n, 1).text !== '' || boxText(described, 'topCenter', n, 1).text !== '';
}

/** The margins in inches from the root's custom properties, as the stylesheet sets them for the options in force. */
function marginInches(win, html) {
	const style = win.getComputedStyle(html);
	const out = {};
	for (const [side, { property, inches }] of Object.entries(MARGINS)) {
		const read = Number.parseFloat(style.getPropertyValue(property));
		out[side] = Number.isFinite(read) && read > 0 ? read : inches;
	}
	return out;
}

/**
 * The landscape sheets of a layout and their frame: { sheets: Set of sheet numbers, box }, or null
 * when it has none. The box is sheetBox() of the paper turned around the landscape text area the
 * measure gives (layout.landscape: { w, h }, unshrunk), with the margins of the portrait sheet,
 * as the named page keeps them.
 */
function landscapeOf(layout, paper, inches, notes) {
	const land = layout && layout.landscape;
	const marked = Array.isArray(layout && layout.perSheet) ? layout.perSheet.filter((sheet) => sheet && sheet.landscape).map((sheet) => sheet.n) : [];
	const sheets = new Set([...marked, ...(land && Array.isArray(land.sheets) ? land.sheets : [])]);
	if (!land || !(land.w > 0) || !(land.h > 0) || sheets.size === 0) return null;
	return { sheets, box: sheetBox({ w: paper.h, h: paper.w }, { w: land.w + notes, h: land.h }, inches, notes) };
}

/**
 * What the engine makes and only holds the page's own letters in: the span that keeps a word, a piece of code or a
 * bracket and its formula on one line (fit/line-words.js, fit/line-ends.js, fit/maths.js).
 */
const HOLDS_WORDS = '[data-pe-nobr], .pe-nobr';

/** True for an element of the engine's whose text is the page's all the same: a landscape unit and its body (measure/landscape.js moves the page's nodes there), and what holds a word. */
function holdsOwn(made) {
	return made.classList.contains(UNIT_CLASS) || made.classList.contains(UNIT_BODY_CLASS) || made.matches(HOLDS_WORDS);
}

/**
 * True when a text node is the engine's: inside an element the engine made (MADE_MARK) that writes words of its
 * own (holdsOwn says which do not), however deep.
 */
function madeText(node) {
	const mark = `[${MADE_MARK}]`;
	for (let made = node.parentElement ? node.parentElement.closest(mark) : null; made; made = made.parentElement ? made.parentElement.closest(mark) : null) {
		if (!holdsOwn(made)) return true;
	}
	return false;
}

/** The text nodes under an element that hold the page's own letters, in order. */
function lettersIn(doc, home) {
	const walker = doc.createTreeWalker(home, SHOW_TEXT);
	const nodes = [];
	for (let node = walker.nextNode(); node; node = walker.nextNode()) if (!madeText(node)) nodes.push(node);
	return nodes;
}

/**
 * A character of the page as what outlasts a change of options: `home`, the nearest element round it that is the
 * page's own, and `at`, how many of the page's letters stand before it there. null where it has no such element, or
 * is no letter of the page's.
 * What holds a word is passed over, marked as the engine's own or not: the span round a part of a long piece, round a
 * word and the formula joined to it, round a word of a heading or a link carries no such mark (fit/line-words.js says
 * why) and is made afresh with every enter all the same, so nothing of the page's is found in it afterwards. (An
 * element of the page's own that holds a word, a short piece of code, is passed over with them: the element round it
 * outlasts the change as well, and counts the same letters.)
 */
function lastingOf(doc, node, offset) {
	let home = node.parentElement;
	while (home && (home.hasAttribute(MADE_MARK) || home.matches(HOLDS_WORDS))) home = home.parentElement;
	if (!home) return null;
	let at = offset;
	for (const one of lettersIn(doc, home)) {
		if (one === node) return { home, at };
		at += one.nodeValue.length;
	}
	return null;
}

/** The character that stands `at` letters into the page's own letters of `home` now: { node, offset }, or null. */
function letterAt(doc, home, at) {
	if (!home.isConnected) return null;
	let left = at;
	for (const node of lettersIn(doc, home)) {
		if (left < node.nodeValue.length) return { node, offset: left };
		left -= node.nodeValue.length;
	}
	return null;
}

/** True when a layout from measure(ctx, { show: true }) can be shown. */
function usable(layout) {
	return Boolean(layout) && layout.W > 0 && layout.H > 0 && layout.pitch > layout.W && layout.sheets >= 1;
}

/** True when the browser lays wrapped columns out as rows of their own. */
function canStack(win) {
	try {
		return Boolean(win.CSS && typeof win.CSS.supports === 'function' && win.CSS.supports('column-wrap', 'wrap'));
	} catch {
		return false;
	}
}

/** The boxes of an element or a range that are drawn: those with a height or a width. */
function rectsOf(target) {
	return Array.from(target.getClientRects()).filter((r) => r.width > 0 || r.height > 0);
}

/** The first rect of an element or a range that has a size, or null. */
function firstRect(target) {
	const rects = target.getClientRects();
	for (let at = 0; at < rects.length; at += 1) if (rects[at].width > 0 || rects[at].height > 0) return rects[at];
	return null;
}

/** What an error says, as text. */
function messageOf(error) {
	return error && error.message ? String(error.message) : String(error);
}

/** An element of the host's, with one of the stylesheet's class names, hidden from assistive technology. */
function part(doc, name, parent) {
	const element = doc.createElement('div');
	element.setAttribute('class', name);
	element.setAttribute('aria-hidden', 'true');
	if (parent) parent.appendChild(element);
	return element;
}

/** Sets inline properties of an element the pager made (never of the page's own), with a priority. */
function setStyle(element, properties, priority = '') {
	for (const [name, value] of Object.entries(properties)) element.style.setProperty(name, value, priority);
}

/** The element children of `element` with one of these tag names. */
function childrenNamed(element, names) {
	return Array.from(element.children).filter((child) => names.includes(child.localName));
}

/** A table's head and the cells of its rows, in order; null for a table without one. */
function headOf(table) {
	const head = childrenNamed(table, ['thead'])[0];
	const cells = head ? childrenNamed(head, ['tr']).flatMap((row) => childrenNamed(row, ['th', 'td'])) : [];
	return cells.length > 0 ? { head, cells } : null;
}

/**
 * Draws a copy of a table's head into each row the measure left for it (repeats: [{ row, table }],
 * the row as tall as the head, at the top of a later sheet). The copy is the table without its
 * rows, holding its head with every cell as wide as the original's; it sits in a box of the row's
 * size in the row's first cell, out of the flow, so nothing of the layout moves; the box takes the
 * type of the table's parent, so the page's rules size the copy as they size the table. The box
 * goes onto the row and the head onto the box's corner by what is read after they are put in (the
 * page's rules hold the table's margins and borders with !important, so these are important too);
 * a cell whose type still comes out otherwise than the original's gets the original's. Read,
 * write, read, write: two layouts for all the tables, however many. Each box is pushed onto
 * `drawn` ({ box, head }) as it is put in, so a failure halfway leaves nothing that takeDown()
 * does not find.
 */
function drawHeads(win, doc, repeats, drawn) {
	const found = [];
	for (const repeat of repeats) {
		const row = repeat ? repeat.row : null;
		const table = repeat ? repeat.table : null;
		const cell = row ? row.firstElementChild : null;
		const original = table ? headOf(table) : null;
		if (cell && original && table.parentElement) found.push({ row, table, cell, original });
	}
	for (const one of found) {
		one.at = one.row.getBoundingClientRect();
		one.widths = one.original.cells.map((cell) => cell.getBoundingClientRect().width);
		const around = win.getComputedStyle(one.table.parentElement);
		one.type = { size: around.fontSize, line: around.lineHeight };
	}
	for (const one of found) {
		const box = doc.createElement('div');
		box.setAttribute(HEAD_MARK, '');
		box.setAttribute('data-pe-gen', '');
		box.setAttribute('aria-hidden', 'true');
		box.setAttribute('inert', '');
		const copy = one.table.cloneNode(false);
		copy.appendChild(one.original.head.cloneNode(true));
		for (const element of [copy, ...copy.querySelectorAll('[id]')]) element.removeAttribute('id');
		const made = headOf(copy);
		setStyle(
			box,
			{
				position: 'absolute',
				margin: '0',
				padding: '0',
				border: '0',
				overflow: 'hidden',
				'pointer-events': 'none',
				width: `${one.at.width}px`,
				height: `${one.at.height}px`,
				'font-size': one.type.size,
				'line-height': one.type.line,
			},
			'important',
		);
		setStyle(copy, { margin: '0' }, 'important');
		made.cells.forEach((cell, at) => {
			const width = `${one.widths[at]}px`;
			setStyle(cell, { 'box-sizing': 'border-box', width, 'min-width': width, 'max-width': width }, 'important');
		});
		box.appendChild(copy);
		one.cell.appendChild(box);
		drawn.push({ box, head: one.original.head });
		Object.assign(one, { box, copy, made });
	}
	for (const one of found) {
		one.boxAt = one.box.getBoundingClientRect();
		one.copyAt = one.copy.getBoundingClientRect();
		one.headAt = one.made.head.getBoundingClientRect();
		one.fixes = one.original.cells.map((cell, at) => {
			const want = win.getComputedStyle(cell);
			const got = win.getComputedStyle(one.made.cells[at]);
			return want.fontSize === got.fontSize && want.lineHeight === got.lineHeight ? null : want;
		});
	}
	for (const one of found) {
		setStyle(one.box, { 'margin-left': `${one.at.left - one.boxAt.left}px`, 'margin-top': `${one.at.top - one.boxAt.top}px` }, 'important');
		setStyle(one.copy, { 'margin-left': `${one.copyAt.left - one.headAt.left}px`, 'margin-top': `${one.copyAt.top - one.headAt.top}px` }, 'important');
		one.fixes.forEach((want, at) => {
			if (want) setStyle(one.made.cells[at], { 'font-size': want.fontSize, 'line-height': want.lineHeight }, 'important');
		});
	}
}

/** An attribute that is there (value '') or not. */
function setFlag(element, name, on) {
	if (on) element.setAttribute(name, '');
	else element.removeAttribute(name);
}

/** The path of the desk: the whole box, with a hole for each paper (even-odd), in px of the box. */
function deskPath(width, height, holes) {
	const px = (value) => Math.round(value * 100) / 100;
	let path = `M0 0H${px(width)}V${px(height)}H0Z`;
	for (const hole of holes) path += `M${px(hole.left)} ${px(hole.top)}h${px(hole.width)}v${px(hole.height)}h${px(-hole.width)}Z`;
	return `path(evenodd, "${path}")`;
}

/**
 * The pager of one edition. `edition` is the handle the options step holds (edition.ctx,
 * .entered, .measured). `how.onChange(state)` hears every change of what is shown;
 * `how.turnLabel(piece, { n, sheet })` names a piece's turn button and `how.onTurn(piece)` is
 * called when it is pressed (without them no button is drawn); `how.measure`, `how.unshow`,
 * `how.describe`, `how.pieces` and `how.stack(win)` stand in for the measure's, the furniture's,
 * the landscape module's and the browser's answer (tests and the lab's harness; the engine's own
 * are used otherwise).
 */
export function createPager(edition, how = {}) {
	const measure = how.measure || ((ctx, opts) => paginate.measure(ctx, opts));
	const unshow = how.unshow || ((ctx) => (typeof paginate.unshow === 'function' ? paginate.unshow(ctx) : undefined));
	const describe = how.describe || ((ctx) => (typeof running.describe === 'function' ? running.describe(ctx) : null));
	const piecesFrom = how.pieces || ((ctx) => piecesOf(ctx));
	const stackable = how.stack || canStack;
	const onChange = typeof how.onChange === 'function' ? how.onChange : () => {};
	const turnLabel = typeof how.turnLabel === 'function' ? how.turnLabel : null;
	const onTurn = typeof how.onTurn === 'function' ? how.onTurn : null;

	/** What is shown now; null while nothing is. */
	let shown = null;
	/** The host, the sheet asked for last, the reader's place kept over a change of options, and the stack's scroll kept over a count. */
	let host = null;
	let wanted = 1;
	let place = null;
	let keptTop = null;
	/** The stack's size, once the first stack has chosen it (by the pane), or the reader since. */
	let size = null;
	/** A print is on (A PRINT in the header): nothing of the pager's is on the page, and nothing is laid out. */
	let printing = false;
	/** When the print that is on began, by the window's clock (ms): a move of the reader's counts PRINT_WAIT_MS later. */
	let began = 0;
	/** While it prints: the sheets are to be shown when it is over (they stood as it began, or were asked for since). */
	let owed = false;
	/** The timer of the next try to put the sheets back after a print (null: none waits), and the tries made. */
	let restoring = null;
	let restored = 0;
	let closed = false;
	let watcher = null;
	let listening = null;
	/** The listeners on the host: { target, ... }; null while none are. */
	let onHost = null;
	/** The ledgers that hold this pager's undo already: one entry for each stay in the edition. */
	const ledgers = new WeakSet();
	/** A second look, due in a microtask, after a measure took the layout away. */
	let healing = false;
	/** How many times the sheets were laid out and shown. */
	let laid = 0;
	/** The turn button the outline is drawn for, and the outline's boxes. */
	let outlined = null;
	const wheel = createWheelTurner();
	const CLOSED = Object.freeze({ mode: null, sheet: null, sheets: 0, exact: false, open: false, scroll: null, ms: null, size: null });
	let last = CLOSED;

	/** What is shown, as the face is told it. */
	function stateNow() {
		if (!shown) return { ...CLOSED, ms: last.ms };
		const counted = shown.mode !== MODES.scroll;
		return {
			mode: shown.mode,
			sheet: counted ? shown.sheet : null,
			sheets: counted ? shown.layout.sheets : 0,
			exact: counted,
			open: true,
			scroll: counted ? null : Object.freeze({ at: Math.round(shown.scroll), end: Math.round(shown.scrollEnd) }),
			ms: shown.ms,
			size: shown.mode === MODES.stack ? shown.stack.size : null,
		};
	}

	/** True when two states say the same. */
	function same(a, b) {
		const scrolls = a.scroll === b.scroll || (a.scroll && b.scroll && a.scroll.at === b.scroll.at && a.scroll.end === b.scroll.end);
		return a.mode === b.mode && a.sheet === b.sheet && a.sheets === b.sheets && a.exact === b.exact && a.open === b.open && a.ms === b.ms && a.size === b.size && Boolean(scrolls);
	}

	/** Tells the face what is shown, when it changed (or `always`), and keeps it as the state. */
	function tell(always = false) {
		const next = stateNow();
		if (!always && same(next, last)) return last;
		last = Object.freeze(next);
		try {
			onChange(last);
		} catch {
			// the face's own trouble: what is shown stays as it is
		}
		return last;
	}

	// ---------------------------------------------------------------- the paged mode (and the long column)

	/** The frame of sheet n: the paper turned for a landscape sheet, else the portrait sheet's. */
	function frameOf(n) {
		return shown.land && shown.land.sheets.has(n) ? shown.land.box : shown.portrait;
	}

	/** The transform that puts sheet n (scrolled: the column at shown.scroll) in the paper. */
	function transformOf(n) {
		const { fit, layout, base } = shown;
		const box = frameOf(n);
		const sigma = fit.scale / layout.shrink;
		const across = shown.mode === MODES.sheets ? sigma * (n - 1) * layout.pitch : 0;
		const down = shown.mode === MODES.scroll ? sigma * shown.scroll : 0;
		const tx = fit.x + fit.scale * box.left - across - base.x;
		const ty = fit.y + fit.scale * box.top - down - base.y;
		return { tx, ty, sigma, css: transformCss(tx, ty, sigma, layout.back) };
	}

	/** Writes a transform into the pager's own style rule (or, with no style sheet object, its text), and its scale beside it (SCALE_PROPERTY). */
	function writeTransform({ css, sigma }) {
		const scale = sigma.toFixed(6);
		if (shown.rule) {
			shown.rule.style.setProperty('transform', css, 'important');
			shown.rule.style.setProperty(SCALE_PROPERTY, scale);
		} else shown.styleText.nodeValue = `@media screen { html[${PAGER_MARK}] body { ${BODY_RULE} transform: ${css} !important; ${SCALE_PROPERTY}: ${scale}; }${shown.extra} }`;
	}

	/** Moves the layout so that sheet n is in the paper. */
	function moveTo(n) {
		const move = transformOf(n);
		shown.move = move;
		writeTransform(move);
	}

	/** An element the pager puts into the host, marked so that clearHost() finds it. */
	function hostPart(element) {
		element.setAttribute(PART_MARK, '');
		return element;
	}

	/** The parts of one paper: the frame, its four margins, the rows of its head and foot. */
	function makeFrame(doc, mode) {
		const frame = part(doc, PARTS.frame, null);
		frame.setAttribute('data-mode', mode);
		const strips = {};
		for (const side of SIDES) {
			strips[side] = part(doc, PARTS.strip, frame);
			strips[side].setAttribute('data-side', side);
		}
		const furniture = part(doc, PARTS.furniture, frame);
		const rows = { head: part(doc, PARTS.head, furniture), foot: part(doc, PARTS.foot, furniture) };
		const boxes = {};
		for (const [row, names] of Object.entries(BOXES)) {
			for (const name of names) {
				const box = part(doc, PARTS.box, rows[row]);
				box.setAttribute('data-box', name);
				boxes[name] = { box, text: box.appendChild(doc.createTextNode('')) };
			}
		}
		return { frame, strips, furniture, rows, boxes };
	}

	/** Draws the paged mode's paper into the host. */
	function drawFrame() {
		shown.frame = makeFrame(shown.ctx.doc, shown.mode);
		host.appendChild(hostPart(shown.frame.frame));
	}

	/**
	 * Sizes one paper's parts for its box at `at` ({ left, top, width, height } in px of its parent)
	 * and `scale`. The margins are paper: Chrome clips a sheet's content at its text area, so what
	 * stands out of the column (and the neighbouring columns) is painted over, as the paper leaves it
	 * out. The scrolled column has no top or bottom margin, and no head or foot.
	 */
	function sizeParts(parts, box, at, scale, scroll = false) {
		const { frame, strips, furniture, rows } = parts;
		setStyle(frame, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` });
		setStyle(strips.left, { width: `${(box.left * scale).toFixed(2)}px` });
		setStyle(strips.right, { width: `${(box.right * scale).toFixed(2)}px` });
		setStyle(strips.top, { height: scroll ? '0px' : `${(box.top * scale).toFixed(2)}px` });
		setStyle(strips.bottom, { height: scroll ? '0px' : `${(box.bottom * scale).toFixed(2)}px` });
		setStyle(furniture, { width: `${box.w}px`, height: `${box.h}px`, transform: `scale(${scale.toFixed(6)})` });
		setFlag(furniture, 'hidden', scroll);
		for (const row of [rows.head, rows.foot]) setStyle(row, { left: `${box.left + box.notes}px`, width: `${box.area.w - box.notes}px` });
		setStyle(rows.head, { height: `${box.top}px` });
		setStyle(rows.foot, { top: `${box.h - box.bottom}px`, height: `${box.bottom}px` });
	}

	/** Puts the paged mode's frame where the fit says, sized for the sheet's box (data-shape: a landscape sheet's, as in the stack). */
	function sizeFrame() {
		const { fit, box, hostRect } = shown;
		const at = { left: fit.x - Math.round(hostRect.left), top: fit.y - Math.round(hostRect.top), width: fit.w, height: fit.h };
		sizeParts(shown.frame, box, at, fit.scale, shown.mode === MODES.scroll);
		if (box !== shown.portrait) shown.frame.frame.setAttribute('data-shape', 'landscape');
		else shown.frame.frame.removeAttribute('data-shape');
	}

	/** Writes the head and foot of sheet n into one paper's parts: its numbers, and the first sheet's own boxes. */
	function writeParts(parts, n) {
		const { boxes, rows } = parts;
		for (const name of [...BOXES.head, ...BOXES.foot]) {
			const { text, number } = boxText(shown.described, name, n, shown.layout.sheets);
			const { box, text: node } = boxes[name];
			if (node.nodeValue !== text) node.nodeValue = text;
			if (number) box.classList.add(PARTS.number);
			else box.classList.remove(PARTS.number);
		}
		setFlag(rows.head, 'data-ruled', headRuled(shown.described, n));
	}

	/** Writes the head and foot of the paged mode's sheet n. */
	function writeFurniture(n) {
		if (shown.mode !== MODES.sheets) return;
		writeParts(shown.frame, n);
	}

	/** The host's box, and the room inside it (a scroll bar takes its width from the room). */
	function hostBox() {
		const rect = host.getBoundingClientRect();
		const width = host.clientWidth > 0 ? host.clientWidth : rect.width;
		const height = host.clientHeight > 0 ? host.clientHeight : rect.height;
		return { rect, view: { left: rect.left, top: rect.top, width, height } };
	}

	/** Fits the paper to the host's box: on open, and whenever the host or the window changes size. */
	function fit() {
		if (shown.mode === MODES.stack) {
			refitStack();
			return;
		}
		const rect = host.getBoundingClientRect();
		const scroll = shown.mode === MODES.scroll;
		shown.hostRect = rect;
		shown.fit = fitPaper(shown.box, rect, scroll);
		// The column's place before the transform: where it is now, less the transform in force.
		const now = shown.ctx.doc.body.getBoundingClientRect();
		shown.base = shown.move ? { x: now.left - shown.move.tx, y: now.top - shown.move.ty } : { x: now.left, y: now.top };
		if (scroll) {
			const sigma = shown.fit.scale / shown.layout.shrink;
			const room = shown.fit.h / sigma;
			shown.scrollEnd = Math.max(0, shown.columnHeight + (shown.box.top + shown.box.bottom) * shown.layout.shrink - room);
			shown.scroll = Math.min(shown.scroll, shown.scrollEnd);
		}
		sizeFrame();
		moveTo(shown.sheet);
		drawPagedTurners();
	}

	/** The column a point of the screen lies in, as shown (0 for the first sheet). */
	function columnAt(x) {
		const { move, layout, base } = shown;
		const local = (x - base.x - move.tx) / move.sigma;
		return Math.floor((local + layout.half) / layout.pitch);
	}

	// ---------------------------------------------------------------- where things are, as shown

	/**
	 * Where an element or a range is drawn: { sheet, y, bottom }, y and bottom in px of the layout from
	 * the top of that sheet's text area; null when it is not laid out.
	 */
	function placeOf(target) {
		const rect = firstRect(target);
		if (!rect) return null;
		const { move, base, layout } = shown;
		const top = (rect.top - base.y - move.ty) / move.sigma;
		const bottom = (rect.bottom - base.y - move.ty) / move.sigma;
		if (shown.mode === MODES.stack) {
			const sheet = clampSheet(Math.floor((top + layout.R / 2) / layout.rowPitch) + 1, layout.sheets);
			const from = (sheet - 1) * layout.rowPitch;
			return { sheet, y: top - from, bottom: bottom - from };
		}
		return { sheet: clampSheet(columnAt(rect.left) + 1, layout.sheets), y: top, bottom };
	}

	/** The sheet an element or a range is on, as shown; null when it is not laid out. */
	function sheetOfTarget(target) {
		const at = placeOf(target);
		return at ? at.sheet : null;
	}

	/** A range over one character of a text node. */
	function charRange(doc, node, offset) {
		const range = doc.createRange();
		range.setStart(node, offset);
		range.setEnd(node, Math.min(node.nodeValue.length, offset + 1));
		return range;
	}

	/**
	 * The first character the reader can read on sheet n at or below `yMin` (px of the layout from the
	 * top of its text area): { node, offset }, or null. A character counts when at least half of it
	 * stands below `yMin` (its middle at or below). A line cut there that shows less than it hides is
	 * not read: a place kept in it would let the line under it, the first one the reader reads, fall
	 * by a sheet's foot, the desk and the next sheet's head when new options break the sheet between
	 * the two (by test: 99.5 px on a phone). `onlyThere`: null when that character is on a later
	 * sheet (the sheet has no text). The page's own text only: what the engine writes (a heading's
	 * number, MADE_MARK) is written afresh at every change of options, and a place kept in it would be
	 * lost with it.
	 */
	function firstAfter(n, yMin = Number.NEGATIVE_INFINITY, onlyThere = true) {
		const { ctx } = shown;
		const { doc } = ctx;
		const root = ctx.text || ctx.root;
		if (!root) return null;
		const before = (at) => at.sheet < n || (at.sheet === n && (at.y + at.bottom) / 2 < yMin);
		// The last block that starts before that point: the text there begins in it or after it (when
		// no block starts before it, from the top).
		let from = null;
		for (const block of Array.from(root.children)) {
			const at = placeOf(block);
			if (at === null) continue;
			if (at.sheet > n || (at.sheet === n && at.y >= yMin)) break;
			from = block;
		}
		const walker = doc.createTreeWalker(root, SHOW_TEXT);
		if (from) walker.currentNode = from;
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const text = node.nodeValue;
			const start = text.search(/\S/);
			if (start < 0 || (node.parentElement && node.parentElement.closest(`[${HEAD_MARK}]`)) || madeText(node)) continue;
			const end = text.search(/\S\s*$/);
			const lastAt = placeOf(charRange(doc, node, end));
			if (lastAt === null || before(lastAt)) continue;
			const firstAt = placeOf(charRange(doc, node, start));
			if (firstAt !== null && !before(firstAt)) return onlyThere && firstAt.sheet !== n ? null : { node, offset: start };
			// The node runs on from before that point: its first character after it.
			let low = start;
			let high = end;
			while (low < high) {
				const middle = (low + high) >> 1;
				const at = placeOf(charRange(doc, node, middle));
				if (at !== null && !before(at)) high = middle;
				else low = middle + 1;
			}
			return { node, offset: low };
		}
		return null;
	}

	/** The first character of sheet n that the reader can see: { node, offset }, or null. */
	function firstOnSheet(n) {
		return firstAfter(n);
	}

	/** A place found on the sheets (firstAfter, topPlace) with what outlasts a change of options: lastingOf. */
	function lasting(found) {
		return found ? { ...found, ...lastingOf(shown.ctx.doc, found.node, found.offset) } : null;
	}

	/**
	 * True when the kept place still names a character of the page. Its node may be gone since it was kept, or hold
	 * other letters of its element (the rules of the line's end made the nodes afresh): then the character is found
	 * again by the page's letters before it, and the place names the node it stands in now.
	 */
	function placeUsable() {
		if (!place) return false;
		const stands = place.node.isConnected && place.offset < place.node.nodeValue.length;
		if (!place.home) return stands;
		const { doc } = shown.ctx;
		const now = stands ? lastingOf(doc, place.node, place.offset) : null;
		if (now && now.home === place.home && now.at === place.at) return true;
		const again = letterAt(doc, place.home, place.at);
		if (!again) return false;
		place = { ...place, ...again };
		return true;
	}

	/** The sheet the kept place lands on now, or null when it is gone. */
	function sheetOfPlace() {
		if (!placeUsable()) return null;
		return sheetOfTarget(charRange(shown.ctx.doc, place.node, place.offset));
	}

	/**
	 * True while the layout shown is still the measure's (columns, or their stack): something else (a
	 * count) may have taken it down without the pager. Then the body is no longer its size.
	 */
	function intact(going) {
		const now = going.ctx.doc.body.getBoundingClientRect();
		const sigma = going.move ? going.move.sigma : 1;
		const height = going.mode === MODES.stack ? going.layout.stackH : going.layout.H;
		return Math.abs(now.height / sigma - height) < 1 && Math.abs(now.width / sigma - going.layout.W) < 1;
	}

	// ---------------------------------------------------------------- the stack

	/** The stack's metrics for the host's box now, kept in shown.stack. */
	function measureStack() {
		const st = shown.stack;
		const { view } = hostBox();
		const boxes = shown.land ? [shown.portrait, shown.land.box] : [shown.portrait];
		st.view = view;
		st.fit = fitStack(boxes, view, st.size);
		st.sigma = st.fit.scale / shown.layout.shrink;
		st.pitch = shown.layout.rowPitch * st.sigma;
		const lastPaper = frameOf(shown.layout.sheets).h * st.fit.scale;
		// (room under the last sheet for its top to reach the top of the pane)
		st.content = st.fit.edge + (shown.layout.sheets - 1) * st.pitch + Math.max(lastPaper + st.fit.edge, view.height - st.fit.edge);
	}

	/** Where sheet n's paper is in the stack, in px of the scrolled content: { left, top, width, height, box }. */
	function paperRect(n) {
		const st = shown.stack;
		const box = frameOf(n);
		const { fit } = st;
		const left = fit.x - st.view.left;
		const width = box === shown.portrait ? fit.w : box.w * fit.scale;
		const x = box === shown.portrait ? left : left + fit.w / 2 - width / 2;
		return { left: x, top: fit.edge + (n - 1) * st.pitch, width, height: box.h * fit.scale, box };
	}

	/** The transform of <body> in the stack, for the scroll in force. */
	function stackMove() {
		const st = shown.stack;
		const box = shown.portrait;
		const tx = st.fit.x + st.fit.scale * box.left - shown.base.x;
		const ty = st.view.top + st.fit.edge - st.top + st.fit.scale * box.top - shown.base.y;
		return { tx, ty, sigma: st.sigma, css: transformCss(tx, ty, st.sigma, shown.layout.back) };
	}

	/** The sheets whose frame is drawn: those in the view and NEAR beyond it, and the one whose button has the focus. */
	function sheetsDrawn() {
		const st = shown.stack;
		const n = shown.layout.sheets;
		const from = clampSheet(Math.floor((st.top - st.fit.edge) / st.pitch) + 1 - NEAR, n);
		const to = clampSheet(Math.floor((st.top + st.view.height - st.fit.edge) / st.pitch) + 1 + NEAR, n);
		const keep = new Set();
		for (let k = from; k <= to; k += 1) keep.add(k);
		const focused = host.ownerDocument.activeElement;
		const holding = focused && host.contains(focused) ? st.turners.get(focused) : null;
		if (holding) keep.add(holding.sheet);
		return keep;
	}

	/** The sheet at the middle of the pane. */
	function middleSheet() {
		const st = shown.stack;
		const gap = st.pitch - shown.portrait.h * st.fit.scale;
		return clampSheet(Math.floor((st.top + st.view.height / 2 - st.fit.edge + gap / 2) / st.pitch) + 1, shown.layout.sheets);
	}

	/** Makes the frame of sheet n in the stack, with its turn buttons, in its place among the others. */
	function makeStackFrame(n) {
		const st = shown.stack;
		const { doc } = shown.ctx;
		const parts = makeFrame(doc, MODES.stack);
		parts.frame.setAttribute('data-sheet', String(n));
		if (frameOf(n) !== shown.portrait) parts.frame.setAttribute('data-shape', 'landscape');
		writeParts(parts, n);
		const buttons = turnersOn(n).map((entry) => makeTurner(entry));
		const entry = { n, parts, buttons, nodes: [parts.frame, ...buttons.map((one) => one.button)] };
		// (in reading order, so that Tab meets the buttons from the top; nodes already in place never move: one may have the focus)
		let next = null;
		for (const [k, other] of st.frames) if (k > n && (!next || k < next.n)) next = other;
		for (const node of entry.nodes) st.parts.sheets.insertBefore(node, next ? next.nodes[0] : st.parts.end);
		for (const one of buttons) st.turners.set(one.button, one.entry);
		return entry;
	}

	/** Puts sheet n's frame and buttons where the fit says. */
	function placeStackFrame(entry) {
		const st = shown.stack;
		const rect = paperRect(entry.n);
		sizeParts(entry.parts, rect.box, rect, st.fit.scale);
		for (const one of entry.buttons) placeTurner(one, rect, st.fit.scale);
	}

	/** Takes a frame out of the stack. */
	function dropStackFrame(entry) {
		const st = shown.stack;
		for (const one of entry.buttons) st.turners.delete(one.button);
		for (const node of entry.nodes) if (node.parentNode) node.parentNode.removeChild(node);
	}

	/** Draws the frames of the sheets in and near the view, and the desk with a hole for each paper drawn. */
	function drawStack(again = false) {
		const st = shown.stack;
		const keep = sheetsDrawn();
		let changed = again;
		for (const [n, entry] of Array.from(st.frames)) {
			if (keep.has(n)) continue;
			dropStackFrame(entry);
			st.frames.delete(n);
			changed = true;
		}
		for (const n of Array.from(keep).sort((a, b) => a - b)) {
			let entry = st.frames.get(n);
			if (!entry) {
				entry = makeStackFrame(n);
				st.frames.set(n, entry);
				placeStackFrame(entry);
				changed = true;
			} else if (again) placeStackFrame(entry);
		}
		if (!changed) return;
		// The desk reaches a sheet's step beyond the first and the last paper drawn (to the ends of the stack
		// at its ends): the view never leaves the papers drawn without a new frame, and a new desk with it.
		const drawn = Array.from(st.frames.keys()).sort((a, b) => a - b);
		const holes = drawn.map((n) => paperRect(n));
		const top = drawn[0] > 1 ? Math.max(0, holes[0].top - st.pitch) : 0;
		const lastHole = holes[holes.length - 1];
		const bottom = drawn[drawn.length - 1] < shown.layout.sheets ? Math.min(st.content, lastHole.top + lastHole.height + st.pitch) : st.content;
		const height = Math.max(0, bottom - top);
		const local = holes.map((hole) => ({ ...hole, top: hole.top - top }));
		setStyle(st.parts.desk, { top: `${top.toFixed(2)}px`, width: `${st.view.width}px`, height: `${height.toFixed(2)}px`, 'clip-path': deskPath(st.view.width, height, local) });
	}

	/**
	 * Puts the text and the papers where the scroll says, in one go: the transform of <body> and of the box that
	 * holds the papers. The outline of a piece lives in that box and moves with it.
	 */
	function placeStack(again = false) {
		const st = shown.stack;
		const move = stackMove();
		shown.move = move;
		writeTransform(move);
		setStyle(st.parts.sheets, { transform: `translateY(${(-st.top).toFixed(2)}px)` });
		drawStack(again);
		if (again && outlined) drawOutline(outlined);
	}

	/** Sets the pane's scroll (the browser keeps it inside the content) and reads back where it is. */
	function scrollTo(top) {
		const st = shown.stack;
		const most = Math.max(0, st.content - st.view.height);
		const wantedTop = Math.min(most, Math.max(0, Math.round(top)));
		host.scrollTop = wantedTop;
		const got = Number(host.scrollTop);
		st.top = Number.isFinite(got) ? got : wantedTop;
	}

	/** Builds the stack's parts in the host: the layer that stays in view, the box that moves in it, the desk, the spacer. */
	function setUpStack() {
		const { doc } = shown.ctx;
		const st = shown.stack;
		const layer = hostPart(doc.createElement('div'));
		layer.setAttribute('class', PARTS.layer);
		const sheets = doc.createElement('div');
		sheets.setAttribute('class', PARTS.sheets);
		layer.appendChild(sheets);
		const desk = part(doc, PARTS.desk, sheets);
		// (the frames and buttons go between the desk and this end, in reading order)
		const end = part(doc, PARTS.outline, sheets);
		end.setAttribute('data-end', '');
		end.setAttribute('hidden', '');
		const spacer = hostPart(part(doc, PARTS.spacer, null));
		host.appendChild(layer);
		host.appendChild(spacer);
		st.parts = { layer, sheets, desk, end, spacer };
	}

	/**
	 * Sizes the layer and the spacer for the metrics in force. The layer takes no room in the flow (as much
	 * less room after it as it is tall), so the spacer alone makes the scroll as long as the stack.
	 */
	function sizeStack() {
		const st = shown.stack;
		setStyle(st.parts.layer, { height: `${st.view.height}px`, 'margin-bottom': `${-st.view.height}px` });
		setStyle(st.parts.spacer, { height: `${st.content}px` });
	}

	/**
	 * Fits the stack to the host again (a new size of the pane, of the window, or the reader's size),
	 * keeping what stands at the top of the pane there.
	 */
	function refitStack() {
		const st = shown.stack;
		const topAt = st.fit ? (st.top - st.fit.edge) / st.fit.scale : null;
		measureStack();
		const now = shown.ctx.doc.body.getBoundingClientRect();
		shown.base = shown.move ? { x: now.left - shown.move.tx, y: now.top - shown.move.ty } : { x: now.left, y: now.top };
		sizeStack();
		if (topAt !== null) scrollTo(st.fit.edge + topAt * st.fit.scale);
		placeStack(true);
		shown.sheet = middleSheet();
	}

	/** The pane scrolled: the text and the papers follow in the same callback; the face hears of a new sheet only. */
	function scrolled() {
		if (!shown || shown.mode !== MODES.stack || shown.gone || !host) return;
		const st = shown.stack;
		const top = Number(host.scrollTop) || 0;
		if (top === st.top) return;
		st.top = top;
		placeStack();
		shown.sheet = middleSheet();
		tell();
	}

	/**
	 * The first character at the top of the pane in the stack, and how far it stands below the pane's
	 * top in px of the paper: { node, offset, dy }; null when the pane shows no text.
	 */
	function topPlace() {
		const st = shown.stack;
		const scale = st.fit.scale;
		const at = (st.top - st.fit.edge) / scale;
		const pitch = st.pitch / scale;
		const n = clampSheet(Math.floor(at / pitch) + 1, shown.layout.sheets);
		const yMin = (at - (n - 1) * pitch - frameOf(n).top) * shown.layout.shrink;
		const found = firstAfter(n, yMin, false);
		if (!found) return null;
		const rect = firstRect(charRange(shown.ctx.doc, found.node, found.offset));
		return rect ? { ...found, dy: (rect.top - st.view.top) / scale } : null;
	}

	/** Where the stack opens: the kept place at its height, else the scroll kept over a count, else the top of the sheet asked for. */
	function openStack() {
		const st = shown.stack;
		if (placeUsable()) {
			const rect = firstRect(charRange(shown.ctx.doc, place.node, place.offset));
			if (rect) {
				const dy = Number.isFinite(place.dy) ? place.dy : 0;
				scrollTo(rect.top - st.view.top + st.top - dy * st.fit.scale);
				return;
			}
		}
		if (keptTop && keptTop.sheets === shown.layout.sheets) {
			scrollTo(st.fit.edge + keptTop.at * st.fit.scale);
			return;
		}
		scrollTo((clampSheet(wanted, shown.layout.sheets) - 1) * st.pitch);
	}

	/**
	 * Checks the stack against the measure: [] when every row and block is where the measure put it,
	 * else the differences ({ what, ... }). `kids` are the children of the units' bodies with the
	 * columns they took before the switch.
	 */
	function checkStack(layout, kids) {
		const { doc } = shown.ctx;
		const body = doc.body.getBoundingClientRect();
		const { R } = shown.layout;
		const pitch = shown.layout.rowPitch;
		const row = (y) => Math.floor((y - body.top + R / 2) / pitch) + 1;
		const wrong = [];
		// (the rows the body holds at the step the rules give, H + R: the last one may be less than H tall)
		const rows = Math.floor((body.height + R - 1) / pitch) + 1;
		if (rows !== layout.sheets) wrong.push({ what: 'rows', rows, sheets: layout.sheets, height: Math.round(body.height), pitch });
		const compare = (el, want, what, i) => {
			const rects = rectsOf(el);
			const got = rects.length ? [row(rects[0].top), row(rects[rects.length - 1].top)] : null;
			if (!got || got[0] !== want[0] || got[1] !== want[1]) wrong.push({ what, i, tag: el.localName, want, got });
		};
		(Array.isArray(layout.blocks) ? layout.blocks : []).forEach((block, i) => {
			if (block && block.el && block.sheet >= 1) compare(block.el, [block.sheet, block.sheet + Math.max(1, block.spans || 1) - 1], 'block', i);
		});
		kids.forEach((kid, i) => compare(kid.el, kid.want, 'unit', i));
		return wrong;
	}

	/** The children of the units' bodies and the columns they take in the measure's layout (read before anything changes it). */
	function unitKids(ctx, layout) {
		const root = ctx.text || ctx.root;
		if (!root || typeof layout.colOfX !== 'function') return [];
		const out = [];
		for (const body of Array.from(root.querySelectorAll(`.${UNIT_BODY_CLASS}`))) {
			for (const el of Array.from(body.children)) {
				const rects = rectsOf(el);
				if (rects.length) out.push({ el, want: [layout.colOfX(rects[0].left) + 1, layout.colOfX(rects[rects.length - 1].left) + 1] });
			}
		}
		return out;
	}

	// ---------------------------------------------------------------- the turn buttons

	/** The pieces of the layout shown with their sheets (shown.pieces), read before any transform. */
	function indexPieces(ctx) {
		if (!turnLabel && !onTurn) return [];
		let list = [];
		try {
			list = piecesFrom(ctx) || [];
		} catch {
			return [];
		}
		const body = ctx.doc.body.getBoundingClientRect();
		const { layout } = shown;
		const found = [];
		for (const piece of list) {
			const el = piece && (piece.printed || piece.el);
			if (!el || !el.isConnected || typeof el.getClientRects !== 'function') continue;
			const rects = rectsOf(el);
			if (!rects.length) continue;
			let sheet;
			let lastSheet;
			let y;
			if (shown.mode === MODES.stack) {
				const rowOf = (top) => clampSheet(Math.floor((top - body.top + layout.R / 2) / layout.rowPitch) + 1, layout.sheets);
				sheet = rowOf(rects[0].top);
				lastSheet = rowOf(rects[rects.length - 1].top);
				y = rects[0].top - body.top - (sheet - 1) * layout.rowPitch;
			} else {
				const colOf = (left) => clampSheet(Math.floor((left - body.left + layout.half) / layout.pitch) + 1, layout.sheets);
				sheet = colOf(rects[0].left);
				lastSheet = colOf(rects[rects.length - 1].left);
				y = rects[0].top - body.top;
			}
			found.push({ piece, name: piece.name, kind: piece.kind, sheet, last: lastSheet, y: Math.max(0, y), offered: turnOffered(piece) });
		}
		return numberBySheet(found);
	}

	/** The pieces whose button stands on sheet n. */
	function turnersOn(n) {
		return shown.pieces.filter((entry) => entry.offered && entry.sheet === n);
	}

	/** One turn button: a button of the host's, named by the face, pressed while its piece is turned. */
	function makeTurner(entry) {
		const { doc } = shown.ctx;
		const button = hostPart(doc.createElement('button'));
		button.setAttribute('type', 'button');
		button.setAttribute('class', PARTS.turner);
		button.setAttribute('aria-pressed', entry.piece.turned ? 'true' : 'false');
		button.setAttribute('data-piece', String(entry.name));
		let name = String(entry.name);
		try {
			if (turnLabel) name = String(turnLabel(entry.piece, { n: entry.n, sheet: entry.sheet }));
		} catch {
			// the face's own trouble: the button keeps the piece's name
		}
		button.setAttribute('aria-label', name);
		button.setAttribute('title', name);
		if (typeof doc.createElementNS === 'function') {
			const svg = doc.createElementNS(SVG_NS, 'svg');
			svg.setAttribute('viewBox', '0 0 24 24');
			svg.setAttribute('aria-hidden', 'true');
			svg.setAttribute('focusable', 'false');
			const path = doc.createElementNS(SVG_NS, 'path');
			path.setAttribute('d', TURN_SIGN);
			svg.appendChild(path);
			button.appendChild(svg);
		}
		return { entry, button };
	}

	/** Puts a turn button in the right margin of its paper (`rect`, in px of its parent), level with the top of its piece. */
	function placeTurner(one, rect, scale) {
		const { box } = rect;
		const shrink = shown.layout.shrink;
		const left = rect.left + rect.width - (box.right * scale) / 2;
		const top = rect.top + (box.top + one.entry.y / shrink) * scale;
		setStyle(one.button, { left: `${left.toFixed(2)}px`, top: `${top.toFixed(2)}px` });
	}

	/** The paged mode's buttons: those of the sheet shown, in the host, over its paper. */
	function drawPagedTurners() {
		if (!shown || shown.mode !== MODES.sheets || !shown.fit) return;
		const old = shown.paged || [];
		const focused = host.ownerDocument.activeElement;
		const kept = old.find((one) => one.button === focused && one.entry.sheet === shown.sheet) || null;
		for (const one of old) if (one !== kept && one.button.parentNode) one.button.parentNode.removeChild(one.button);
		const rect = { left: shown.fit.x - Math.round(shown.hostRect.left), top: shown.fit.y - Math.round(shown.hostRect.top), width: shown.fit.w, height: shown.fit.h, box: shown.box };
		shown.paged = turnersOn(shown.sheet).map((entry) => (kept && kept.entry === entry ? kept : makeTurner(entry)));
		for (const one of shown.paged) {
			if (one !== kept) host.appendChild(one.button);
			placeTurner(one, rect, shown.fit.scale);
		}
	}

	/** The piece a turn button stands for, or null. */
	function turnerEntry(button) {
		if (!shown || !button) return null;
		if (shown.mode === MODES.stack) return shown.stack.turners.get(button) || null;
		const one = (shown.paged || []).find((item) => item.button === button);
		return one ? one.entry : null;
	}

	/** The turn button an event is about, or null. */
	function turnerOf(target) {
		const button = target && typeof target.closest === 'function' ? target.closest(`.${PARTS.turner}`) : null;
		return button && host && host.contains(button) ? button : null;
	}

	/** Draws the outline of a button's piece on the paper: one box for each of its pieces drawn. */
	function drawOutline(button) {
		clearOutline(false);
		const entry = turnerEntry(button);
		if (!entry || !shown) return;
		outlined = button;
		const { doc } = shown.ctx;
		const el = entry.piece.printed || entry.piece.el;
		const parent = shown.mode === MODES.stack ? shown.stack.parts.sheets : host;
		const origin = host.getBoundingClientRect();
		const down = shown.mode === MODES.stack ? shown.stack.top : 0;
		shown.outline = rectsOf(el).map((r) => {
			const box = hostPart(part(doc, PARTS.outline, null));
			setStyle(box, { left: `${(r.left - origin.left).toFixed(2)}px`, top: `${(r.top - origin.top + down).toFixed(2)}px`, width: `${r.width.toFixed(2)}px`, height: `${r.height.toFixed(2)}px` });
			parent.insertBefore(box, shown.mode === MODES.stack ? shown.stack.parts.end : null);
			return box;
		});
	}

	/** Takes the outline away. */
	function clearOutline(forget = true) {
		if (forget) outlined = null;
		if (!shown || !shown.outline) return;
		for (const box of shown.outline) if (box.parentNode) box.parentNode.removeChild(box);
		shown.outline = null;
	}

	/** Brings a button's piece into the pane when the button gets the focus out of view (the stack). */
	function showTurner(button) {
		if (!shown || shown.mode !== MODES.stack) return;
		const st = shown.stack;
		const top = Number.parseFloat(button.style.getPropertyValue('top'));
		if (!Number.isFinite(top)) return;
		if (top >= st.top + 4 && top <= st.top + st.view.height - 48) return;
		scrollTo(top - st.view.height / 3);
		placeStack();
		shown.sheet = middleSheet();
		tell();
	}

	/** Listens on the host: the stack's scroll, the paged mode's wheel, the turn buttons' presses, hovers and focus. */
	function listenOnHost(target) {
		if (onHost && onHost.target === target) return;
		unlistenOnHost();
		if (typeof target.addEventListener !== 'function') return;
		const scroll = () => scrolled();
		const wheelOn = (event) => {
			if (!shown || shown.mode !== MODES.sheets || event.ctrlKey) return;
			event.preventDefault();
			const move = wheel(event);
			if (move) pager.move(move);
		};
		const click = (event) => {
			const button = turnerOf(event.target);
			const entry = button ? turnerEntry(button) : null;
			if (!entry || !onTurn) return;
			event.preventDefault();
			try {
				onTurn(entry.piece);
			} catch {
				// the face's own trouble
			}
		};
		const over = (event) => {
			const button = turnerOf(event.target);
			if (button && button !== outlined) drawOutline(button);
		};
		const out = (event) => {
			const button = turnerOf(event.target);
			if (button && button === outlined && !(event.relatedTarget && button.contains(event.relatedTarget)) && host.ownerDocument.activeElement !== button) clearOutline();
		};
		const focusIn = (event) => {
			const button = turnerOf(event.target);
			if (!button) return;
			showTurner(button);
			drawOutline(button);
		};
		const focusOut = (event) => {
			const button = turnerOf(event.target);
			if (button && button === outlined) clearOutline();
		};
		target.addEventListener('scroll', scroll, { passive: true });
		target.addEventListener('wheel', wheelOn, { passive: false });
		target.addEventListener('click', click);
		target.addEventListener('pointerover', over);
		target.addEventListener('pointerout', out);
		target.addEventListener('focusin', focusIn);
		target.addEventListener('focusout', focusOut);
		onHost = { target, scroll, wheelOn, click, over, out, focusIn, focusOut };
	}

	function unlistenOnHost() {
		if (!onHost) return;
		const { target, scroll, wheelOn, click, over, out, focusIn, focusOut } = onHost;
		target.removeEventListener('scroll', scroll, { passive: true });
		target.removeEventListener('wheel', wheelOn, { passive: false });
		target.removeEventListener('click', click);
		target.removeEventListener('pointerover', over);
		target.removeEventListener('pointerout', out);
		target.removeEventListener('focusin', focusIn);
		target.removeEventListener('focusout', focusOut);
		onHost = null;
	}

	// ---------------------------------------------------------------- taking down and putting back

	/**
	 * The pager's one entry in the edition's ledger for this stay (see the header): made the first time the
	 * pager is asked about a count of this edition, and BEFORE that count begins (wants()), whether or not
	 * its sheets will be shown from it. A settle notes how long the ledger was when it ended and starts the
	 * next count from the page as enter left it only while the ledger is still that long: made after a count
	 * (when a layout was taken, or when the sheets came back after a print), the entry made every later
	 * count of the stay settle on top of the one before.
	 */
	function heldBy(ctx) {
		if (!ctx || !ctx.ledger || ledgers.has(ctx.ledger)) return;
		ledgers.add(ctx.ledger);
		ctx.ledger.undo(() => takeDown(true));
	}

	/**
	 * Takes what is shown down: the transform, the mark, the layout. Keeps the reader's place for
	 * the next open() when asked. Safe at any time and more than once; never throws (the ledger
	 * calls it).
	 */
	function takeDown(keepPlace) {
		if (!shown) return;
		const going = shown;
		if (keepPlace && going.move) {
			try {
				if (going.mode === MODES.stack) {
					// (a count of the same choices took the layout away: the same scroll will show the same text)
					keptTop = { at: (going.stack.top - going.stack.fit.edge) / going.stack.fit.scale, sheets: going.layout.sheets };
					// (where the pane shows no text of the page, there is no place: the scroll kept above, or the
					// sheet's number, holds. A long page ends on sheets that hold only what the edition wrote, its
					// list of addresses and its closing lines; kept from before, the place of the reader's last
					// choice threw them from the last sheet back to the first at the next count, a Print's too.)
					if (!going.gone && intact(going)) place = lasting(topPlace());
					else if (going.gone) place = null;
				} else if (going.mode === MODES.sheets && !going.gone && intact(going)) place = lasting(firstOnSheet(going.sheet));
			} catch {
				// the place is a kindness: without it the reader keeps the sheet's number
			}
			wanted = going.sheet;
		}
		clearOutline();
		shown = null;
		const { doc } = going.ctx;
		try {
			if (going.style.parentNode) going.style.parentNode.removeChild(going.style);
			if (going.marked) doc.documentElement.removeAttribute(PAGER_MARK);
			if (going.stage) going.stage.removeAttribute(STAGE_MARK);
		} catch {
			// gone already
		}
		for (const { box } of going.heads) {
			try {
				if (box.parentNode) box.parentNode.removeChild(box);
			} catch {
				// gone with the measure's row already
			}
		}
		// (A layout that a measure or a count took away is gone already: what the measure keeps by now is
		// not this one, it is the count's own, which open() is about to show.)
		if (!going.gone) {
			try {
				unshow(going.ctx);
			} catch (error) {
				if (going.ctx.log) going.ctx.log.issue('failed:preview', 'error', { during: 'unshow', message: messageOf(error) });
			}
		}
		markDown(going);
		tell();
	}

	/** The papers of what was shown go blank (data-down: the layer of the stack, and every paper). */
	function markDown(going) {
		if (going.frame) going.frame.frame.setAttribute('data-down', '');
		if (going.stack && going.stack.parts) {
			going.stack.parts.layer.setAttribute('data-down', '');
			for (const entry of going.stack.frames.values()) entry.parts.frame.setAttribute('data-down', '');
		}
	}

	/** Removes what the pager drew in the host. */
	function clearHost() {
		if (!host) return;
		for (const element of Array.from(host.children)) if (element.hasAttribute(PART_MARK) || element.classList.contains(PARTS.frame)) host.removeChild(element);
	}

	/**
	 * A measure took the layout away (a count while the sheets are shown): what is drawn is no longer
	 * the sheets. The paper goes blank, and in a microtask (after the count, before the browser
	 * draws) the sheets are laid out again, unless the edition is left or printing by then.
	 */
	function lost(going) {
		if (shown !== going || going.gone) return;
		going.gone = true;
		markDown(going);
		if (healing) return;
		healing = true;
		const { win } = going.ctx;
		const later = typeof win.queueMicrotask === 'function' ? (run) => win.queueMicrotask(run) : (run) => Promise.resolve().then(run);
		later(() => {
			healing = false;
			if (closed || printing || !shown || !shown.gone || !host) return;
			if (!edition || !edition.entered || edition.ctx !== shown.ctx) return;
			pager.open(edition.ctx, host);
		});
	}

	/**
	 * Hears when the measure's kept layout is taken away by anyone: the undo the measure keeps for
	 * unshow() is wrapped, so the pager knows in the same instant. (Its own takeDown() lets go of
	 * `shown` first, so the pager does not hear itself.)
	 */
	function hearOfLoss(ctx, going) {
		const kept = ctx.cache && typeof ctx.cache.get === 'function' ? ctx.cache.get(KEPT_LAYOUT) : null;
		if (!kept || typeof kept.undo !== 'function') return;
		const undo = kept.undo;
		kept.undo = () => {
			try {
				unrule(going);
				undo();
			} finally {
				lost(going);
			}
		};
	}

	/**
	 * The pager's own rules off (its style element stays where it is, switched off), BEFORE the measure's layout
	 * goes. They hold <body> as a fixed box and, in the stack, set its columns in rows of a sheet's height, and
	 * they are right only on top of the measure's columns. Left on a <body> whose own width and columns were
	 * gone, they had the browser lay the whole page out as one fixed box of rows, and twice: as the measure
	 * took its layout away (it asks for a layout there), and at the next reading of the page. On a page of 40
	 * sheets with long tables that was 22 s of the 28 a count took, on another machine a minute, for a count
	 * that takes 0.2 s without them (by profile; the press of Print in the options step stood still that
	 * long). Nothing reads these rules any more once the layout is gone: whoever lays the sheets out again
	 * (open) makes the element anew.
	 */
	function unrule(going) {
		try {
			going.style.disabled = true;
		} catch {
			// gone already
		}
	}

	/**
	 * A print begins (A PRINT in the header): what is shown comes down, and from now until the print is over
	 * nothing is laid out. Called by the edition before its own count for the print, and by the pager's own
	 * beforeprint listener; the second call of one print does nothing. Where the pager has nothing on the page
	 * and no pane to show sheets in, a print is none of its business. Never throws.
	 */
	function printBegins() {
		if (closed) return;
		if (printing) {
			// (A print that begins before the sheets of the print before it are back: that print is over and this
			// one is on, so the try to bring them back is called off. Left pending, it laid the sheets out in the
			// middle of this print, by its own timer.)
			if (restoring !== null && listening) {
				listening.win.clearTimeout(restoring);
				restoring = null;
			}
			// (and it is waited for from its own beginning: held against the first one's, a move in the first moments
			// of this print was taken for its end, and the sheets were laid out in it)
			if (listening) began = clock(listening.win);
			return;
		}
		const standing = Boolean(host && edition && edition.entered);
		if (!shown && !standing) return;
		// (the end of the print has to be heard: the listeners are added at the first sheets shown, and a print can come before them)
		const win = shown ? shown.ctx.win : edition.ctx ? edition.ctx.win : null;
		if (!listening && win) listen(win);
		if (!listening) return;
		printing = true;
		began = clock(listening.win);
		owed = Boolean(shown);
		if (shown) takeDown(true);
	}

	/** The window's clock, ms; 0 where it has none (every move counts then, as it did). */
	function clock(win) {
		try {
			return win.performance.now();
		} catch {
			return 0;
		}
	}

	function listen(win) {
		if (listening) return;
		// A print event that arrives while a phase of the edition runs is a piece's own: the code editor's form
		// sends a "beforeprint" and an "afterprint" at every enter, to have each editor refresh its print copy
		// (forms/editor.js > poke). The edition's own listeners do not hear those (lifecycle.js: engine.busy), and
		// neither does the pager: taken for a print, they marked the pager as printing through the count that
		// followed in the same go, the count's layout was not taken, and the sheets were laid out a second time
		// when that "print" was over (a tenth of a second on a public page of nine editors, at every choice that
		// was printed in the same moment).
		const own = () => Boolean(edition && edition.busy);
		const before = () => {
			if (!own()) printBegins();
		};
		// The sheets back after a print: tried in a task of its own (see the header), again while it fails.
		const restore = () => {
			restoring = null;
			if (!printing || closed) return;
			const paper = typeof win.matchMedia === 'function' && win.matchMedia('print').matches;
			if (!paper) {
				printing = false;
				// (nothing stood as the print began and nobody asked for the sheets since: the count that is on its way shows them)
				if (!edition || !edition.entered || !host || !owed) return;
				pager.open(edition.ctx, host);
				if (shown) return;
				// (not laid out: still the print's, and the next try's)
				printing = true;
			}
			restored += 1;
			if (restored < RESTORE.tries) restoring = win.setTimeout(restore, RESTORE.everyMs);
		};
		const after = () => {
			if (own() || !printing || restoring !== null) return;
			restored = 0;
			restoring = win.setTimeout(restore, 0);
		};
		// A move of the reader's while the sheets are still down for a print: the print is over. Unless it began
		// less than PRINT_WAIT_MS ago: the browser may still be waiting for a face, its dialog not up, and the
		// sheets put back now would be what it prints (faces.js > PRINT_WAIT_MS).
		const back = (event) => {
			if (!printing || event.isTrusted === false) return;
			const now = clock(win);
			if (now > 0 && now - began < PRINT_WAIT_MS) return;
			after();
		};
		// The window resized, or the page scrolled under the options step (the column moves with it).
		const resize = (event) => {
			if (shown && !shown.gone && (event.type === 'resize' || event.target === shown.ctx.doc || event.target === shown.ctx.win)) fit();
		};
		// Capturing, at the window: they hear the page's scroll, which the edition keeps from the page's own
		// listeners. (Capturing does NOT put the print listeners before the edition's own, which counts: a
		// window's listeners are called in the order they were added. The edition tells the pager itself.)
		win.addEventListener('beforeprint', before, true);
		win.addEventListener('afterprint', after, true);
		for (const type of BACK) win.addEventListener(type, back, { capture: true, passive: true });
		win.addEventListener('resize', resize, true);
		win.addEventListener('scroll', resize, { capture: true, passive: true });
		listening = { win, before, after, back, resize };
	}

	function unlisten() {
		if (!listening) return;
		const { win, before, after, back, resize } = listening;
		if (restoring !== null) win.clearTimeout(restoring);
		restoring = null;
		win.removeEventListener('beforeprint', before, true);
		win.removeEventListener('afterprint', after, true);
		for (const type of BACK) win.removeEventListener(type, back, { capture: true, passive: true });
		win.removeEventListener('resize', resize, true);
		win.removeEventListener('scroll', resize, { capture: true, passive: true });
		listening = null;
	}

	function watch(win) {
		if (watcher || !win.ResizeObserver) return;
		watcher = new win.ResizeObserver(() => {
			if (shown && !shown.gone) fit();
		});
		watcher.observe(host);
	}

	function unwatch() {
		if (watcher) watcher.disconnect();
		watcher = null;
	}

	/**
	 * Marks the element under <body> that holds the host (STAGE_MARK) and returns it; null where the host is
	 * not under <body>, or that element carries the mark already (it is then somebody else's to take off).
	 */
	function markStage(doc) {
		const { body } = doc;
		if (!body) return null;
		let top = host;
		while (top && top.parentNode && top.parentNode !== body) top = top.parentNode;
		if (!top || top.nodeType !== 1 || top.parentNode !== body || top.hasAttribute(STAGE_MARK)) return null;
		top.setAttribute(STAGE_MARK, '');
		return top;
	}

	/** The style element of the pager's own: one rule, in @media screen, that holds the transform (and BODY_RULE); the stack's after it. */
	function makeStyle(doc) {
		const style = doc.createElement('style');
		style.setAttribute('data-pe-gen', '');
		style.setAttribute(PAGER_MARK, '');
		const text = doc.createTextNode(`@media screen { html[${PAGER_MARK}] body { ${BODY_RULE} } }`);
		style.appendChild(text);
		return { style, text };
	}

	/** Writes the style element's rules afresh: the body's rule (no transform yet), then `extra`. */
	function writeRules(extra) {
		shown.extra = extra;
		shown.styleText.nodeValue = `@media screen { html[${PAGER_MARK}] body { ${BODY_RULE} }${extra} }`;
		shown.rule = ruleOf(shown.style);
	}

	/** The rule inside the pager's style element, when the browser gives its style sheet. */
	function ruleOf(style) {
		const media = style.sheet && style.sheet.cssRules && style.sheet.cssRules[0];
		return media && media.cssRules && media.cssRules[0] ? media.cssRules[0] : null;
	}

	/**
	 * Turns the kept columns into the stack and checks it; on any difference takes the stack's rules
	 * off again (and logs why). Returns the mode it ends in.
	 */
	function trySwitch(ctx, layout, kids) {
		const H = shown.layout.H;
		const { shrink } = shown.layout;
		const area = shown.layout.H / shrink;
		const portrait = shown.portrait;
		// The gap between two rows: the paper's margins and the desk between two papers, in px of the layout.
		const R = Math.round(shrink * (portrait.h + DESK_GAP - area) * LAYOUT_UNIT) / LAYOUT_UNIT;
		const land = layout.landscape && layout.landscape.h > 0 ? layout.landscape : null;
		const landH = land ? land.h * (land.scale > 0 ? land.scale : shrink) : 0;
		// The unit's paper stands centred like the portrait one: its column moves left by the difference.
		const landBox = shown.land ? shown.land.box : null;
		const shift = landBox ? shrink * (portrait.left - portrait.w / 2 - (landBox.left - landBox.w / 2)) : 0;
		Object.assign(shown.layout, { R, landH, shift: Math.round(shift * LAYOUT_UNIT) / LAYOUT_UNIT });
		ctx.doc.documentElement.setAttribute(PAGER_MARK, MODES.stack);
		writeRules(stackRules(shown.layout));
		const body = ctx.doc.body.getBoundingClientRect();
		shown.layout.stackH = body.height;
		// The rows' step: a column's height and the gap, in layout units (the browser keeps a length to them).
		// Where every row is whole (the last one too) the step is read off the body itself, to the last fraction
		// of a unit, so that the papers stand on their rows however long the stack.
		const step = Math.round(H * LAYOUT_UNIT) / LAYOUT_UNIT + R;
		const read = (body.height + R) / Math.max(1, layout.sheets);
		shown.layout.rowPitch = Math.abs(read - step) < 1 / LAYOUT_UNIT ? read : step;
		let wrong;
		try {
			wrong = checkStack(layout, kids);
		} catch (error) {
			wrong = [{ what: 'error', message: messageOf(error) }];
		}
		if (wrong.length === 0) return MODES.stack;
		if (ctx.log) {
			ctx.log.issue('preview:stack-mismatch', 'warn', {
				sheets: layout.sheets,
				height: Math.round(body.height),
				step: shown.layout.rowPitch,
				blocks: Array.isArray(layout.blocks) ? layout.blocks.length : 0,
				kids: kids.length,
				wrong: wrong.length,
				first: wrong.slice(0, MISMATCH_NAMED),
			});
		}
		ctx.doc.documentElement.setAttribute(PAGER_MARK, MODES.sheets);
		writeRules('');
		return MODES.sheets;
	}

	/** Lays out and draws; throws on trouble (open() catches). */
	function build(ctx, mode, layout) {
		const { win, doc } = ctx;
		const html = doc.documentElement;
		// (the children of the units' bodies, read in the measure's own layout, before anything changes it)
		const kids = mode === MODES.stack ? unitKids(ctx, layout) : [];
		const { style, text } = makeStyle(doc);
		shown = {
			ctx,
			mode,
			layout: { W: layout.W, H: layout.H, pitch: layout.pitch, sheets: layout.sheets, shrink: layout.shrink > 0 ? layout.shrink : 1, back: layout.back > 0 ? layout.back : 1, half: (layout.pitch - layout.W) / 2, R: 0, rowPitch: layout.H, stackH: layout.H },
			style,
			styleText: text,
			rule: null,
			extra: '',
			marked: true,
			stage: null,
			sheet: 1,
			scroll: 0,
			scrollEnd: 0,
			columnHeight: layout.H,
			move: null,
			heads: [],
			pieces: [],
			paged: [],
			outline: null,
			stack: null,
			ms: null,
		};
		// From here on everything is taken back by takeDown(), which the edition's ledger holds: one
		// entry for each stay, so that showing the sheets again after a count adds nothing to it.
		heldBy(ctx);
		html.setAttribute(PAGER_MARK, mode);
		shown.stage = markStage(doc);
		registerScale(win);
		doc.head.appendChild(style);
		shown.rule = ruleOf(style);
		const area = { w: shown.layout.W / shown.layout.shrink, h: shown.layout.H / shown.layout.shrink };
		const inches = marginInches(win, html);
		const notes = html.hasAttribute(NOTES_MARK) ? NOTE_ROOM_PX : 0;
		shown.box = sheetBox(paperOf(ctx.options), area, inches, notes);
		shown.portrait = shown.box;
		shown.land = mode === MODES.scroll ? null : landscapeOf(layout, paperOf(ctx.options), inches, notes);
		if (mode === MODES.stack) {
			shown.mode = trySwitch(ctx, layout, kids);
			mode = shown.mode;
		}
		setFlag(host, STACK_MARK, mode === MODES.stack);
		// (Paged: the columns' step is then the landscape column's: the gap after a landscape column splits two columns.)
		if (shown.land && mode === MODES.sheets) shown.layout.half = (shown.layout.pitch - (shown.land.box.area.w - notes) * shown.layout.shrink) / 2;
		// The heads paper repeats, drawn in the layout as it is now shown (no transform yet).
		if (mode !== MODES.scroll && Array.isArray(layout.repeats) && layout.repeats.length > 0) {
			try {
				drawHeads(win, doc, layout.repeats, shown.heads);
			} catch (error) {
				for (const { box } of shown.heads.splice(0)) if (box.parentNode) box.parentNode.removeChild(box);
				if (ctx.log) ctx.log.issue('failed:preview', 'warn', { during: 'heads', message: messageOf(error) });
			}
		}
		if (mode === MODES.scroll) shown.columnHeight = doc.body.getBoundingClientRect().height;
		shown.described = mode === MODES.scroll ? null : describe(ctx) || null;
		shown.pieces = mode === MODES.scroll ? [] : indexPieces(ctx);
		if (mode === MODES.stack) {
			if (size === null) size = hostBox().view.width < EDGE.narrowBelow ? SIZES.width : SIZES.whole;
			shown.stack = { size, top: 0, fit: null, view: null, sigma: 1, pitch: 0, content: 0, parts: null, frames: new Map(), turners: new Map() };
			setUpStack();
			measureStack();
			const now = doc.body.getBoundingClientRect();
			shown.base = { x: now.left, y: now.top };
			sizeStack();
			host.scrollTop = 0;
			placeStack();
			openStack();
			placeStack(true);
			shown.sheet = middleSheet();
			const kept = placeUsable() ? sheetOfPlace() : null;
			if (kept !== null && !Number.isFinite(place.dy)) shown.sheet = kept;
			keptTop = null;
			return;
		}
		drawFrame();
		fit();
		const kept = mode === MODES.sheets ? sheetOfPlace() : null;
		shown.sheet = mode === MODES.sheets ? clampSheet(kept !== null ? kept : wanted, shown.layout.sheets) : 1;
		showFrame(shown.sheet);
		writeFurniture(shown.sheet);
		drawPagedTurners();
	}

	/** Moves sheet n into the paper, fitting the paper to the pane again when sheet n has the other shape. */
	function showFrame(n) {
		const box = frameOf(n);
		if (box === shown.box) {
			moveTo(n);
			return;
		}
		shown.box = box;
		fit();
	}

	/** Moves a scrolled column to px of the layout. */
	function scrollLayout(px) {
		if (!shown || shown.mode !== MODES.scroll) return last;
		shown.scroll = Math.min(shown.scrollEnd, Math.max(0, Number(px) || 0));
		moveTo(shown.sheet);
		return tell();
	}

	/** The paper of sheet n in px of the window (the stack: wherever it is scrolled). */
	function paperOnScreen(n) {
		const st = shown.stack;
		const rect = paperRect(n);
		return { left: st.view.left + rect.left, top: st.view.top + rect.top - st.top, width: rect.width, height: rect.height };
	}

	const pager = {
		/**
		 * Lays the edition out and shows it in `target` (the preview pane): where the reader's place
		 * is, else as the stack stood, else the sheet shown last, else sheet 1. Called again after every
		 * option change and every count, with the edition's new ctx; a call while shown lays out afresh.
		 * `given` is a layout the measure keeps already (take(): the count's own): shown as it stands, in
		 * place of a measure of the pager's own. While a print is on nothing is laid out: the sheets are
		 * shown when it is over. Returns the state; never throws.
		 */
		open(ctx = edition ? edition.ctx : null, target = host, given = null) {
			if (closed || !ctx || !target) return tell();
			// (A PRINT: nothing is laid out until it is over. The sheets are owed then.)
			if (printing) {
				owed = true;
				return tell();
			}
			const started = ctx.win.performance.now();
			// (A layout of the pager's own, for the count that stands: the edition is told first, while the page
			// stands as the edition left it, so that a page that changed since that count is counted anew once
			// these sheets are up. Before anything of the pager's goes on: its mark alone gives the article
			// another width (print/_page.scss), and a height read under it was another for that reason only.
			// lifecycle.js > WHAT CAME WHILE NOBODY WATCHED.)
			if (!given && edition && typeof edition.puttingUp === 'function') edition.puttingUp();
			if (shown) takeDown(true);
			clearHost();
			host = target;
			clearHost();
			const mode = ctx.caps && ctx.caps.exactCount === false ? MODES.scroll : stackable(ctx.win) ? MODES.stack : MODES.sheets;
			const html = ctx.doc.documentElement;
			// The mark goes on first, with no mode yet: while the measure turns the print rules on, the
			// stylesheet keeps the options step on screen (and the focus where the reader left it).
			html.setAttribute(PAGER_MARK, '');
			let layout = given;
			if (!layout) {
				try {
					layout = measure(ctx, { show: true });
				} catch (error) {
					if (ctx.log) ctx.log.issue('failed:preview', 'error', { during: 'measure', message: messageOf(error) });
				}
			}
			if (!usable(layout)) {
				try {
					unshow(ctx);
				} catch {
					// nothing was left up
				}
				html.removeAttribute(PAGER_MARK);
				if (layout && ctx.log) ctx.log.issue('failed:preview', 'warn', { during: 'measure', message: 'no columns to show' });
				return tell();
			}
			try {
				build(ctx, mode, layout);
			} catch (error) {
				if (ctx.log) ctx.log.issue('failed:preview', 'error', { during: 'open', message: messageOf(error) });
				takeDown(false);
				clearHost();
				return tell();
			}
			hearOfLoss(ctx, shown);
			watch(ctx.win);
			listen(ctx.win);
			listenOnHost(host);
			laid += 1;
			shown.ms = Math.round((ctx.win.performance.now() - started) * 10) / 10;
			if (ctx.log) ctx.log.step('preview', shown.ms, { mode: shown.mode, sheets: shown.layout.sheets, sheet: shown.sheet, ...(given ? { from: 'count' } : {}) });
			return tell(true);
		},

		/**
		 * The pane the sheets will be shown in, told before any are laid out: from then on a count hands
		 * the pager its own layout (wants, take) and the first sheets shown are that count's. Nothing is
		 * laid out or drawn. Returns the state.
		 */
		stand(target) {
			if (closed || !target || host === target) return last;
			if (shown) takeDown(true);
			clearHost();
			host = target;
			return last;
		},

		/**
		 * True when a count of `ctx` made now should leave its last layout up for take(): there is a pane
		 * to show it in, nothing is printing, and the edition is the pager's, entered with this ctx. Asked
		 * before EVERY count of the edition, one made for a print too (lifecycle.js count()).
		 */
		wants(ctx) {
			const mine = Boolean(ctx && !closed && host && host.isConnected !== false && edition && edition.entered && edition.ctx === ctx);
			// (Asked before the count's settle begins: the ledger's entry is made now, not when the layout is taken.
			// While a print is on as well: its count is shown to nobody, and the sheets that come back when it is
			// over are shown on this very ledger.)
			if (mine) heldBy(ctx);
			return mine && !printing;
		},

		/**
		 * Shows the sheets from the layout a count kept (lifecycle.js count(), measure/settle.js `show`):
		 * the settle's result with what `show` adds, which is what a measure of the pager's own gives. The
		 * page is not laid out again. True when the sheets are shown from it; false when they are not (the
		 * caller takes the layout away: nothing may stay up that nobody shows).
		 */
		take(ctx, layout) {
			if (!pager.wants(ctx)) return false;
			pager.open(ctx, host, layout);
			return Boolean(shown && !shown.gone && shown.ctx === ctx);
		},

		/**
		 * open() for a caller that only wants the sheets shown: nothing happens while they are shown in
		 * `target` for this ctx (the options step asks after every change and every count, and the
		 * pager may have put them back already). Returns the state; never throws.
		 */
		keep(ctx = edition ? edition.ctx : null, target = host) {
			if (shown && !shown.gone && shown.ctx === ctx && host === target) {
				let whole = false;
				try {
					whole = intact(shown);
				} catch {
					// not to be read: laid out again
				}
				if (whole) return last;
			}
			return pager.open(ctx, target);
		},

		/**
		 * Takes the layout down and keeps the reader's place, for the next open(): the options step
		 * calls it before it changes an option or leaves the edition, and the edition before a count
		 * made while the sheets are shown. The paper stays, blank.
		 */
		down() {
			takeDown(true);
			return last;
		},

		/**
		 * A print begins: the edition says so before it counts for it (lifecycle.js onBeforePrint). The
		 * sheets come down and nothing is laid out until the print is over (A PRINT in the header).
		 * Returns the state; never throws.
		 */
		before() {
			try {
				printBegins();
			} catch {
				// the print goes on with the page as it is
			}
			return last;
		},

		/** Shows sheet n: the stack scrolls its top to the top of the pane (scrolled: the place where sheet n would begin). Returns the state. */
		show(n) {
			if (!shown) return last;
			if (shown.mode === MODES.scroll) return scrollLayout(((clampSheet(n, Number.MAX_SAFE_INTEGER) || 1) - 1) * shown.layout.H);
			const sheet = clampSheet(n, shown.layout.sheets);
			if (shown.mode === MODES.stack) {
				wanted = sheet;
				place = null;
				scrollTo((sheet - 1) * shown.stack.pitch);
				placeStack();
				// (the sheet asked for, whatever stands at the middle: until the reader scrolls)
				shown.sheet = sheet;
				return tell();
			}
			if (sheet === shown.sheet) return last;
			shown.sheet = sheet;
			wanted = sheet;
			place = null;
			showFrame(sheet);
			writeFurniture(sheet);
			drawPagedTurners();
			return tell();
		},

		next() {
			if (!shown) return last;
			return shown.mode === MODES.scroll ? scrollLayout(shown.scroll + shown.layout.H) : pager.show(shown.sheet + 1);
		},

		previous() {
			if (!shown) return last;
			return shown.mode === MODES.scroll ? scrollLayout(shown.scroll - shown.layout.H) : pager.show(shown.sheet - 1);
		},

		first() {
			if (!shown) return last;
			return shown.mode === MODES.scroll ? scrollLayout(0) : pager.show(1);
		},

		last() {
			if (!shown) return last;
			return shown.mode === MODES.scroll ? scrollLayout(shown.scrollEnd) : pager.show(shown.layout.sheets);
		},

		/** The stub's name for show(). */
		go(n) {
			return pager.show(n);
		},

		/** Does a move by its name: 'previous', 'next', 'first' or 'last' (as moveOfKey and moveOfSwipe give them). */
		move(name) {
			return MOVES.includes(name) ? pager[name]() : last;
		},

		/** The scrolled column only: moves it by px of the screen (positive: further down the page). */
		scrollBy(px) {
			if (!shown || shown.mode !== MODES.scroll) return last;
			return scrollLayout(shown.scroll + (Number(px) || 0) / (shown.fit.scale / shown.layout.shrink));
		},

		/** The stack's size: SIZES.whole (every sheet whole in the pane) or SIZES.width (the widest as wide as the pane, at most life size). Returns the state. */
		setSize(kind) {
			const next = kind === SIZES.width ? SIZES.width : SIZES.whole;
			size = next;
			if (!shown || shown.mode !== MODES.stack || shown.stack.size === next) return last;
			shown.stack.size = next;
			if (!shown.gone) refitStack();
			return tell();
		},

		/**
		 * The sheet an element is on: as shown while sheets are shown; else from the last count
		 * (edition.measured's blocks); null when that is not known, or not exactly (a browser that
		 * cannot count sheets).
		 */
		where(element) {
			if (!element || element.nodeType !== 1) return null;
			if (shown && shown.mode !== MODES.scroll && shown.move && !shown.gone) return sheetOfTarget(element);
			const ctx = edition ? edition.ctx : null;
			if ((shown && shown.mode === MODES.scroll) || (ctx && ctx.caps && ctx.caps.exactCount === false)) return null;
			const blocks = edition && edition.measured && Array.isArray(edition.measured.blocks) ? edition.measured.blocks : [];
			const block = blocks.find((entry) => entry && entry.el && (entry.el === element || entry.el.contains(element)));
			return block && block.sheet >= 1 ? block.sheet : null;
		},

		/**
		 * The first and the last sheet an element is drawn on, as shown: [first, last]; null when it
		 * is not laid out or the sheets are not shown.
		 */
		sheetsOf(element) {
			if (!element || element.nodeType !== 1 || !shown || shown.mode === MODES.scroll || !shown.move) return null;
			const found = rectsOf(element).map((rect) => {
				if (shown.mode === MODES.stack) {
					const top = (rect.top - shown.base.y - shown.move.ty) / shown.move.sigma;
					return clampSheet(Math.floor((top + shown.layout.R / 2) / shown.layout.rowPitch) + 1, shown.layout.sheets);
				}
				return clampSheet(columnAt(rect.left) + 1, shown.layout.sheets);
			});
			return found.length ? [Math.min(...found), Math.max(...found)] : null;
		},

		/**
		 * A wide piece as the preview shows it (by its name, measure/landscape.js): { kind, sheet, last, n,
		 * offered }, n its number among the pieces of its kind on that sheet; null when none is shown.
		 */
		pieceAt(name) {
			const entry = shown ? shown.pieces.find((one) => one.name === name) : null;
			return entry ? { kind: entry.kind, sheet: entry.sheet, last: entry.last, n: entry.n, offered: entry.offered } : null;
		},

		/** Gives the focus to a piece's turn button (its sheet drawn first). Returns true when it did. */
		focusTurn(name) {
			if (!shown) return false;
			const entry = shown.pieces.find((one) => one.name === name && one.offered);
			if (!entry) return false;
			let button = null;
			if (shown.mode === MODES.stack) {
				if (!shown.stack.frames.has(entry.sheet)) pager.show(entry.sheet);
				for (const [element, of] of shown.stack.turners) if (of === entry) button = element;
			} else if (shown.mode === MODES.sheets) {
				if (shown.sheet !== entry.sheet) pager.show(entry.sheet);
				const one = (shown.paged || []).find((item) => item.entry === entry);
				button = one ? one.button : null;
			}
			if (!button) return false;
			button.focus({ preventScroll: true });
			return true;
		},

		/**
		 * The element of the article drawn at a point of the screen (clientX, clientY), or null: the
		 * innermost one whose box holds the point, on a paper drawn there. The page is inert under the
		 * options step, so the browser's own hit test never reaches it; the diagnostics tool asks here.
		 */
		elementAt(x, y) {
			if (!shown || !shown.move || !shown.ctx.root || shown.gone) return null;
			const inside = (paper) => x >= paper.left && x <= paper.left + paper.width && y >= paper.top && y <= paper.top + paper.height;
			if (shown.mode === MODES.stack) {
				if (!Array.from(shown.stack.frames.keys()).some((n) => inside(paperOnScreen(n)))) return null;
			} else if (!inside({ left: shown.fit.x, top: shown.fit.y, width: shown.fit.w, height: shown.fit.h })) return null;
			const holds = (element) => Array.from(element.getClientRects()).some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);
			let found = null;
			let level = Array.from(shown.ctx.root.children);
			while (level.length > 0) {
				const hit = level.find(holds);
				if (!hit) break;
				// A copy of a table's head stands for the head itself, which paper repeats there.
				const copied = shown.heads.find((one) => one.box === hit);
				if (copied) return copied.head;
				found = hit;
				level = Array.from(hit.children);
			}
			return found;
		},

		/** Fits the paper to the host again (for a change of its box that no observer saw). */
		refit() {
			if (shown && !shown.gone) fit();
			return tell();
		},

		/** The element the preview is drawn in (the diagnostics tool listens there), or null. */
		get host() {
			return host;
		},

		/** Where the paper of the sheet in the state is drawn, in px of the window: { left, top, width, height }; null while nothing is shown. */
		get paper() {
			if (!shown) return null;
			if (shown.mode === MODES.stack) return shown.stack.fit ? paperOnScreen(shown.sheet) : null;
			if (!shown.fit) return null;
			return { left: shown.fit.x, top: shown.fit.y, width: shown.fit.w, height: shown.fit.h };
		},

		/** Takes the preview down and lets go of the host: nothing of it stays on the page or in the host. */
		close() {
			closed = true;
			takeDown(false);
			clearHost();
			if (host) host.removeAttribute(STACK_MARK);
			unwatch();
			unlisten();
			unlistenOnHost();
			place = null;
			keptTop = null;
			host = null;
			return tell();
		},

		get state() {
			return last;
		},
		/** How many times the sheets were laid out and shown: it rises when a count put them up afresh. */
		get laid() {
			return laid;
		},
		get sheet() {
			return last.sheet === null ? 1 : last.sheet;
		},
		get sheets() {
			return last.sheets;
		},
		get mode() {
			return last.mode;
		},
		get exact() {
			return last.exact;
		},
		/** The stack's size (SIZES), or null outside the stack. */
		get size() {
			return last.size;
		},
	};
	return pager;
}
