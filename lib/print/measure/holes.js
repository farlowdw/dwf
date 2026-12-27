/**
 * measure/holes.js: holes. A block that stays whole (a picture, a short listing, a box, a formula) and
 * does not fit what is left of a sheet moves to the next one, and leaves the foot of its sheet empty
 * behind it: a hole when more than HOLE of the sheet is empty, a short foot from NEAR on. (Not a sheet that
 * ends before a break the page asks for, an author's or the reader's "each section on a new sheet", nor the
 * sheet before a landscape one: those end where they were told to, and are no holes.) Three things
 * can bring the block back, tried in this order, and what none of them helps is listed, with why:
 *   a picture is drawn a little smaller (never under FIT_MIN of its size; for a short foot never under
 *   NEAR_FIT_MIN; a picture sized by a frame around it is drawn smaller through the frame, down to the
 *   frame's own least: FRAME_MARK). The larger the hole, the further a picture may go, down to FIT_FLOOR
 *   where the hole is SLIDE_TO of the sheet, and only as far as its own detail stays legible (legibleAt):
 *   half a sheet left empty is the worse of the two. And a picture that misses its smallest share by
 *   little is tried once more with the sheet's spaces drawn smaller too (fitWithSqueeze);
 *   the sheet is SQUEEZED: the spaces between its blocks, and between those of what moved, are drawn at
 *   a share of their size (never under SQUEEZE_MOST), just as much as the block misses by: most blocks
 *   that move miss by a few lines (on a page of 44 sheets, six of nine short feet by under 5% of a
 *   sheet). Lines, type and the boxes themselves stay as they are;
 *   a listing held whole for its length (measure/boxes.js > keepWhole) that leaves a hole may break
 *   after all: it has the lines for a clean cut (RELEASE_LINES). So may a box held whole, where the
 *   hole's room takes a first piece worth having (RELEASE_ROOM) and the sheet's foot is then filled
 *   (RELEASE_LEAVES): a box stays whole as long as that costs less than a hole. A listing held whole
 *   inside such a box, standing where the sheet would end, is let break with it (listingAcross). And a
 *   box held whole that is itself HELD TO THE BLOCK, a quotation whose last words announce the listing
 *   under it (measure/keeps.js), is no cause by itself and was asked nothing: where it does not fit the
 *   room it is let break by the same measures, its hold as it is (hole.held, releaseHeld). The browser
 *   cuts it two lines before its end, and those lines open the next sheet over the block they announce.
 *   Before any text lets go: seen on a deck of cards in the large size, where a sentence let go of such a
 *   quotation, a fifth of the sheet stayed empty under it, and the page came to a sheet more and two
 *   holes that it does not have with the quotation cut.
 * Where none of the three brings the block back, the text before it may still stay behind: a line that
 * announces a picture is held to it (measure/keeps.js), and with it the heading and the lines above, so a
 * picture that does not fit took them all along and left the hole. The line lets go of the picture where
 * the text then ends the hole's sheet and leaves its foot no emptier than LEAD_LEAVES: the text ends one
 * sheet and the picture opens the next, as in any book (releaseLead). So does the sentence that runs on into
 * a displayed formula too tall for what is left (PARTS_FORMULA): a typesetter would not turn the page there
 * and would leave the foot empty, and a foot a quarter empty or more is the worse of the two on these pages.
 * Never a heading, a label or a title set as a list: those lead what stands under them. And not a text of
 * fewer than HEAD_LINES lines that stands right under one of those: a heading with one line under it at the
 * foot of a sheet, and what the line announces on the next, reads worse than the hole, which before a heading
 * reads as the end of a part (seen on a page of the mathematics site: a heading, "Consider the following:",
 * and the formula overleaf). The text that let go carries MARKS.parted, so that the diagnostics do not tell
 * of it as a fault.
 * And where the block cannot stand under its text on any sheet (a picture as tall as a sheet, under a heading
 * and three lines), the hold has only sent the text to a sheet of its own, the block to the one after: the
 * text goes BACK to the sheet it came from where that has the room, before anything is drawn smaller for it
 * (hole.back). The page has a sheet less, and the block its own size.
 *
 * A HOLE WITH NO BLOCK TO NAME (the run)
 *   What does not come back need not be a whole block: a heading, the label of a card, a sentence that
 *   announces a list and the list's first two items are tied one to the next, and the page can be cut nowhere
 *   among them. Such a RUN is read from what the stylesheets ask (runAt) where no whole block is the cause, or
 *   the first one stands further down the next sheet than the hole has room: how far it reaches, and by how
 *   much it misses the room (runOf). Then the sheet's spaces and the run's own are drawn smaller, as for a
 *   block; and where they do not give enough, the hold between two items of the list is let go, so that the
 *   run ends an item sooner (releaseItem), never where that item would end the sheet as a heading with fewer
 *   than HEAD_LINES lines under it. A run the reading has fit, and that did not come back, is left alone:
 *   something no rule tells of holds it.
 *
 * THE BOXES OF A SITE (measure/siteBoxes.js)
 *   A box that goes on over the edge of a sheet is closed there, where it has its padding and rule on every
 *   piece: what stays on the sheet needs that edge under it (closingEdges), a card 5 px, a note 4. A block
 *   that fits by itself and not with them is the cause of its hole. And a container the edition has taken the
 *   box from (THROUGH) is looked through: its children stand in its place, for what opens a sheet, for what
 *   stands before a block and for the spaces of a sheet.
 *
 * A TEXT CUT BY ITS OWN HOLD
 *   A text held to a block that does not fit under it is cut by the browser two lines before its end: no
 *   better place is left to it. The sheet then stops in the middle of a sentence, over the very room the
 *   sentence's end would stand in, and the two lines open the next sheet above the block. That reads as a
 *   fault of the print, at a short foot as at a hole (every one of eight readers of the printed sheets told
 *   of it). So where what brings the block back does not help (a picture a little smaller, the sheet's spaces:
 *   both leave the text and its block together, and are tried first), the text lets go: it ends its sheet
 *   whole, and the block opens the next one (tornAt, hole.torn; closed with parted and torn). What it leaves
 *   under it is what the block could not fill, less its own two lines: where that is still a hole, the hole is
 *   told among those left.
 *
 * A SHORT FOOT (10 to 25% of a sheet empty)
 *   is closed only by a picture drawn a little smaller or by the sheet's spaces, after the holes and with a
 *   part of the tries (feetFor): never by a block let break or a text let go, which a foot is not worth (but
 *   for a text that its own hold has cut: it is parted already, from its own last lines). What
 *   comes back for it moves all that follows, and a block further down that fitted its sheet may then miss it.
 *   So the look after a foot's repair is held against the look before (opensHole): where the page has a hole
 *   more, the repair stands ON TRIAL, the hole has its turns like any other, and the foot stays closed only
 *   where the page is then no worse than the foot found it (settleTrial). Else the page goes back to where
 *   the foot's turn began. (Neither of the simpler rules holds on the real pages: kept whatever it opens, six
 *   of the ten holes the public site had left at four paper settings came from a foot's repair; taken back at
 *   once, a page of 71 sheets came to 73 with two holes where it had none, since the holes a foot opens are
 *   mostly ones their own repair closes.)
 *
 * A PICTURE ABOVE THE BLOCK GIVES
 *   A block that holds no picture cannot be drawn smaller, and where the spaces of the hole's sheet do not
 *   give what it misses by, the next thing tried was to let it break or to part the text before it. But a
 *   picture that stands on the hole's sheet above it gives the same room and breaks nothing: a diagram of
 *   607 px drawn at 0.95 of its size brought a heading, its label and a listing of eleven lines back that
 *   missed the sheet by 27 px, where 28% of the sheet had stayed empty (a reference page of the public site,
 *   17 sheets again for 18). The tallest picture of that sheet that can give all of it within its smallest
 *   share is tried (giverAbove: the one whose size changes least), one layout, after the block's own picture
 *   and the sheet's spaces and before anything is let break. Not for a short foot, which is not worth a
 *   picture that is none of its own. The picture has its size again like any other where the page later
 *   leaves it room (THE SIZE A PICTURE HAS AGAIN).
 *
 * THE SIZE A PICTURE HAS AGAIN
 *   A picture is drawn smaller for the hole as it stands at that turn, and what is closed after it changes the
 *   sheets: a short foot closed on the sheet before takes a block away from above the picture, and it stands at
 *   85% on a sheet that has room for all of it (seen on real pages: pictures at 60% of their size that would
 *   stand whole on the same sheet; and of two pictures in the same place the smaller one of the two ended
 *   smaller than the larger, made to fit before there was room). So when a call's holes are done, every picture
 *   a hole's repair drew smaller is reckoned once more where it stands: the room under its block down to
 *   FOOT_ROOM above the sheet's foot is its own again, up to its whole size (growBack). Only where that is
 *   worth a layout (GROW_LEAST of its size), tried once, with the tries that are counted, and kept only where
 *   the block stays on its sheet with what hangs under it and the page is no worse for it: no sheet more, no
 *   hole and no short foot that was not there, none larger. Not a picture the last sheet was saved by
 *   (lastsheet.js): the room it gave holds the page's end.
 *
 * THE CONTRACT
 *   closeHoles(ctx, measureOnce, gaveUp, spent) returns { before, closed: [...], left: [...] }: how many
 *   holes (over HOLE) the first look found, what was closed ({ sheet, empty, kind, need, and scale for
 *   a picture drawn smaller, squeeze for a sheet squeezed (both for a picture that needed both; with run:
 *   true where a run was squeezed back), gave for the share a picture above the block was drawn at, released: true for a listing or a box let break (with held: true where
 *   it is the box held to the block that broke, not the block), parted: true where
 *   the text before the block stayed behind (with torn: true where that text was cut by its own hold and is
 *   whole again: what it leaves may still be a hole, told then among those left), freed: true where a hold
 *   between two items of a list was let go }; a short foot that was closed is listed too, with near: true)
 *   and the holes left ({ sheet, empty,
 *   kind, need, why, and its measures: measuresOf }), why being 'no-block' (no single block moved there), 'cannot-shrink' (the block holds
 *   no picture to draw smaller, and the sheet's spaces cannot give what it misses by), 'too-small' (it
 *   would need less than the smallest share it may be drawn at: leastOf), 'beside' (the picture is one frame of an animation and
 *   another frame of its row is as tall: see heldBeside), 'did-not-stay' (not even at FIT_MIN), 'no-tries'
 *   (nothing to draw smaller, and the settle's squeezes and releases were spent before its turn),
 *   'not-tried' (the rounds ended before its turn: HOLE_ROUNDS; a turn that asks for no layout takes none
 *   of them) or 'turns-spent' (its block had its two turns at other holes of the same call). A short
 *   foot nothing closes is no hole and is not listed. Where pictures had their size again the report has
 *   `grown` too: [{ sheet, el, from, to }], the shares of their own size (to: 1 for the whole of it); a page
 *   where none had has no such list. It changes the page through
 *   ctx.ledger only; settle.js calls it only where the count is exact and the `holes` option is
 *   'fit'. `measureOnce(why, read)` is settle.js's measure: null when it failed. `gaveUp` is a Map
 *   the caller keeps for one settle: a block that did not stay is not tried again while its hole
 *   reads the same (settle.js asks twice). `spent` ({ tries }) is the caller's too: how many squeezes
 *   and releases the settle has tried, of triesFor() at most, the short feet only while fewer than feetFor()
 *   are spent (each is a layout of the text and a look, and the numbers must not depend on the clock: the
 *   count for the preview and the count for the print are the same count). closeHoles writes what it reckons
 *   once into `spent` for the askings after: most, feet, elements, and starved (the blocks no try was left for).
 *   Each look and what it found is logged as the step 'holes', with what each look was taken after (`after`).
 *
 * WHAT A HOLE COSTS
 *   Every try is a layout of the text and the look after it: a twentieth of a second on the heaviest pages
 *   (tryCost has the measures; a look alone was a tenth of a second on a deck of 140 sheets, and two fifths of
 *   that count, before one look kept what it had asked: STILL, and lookAt's `wants`). A picture that
 *   stays at its first scale costs one, as most do. One that cannot be helped costs two (the
 *   first scale and the smallest) and no fresh look, where it cost one for every step and a look:
 *   on the page that showed it (76 sheets, one such picture) 4.3 s of a count of 5.1 s.
 *   A frame of an animation that stands beside others is not tried at all (heldBeside): its two tries and
 *   the layout after them were a third of that page's count when everything is opened up.
 *   A page is looked at once, and once more after each repair that stands. Two things cost a look of their
 *   own: a short foot's repair that is taken back (the look that showed the hole it opened; and the tries
 *   that hole had in its turns: closeHoles > settleTrial), and the spaces of the short feet where a hole's
 *   try has failed before their turn (lookAt's `wants`).
 *
 * HOW EXACT THE RECKONING IS
 *   Every repair is reckoned first and then tried in a layout, and the try decides. The reckoning says what is
 *   worth a try, so it was measured: on the 205 pages of the public site and the lab's, every hole and short
 *   foot was tried whatever the reckoning said, and where the block ended was held against where it was said
 *   to end. Of 32 pictures that stayed, all ended within -1.5 to +3.4 px of the reckoning (half within 0.7),
 *   and none stayed or left against it; of 96 squeezes nine in ten within 2 px, four left that were said to
 *   stay and two stayed that were said to leave (by 0.7 px). So little is held back: a picture is tried at
 *   its smallest share where FOOT_LEAST px are left under it, a squeeze where SQUEEZE_SLACK is.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:1365        WHOLE: the blocks that move whole
 *   print-poc.js:1366-1420   findHoles
 *   print-poc.js:1421-1453   closeHoles
 *   print-poc.js:152         FIT_MIN (and HOLE, in paginate.js)
 *
 * HOW TO CHANGE IT
 *   How empty a sheet must be to count: HOLE (paginate.js). The smallest scale: FIT_MIN, its steps:
 *   FIT_STEP, the most rounds: HOLE_ROUNDS. What a picture must gain to be given its size again: GROW_LEAST.
 *   How many tries a page has: TRIES_TIME and FEET_TIME, at what tryCost says a try costs (measure again with
 *   the step log's times where the look or the layout changes: 'measure' steps, why 'holes' and 'fit').
 *   What moves whole: wholeBlocks(). How far a large hole lets a
 *   picture go: FIT_FLOOR, SLIDE_FROM, SLIDE_TO; what stays legible: TEXT_LEAST, RASTER_LEAST. Whether a
 *   sentence may end a sheet before the displayed formula it runs on into, for a hole: PARTS_FORMULA.
 */

import { isOurs } from '../page.js';
import { filteredWalker } from '../paused.js';
import { drawingClips, holdsItsInk, notDisplayed, standsAbove } from './above.js';
import { isTitleList, SOLID_MOST } from './keeps.js';
import { landColumns } from './landscape.js';
import { HOLE, rangeOf } from './paginate.js';
import { MARKS } from './marks.js';
import { ROW_MARK } from './rows.js';

/** A sheet's foot is short from this share of its height on: under it a foot is ragged, as feet are. */
export const NEAR = 0.1;

/** A picture that closes a short foot (not a hole) is drawn at this share of its size at least. */
const NEAR_FIT_MIN = 0.9;

/** A squeeze never draws the spaces between blocks under this share of their size. */
export const SQUEEZE_MOST = 0.75;

/**
 * Px a squeeze leaves over at the foot by the reckoning. One: of 96 squeezes measured on 205 pages, nine in
 * ten ended within 2 px of where the reckoning had them (see HOW EXACT THE RECKONING IS), and at 3 px a
 * listing that came back at SQUEEZE_MOST with 2.8 px to spare was never tried, its sheet left 28% empty.
 */
const SQUEEZE_SLACK = 1;

/** A squeeze that failed is tried once more at SQUEEZE_MOST when its first share was this much above it. */
const SQUEEZE_AGAIN = 0.05;

/** How many blocks a run of tied blocks is followed through (runAt). */
const RUN_STEPS = 48;

/** A box whose pieces stand side by side, or one the page never cuts: no cut is looked for inside it (runAt). */
const SIDE_BY_SIDE = /^(flex|inline-flex|grid|inline-grid|inline-block|inline-table|table-row)$/;

/** What holds lines of text, among the blocks the edition does not look into (leafOf): the others are drawn whole. */
const TEXT_LEAF = /^(p|h[1-6]|summary|dt)$/;

/** A listing held whole may be let break to close a hole when it has this many lines: six stay on each sheet. */
const RELEASE_LINES = 12;

/** The lines a released listing's first piece is reckoned at: the six that stay together, its head and its padding. */
const RELEASE_FIRST = 8;

/** The mark of a listing that stays whole (fit/code.js by lines, measure/boxes.js by height). */
const SHORT_LISTING = 'data-pe-short';

/** The marks of a box that stays whole and of one that may break (measure/marks.js; measure/boxes.js sets them). */
const WHOLE_BOX = 'data-pe-whole';
const TALL_BOX = 'data-pe-tall';

/** Px of room under what stands above a box that a first piece of it needs: its head and four lines of text. */
const RELEASE_ROOM = 96;

/** A box let break must leave its sheet's foot no emptier than this share, or it is whole again. */
const RELEASE_LEAVES = 0.15;

/**
 * The text before a block that moved may stay behind on the hole's sheet where it leaves the foot no emptier
 * than this share of the sheet: a foot as short as feet are before a picture that opens the next sheet.
 * (A fifth: of the two holes left on the page that showed it, 27% and 29% of a sheet, the text before the
 * picture leaves 2% and 15%.)
 */
const LEAD_LEAVES = 0.2;

/** A heading: it leads what stands under it, and is never what ends a sheet. */
const HEADING = /^h[1-6]$/;

/** A list: one that is nothing but a title (measure/keeps.js > isTitleList) leads as a heading does. */
const LIST = /^(ul|ol)$/;

/**
 * Whether the sentence before a displayed formula may let go of it where the two left a hole (releaseLead).
 * False keeps every sentence with its formula, as measure/keeps.js sets it, and the hole stays.
 */
const PARTS_FORMULA = true;

/** A block under this share of a sheet's height that is held to the block before it counts as hanging under it. */
const HANGS_MOST = 0.2;

/** The mark on the block a squeeze brought back: the share the sheet's spaces are drawn at, in percent. */
const SQUEEZED = 'data-pe-squeezed';

/** What holds no spaces between blocks of its own to squeeze: its insides are not looked at. */
const SQUEEZE_LEAF = 'p, pre, table, svg, img, picture, figure, hr, h1, h2, h3, h4, h5, h6, summary, dt, video, canvas, iframe';

/**
 * Elements that stand in a line of text by their name: no block, no space above or below to squeeze. (One
 * span is a block all the same, a displayed formula: inLine().)
 */
const IN_LINE = /^(a|abbr|b|br|cite|code|del|em|i|ins|kbd|label|mark|q|s|samp|small|span|strong|sub|sup|time|u|var|wbr|button|input|select|textarea)$/;

/** The first share a squeeze tries is this much under the reckoned one: the reckoning cannot see every margin that collapses. */
const SQUEEZE_MARGIN = 0.03;

/**
 * What one try costs, ms: the layout after its change and the look after that. About TRY_BASE, and TRY_SHEET
 * for every sheet, and 1 for every TRY_ELEMENTS elements of the text. Measured on the three heaviest kinds of
 * page the sites have: 55 ms on 82 sheets of formulas with 160 000 elements, 42 on 67 sheets with 94 000, 45
 * on a deck of 140 sheets of cards with 27 000. (The same sum on every machine: the tries a page has must not
 * depend on the clock.)
 */
const TRY_BASE = 15;
const TRY_SHEET = 0.18;
const TRY_ELEMENTS = 6400;

/** The time the tries of one settle may take in all, and the part of it the short feet may use, ms as tryCost reckons them. */
const TRIES_TIME = 700;
const FEET_TIME = 300;

function tryCost(elements, sheets) {
	return TRY_BASE + TRY_SHEET * Math.max(0, sheets || 0) + Math.max(0, elements || 0) / TRY_ELEMENTS;
}

/**
 * How many squeezes and releases one settle may try, by the page's weight (the elements of its text and its
 * sheets): what TRIES_TIME buys at the cost of a try, between 4 and 28.
 */
export function triesFor(elements, sheets = 0) {
	return Math.max(4, Math.min(28, Math.round(TRIES_TIME / tryCost(elements, sheets))));
}

/**
 * How many of a settle's tries may be spent before its short feet are tried no more: what FEET_TIME buys,
 * between 2 and 14. The holes come first and may use every try; the rest is theirs alone, since a foot that is
 * closed moves all that follows and may leave a hole that was none, or one that a squeeze now closes. (With
 * one number for both, the feet of a deck of 25 sheets used the last of 14 tries, and a hole a squeeze at 0.85
 * would have closed stood behind them untried.)
 */
export function feetFor(elements, sheets = 0) {
	return Math.max(2, Math.min(14, Math.round(FEET_TIME / tryCost(elements, sheets))));
}

/** A picture pushed to the next sheet may be drawn smaller to stay, never below this share of its size. */
const FIT_MIN = 0.72;

/**
 * The larger the hole, the further: from a hole of SLIDE_FROM of the sheet on, the smallest share goes down
 * from FIT_MIN, evenly, to FIT_FLOOR at a hole of SLIDE_TO (a diagram of most of a sheet's height that
 * needed 0.716 of its size left 63% of a sheet empty before it).
 */
const FIT_FLOOR = 0.6;
const SLIDE_FROM = 0.3;
const SLIDE_TO = 0.5;

/** Under FIT_MIN a drawing's smallest type stays at least this tall (px on paper: about 5 pt). */
const TEXT_LEAST = 7;

/** A picture above a hole's block gives only while its smallest type stays this tall (px on paper: 6.5 pt, the report's limit). */
const GIVER_TYPE = 8.67;

/** Under FIT_MIN a photograph or screenshot is drawn with at least this share of its own pixels across. */
const RASTER_LEAST = 0.5;

/** The most elements of a drawing looked at for its smallest type. */
const TEXTS_MOST = 300;

/** The first scale tried, at most: just under the picture's own size. */
const FIT_FIRST = 0.995;

/** Each try draws the picture this much smaller. */
const FIT_STEP = 0.03;

/** The most holes and short feet looked at in one call. */
const HOLE_ROUNDS = 40;

/**
 * A block that starts lower than this share of a sheet's height is no cause of a hole above it: all but a
 * strip of the sheet stands over it. (Half a sheet at first, for "what stands so far above a block has
 * nothing to do with it". It has, wherever it is held to the block: it came over WITH it. A card whose text
 * missed its sheet by 7 px stood at 71% of the next one: the sheet before was left 88% empty, told as
 * 'no-block', and nothing was tried, where one squeeze at 89% saves the sheet. And a text of more than half
 * a sheet never let go of its picture: at 499 px it ended its sheet, at 501 the sheet stayed 53% empty.)
 */
const LEAD_MOST = 0.95;

/** Px kept free under a picture drawn smaller, so it does not touch the foot. */
const FOOT_ROOM = 12;

/**
 * Px left under a picture at its smallest share, at least: a picture that keeps FOOT_ROOM only under that
 * share is drawn at it and stands this close to the foot (hole.tight), where it used to be given up as too
 * small with a third of a sheet empty before it.
 */
const FOOT_LEAST = 3;

/** A picture under this height (px) is not worth drawing smaller. */
const PICTURE_LEAST = 60;

/** The edition's own blocks that move whole, and the marks of blocks it keeps whole. */
const OWN_WHOLE = '.pe-anim, .pe-card, .pe-doc-card, .pe-doc-page';
const NOT_A_CAUSE = '.pe-mast, .pe-colophon, button';

/** The frames of an animation on paper, several across in a grid, and one of them (forms/animation.js, css/print/_paper-forms.scss). */
const FRAMES = '.pe-anim-frames';
const FRAME = '.pe-anim-frame';

/** The edition's own QR codes: no pictures to draw smaller (each is as large as it must be to be read: qr/address.js). */
const CODES = '.pe-online-qr, .pe-mast-qr';

/**
 * A picture drawn smaller is given its size again (growBack) where its sheet has room for this much more of
 * its own size: a try is a layout of the whole text, and less than this is hardly seen. The steps a picture
 * is fitted by leave it up to 4% under what would fit (FIT_STEP; a picture fitted with its sheet's spaces
 * stood 5% under it), which is not room that anything made.
 */
const GROW_LEAST = 0.08;

/**
 * What a picture drawn smaller held before (by the element that carries FITTED: the picture, or its frame):
 * { pic, frame, block, end, had }. `had`: the properties drawSmaller writes, as its own style held them
 * ([name, value, priority]), so that its whole size is the page's own again and not a size written on it;
 * `block`: the block that had to come back whole; `end`: the last sheet was saved by it (lastsheet.js).
 * Kept from the first time it is drawn smaller in a stay; a later stay finds it without the mark and keeps
 * it anew.
 */
const OWN = new WeakMap();

/** The mark on a picture drawn smaller: its scale in percent. */
const FITTED = 'data-pe-fitted';

/**
 * A picture that takes its size from a frame around it (a document's page on paper: forms/document.js) is
 * drawn smaller through the frame: the mark names the property of the frame that holds the picture's height,
 * and the frame's --pe-fit-min, where the stylesheet sets one, is the smallest share it may be drawn at
 * (a page drawn large because it ends the text may go down to the size it has anywhere else).
 */
const FRAME_MARK = 'data-pe-frame';
const FRAME_LEAST = '--pe-fit-min';

/** The mark of a container that only wraps (measure/siteBoxes.js): with the value `through` it has no box of its own. */
const THROUGH = 'data-pe-plain';

/** The blocks that move whole to the next sheet when they do not fit (print-poc.js:1365). */
function wholeBlocks(ctx) {
	const { sel } = ctx;
	return [
		`${sel.docusaurus.admonition}:not([data-pe-tall])`,
		`${sel.docusaurus.details}[data-pe-whole]`,
		'img',
		'svg',
		sel.mermaid.container,
		'figure:not([data-pe-tall]):not(.pe-doc)',
		sel.katex.display,
		`${sel.docusaurus.codeBlock}[data-pe-short]`,
		// (a paragraph of pictures set one under the other is no whole block: each picture is, measure/keeps.js > readPiles.
		// Any tag: a box that holds a picture and its caption is marked a figure as well, keeps.js > isCaptioned)
		`[${MARKS.figure}]:not([${MARKS.pile}])`,
		'[data-pe-whole]',
		'[data-pe-solid]',
		OWN_WHOLE,
		// (a row the tables' rules let break is no whole block: measure/rows.js)
		`table tr:not([${ROW_MARK}~='cut'])`,
	].join(', ');
}

/** What kind of block caused a hole, in a word or two, for the report. */
function kindOf(ctx, block, pic) {
	const { sel } = ctx;
	if (!block) return 'unknown';
	if (pic) return 'picture';
	if (block.matches(sel.katex.display)) return 'formula';
	if (block.matches(sel.docusaurus.codeBlock)) return 'short listing';
	if (block.matches(sel.docusaurus.admonition)) return 'box kept whole';
	if (block.matches('tr, table, [data-pe-whole]')) return 'table or whole box';
	if (block.matches('[data-pe-solid]')) return 'short text';
	return block.tagName.toLowerCase();
}

/**
 * True for an element that stands in a line of text. A displayed formula does not: it is a span by its name
 * (KaTeX's, ctx.sel.katex.display) and a block on the page, standing among the paragraphs with a space of its
 * own above and below. Taken for a word, it was passed over by everything that asks what stands before a
 * block, what opens a sheet and which spaces a sheet has: on a sheet of text and formulas a squeeze counted
 * 84 px of space where 189 stood and drew the wrong ones smaller, and a formula that missed its sheet by 2 px
 * was no block that moved (the mathematics site has 2882 of them standing so, on 37 pages).
 */
function inLine(ctx, el) {
	return IN_LINE.test(el.localName) && !(el.localName === 'span' && el.matches(ctx.sel.katex.display));
}

/**
 * What one look has asked of a layout that stands still, kept for as long as the look reads: the block
 * children of an element, and the first of them that reaches a column. Null outside a look. (Every sheet with
 * a foot more than a tenth empty asks what opens the next sheet three times over, for a break the page asked
 * for, for the space above and for the floor of the box before, and each asked the text for its blocks anew:
 * on a deck of 140 sheets and a thousand cards that was 225 walks of all the cards in one look, half of the
 * look, and the looks were half of the count.) What is kept is read, never changed: blockChildren's list is
 * the same list for every asker.
 */
let STILL = null;

/**
 * An element's children that are blocks of their own: those that do not stand in a line of text (inLine). An
 * element the break rules know to draw nothing (an anchor between two blocks: measure/keeps.js) is none: it
 * would be taken for what opens a sheet, and the space above the block that really does would not be counted.
 */
function blockChildren(ctx, parent) {
	const kept = STILL && STILL.children.get(parent);
	if (kept) return kept;
	const blocks = [];
	if (STILL) STILL.children.set(parent, blocks);
	for (let el = parent.firstElementChild; el; el = el.nextElementSibling) {
		if (inLine(ctx, el) || el.hasAttribute(MARKS.empty)) continue;
		// (A container the edition has taken the box from, measure/siteBoxes.js: its children stand in its
		// place. It has no box to ask, so everything that looks for what opens a sheet passed it over, and a
		// long card with a closing row had nothing in it.)
		if (el.getAttribute(THROUGH) === 'through') blocks.push(...blockChildren(ctx, el));
		else blocks.push(el);
	}
	return blocks;
}

/** True for an element with a box that takes no room among the blocks: in a line of text, or out of the flow. */
function takesNoRoom(ctx, el) {
	if (inLine(ctx, el) || el.hasAttribute(MARKS.empty)) return true;
	// (a window that tells no styles: every box is taken to stand in the flow, as the other readers here take it)
	if (typeof ctx.win.getComputedStyle !== 'function') return false;
	const { position } = ctx.win.getComputedStyle(el);
	return position === 'absolute' || position === 'fixed';
}

/**
 * The nearest sibling before (`step`: 'previousElementSibling') or after an element that has a box and takes
 * room, or null. A container the edition has taken the box from (THROUGH) is no sibling: the nearest of its
 * children stands there, as on the page.
 */
function neighbour(ctx, el, step) {
	const down = step === 'previousElementSibling' ? 'lastElementChild' : 'firstElementChild';
	const from = (start) => {
		for (let at = start; at; at = at[step]) {
			if (at.getAttribute(THROUGH) === 'through') {
				const inside = from(at[down]);
				if (inside) return inside;
			} else if (at.getClientRects().length && !takesNoRoom(ctx, at)) return at;
		}
		return null;
	};
	return from(el[step]);
}

/** The box an element stands in: its parent, or where that has no box of its own (THROUGH) the nearest that has. */
function boxAround(el) {
	let up = el.parentElement;
	while (up && up.getAttribute(THROUGH) === 'through') up = up.parentElement;
	return up;
}

/** The space below an element as it collapses: its own, or its last child's where that runs out through a box with no edge below. */
function spaceBelow(ctx, el, leaf) {
	const { win } = ctx;
	const px = (value) => Math.max(0, Number.parseFloat(value) || 0);
	let space = 0;
	let at = el;
	for (let depth = 0; depth < 16 && at; depth += 1) {
		const cs = win.getComputedStyle(at);
		space = Math.max(space, px(cs.marginBottom));
		if (isOurs(at) || at.matches(leaf) || px(cs.paddingBottom) + px(cs.borderBottomWidth) > 0) break;
		let last = at.lastElementChild;
		if (last && (!last.getClientRects().length || takesNoRoom(ctx, last))) last = neighbour(ctx, last, 'previousElementSibling');
		at = last;
	}
	return space;
}

/**
 * Px of a table's repeated head that stand over what opens column `col` in it: on the sheet before, the table
 * has its head, so the head does not come back with a row. `above`: how far under the sheet's head the
 * element stands; a table whose head is not said again has its row right at the sheet's head, and nothing
 * is taken off.
 */
function headOver(api, el, col, above) {
	const table = el.closest('table');
	const head = table && table.querySelector('thead');
	const boxes = table ? table.getClientRects() : [];
	if (!head || !boxes.length || api.colOfX(boxes[0].left) >= col) return 0;
	const rects = head.getClientRects();
	if (!rects.length) return 0;
	const tall = rects[0].height;
	return above >= tall - 1 ? tall : 0;
}

/** The values of a break that starts a new sheet (paginate.js lays them out as columns). */
const ASKED = /^(page|column|left|right|recto|verso)$/;

/** A box that is never broken, whatever stands in it: set in a line as a block of its own. A break asked inside it does nothing. */
const NEVER_BROKEN = /^inline-(block|flex|grid|table)$/;

/**
 * True where a break that opens a sheet is asked at the end of a run of siblings, read back from `last` (an
 * element, or null): the block that ends the run asks for one after itself, or the last block in it does,
 * however deep (the browser takes that for the box's own); or an element that draws nothing asks for one,
 * before or after itself, which is how a page break is written into a text (measure/keeps.js marks it as
 * empty, and the rest of this file looks past it). What is not printed, what is set by position and what
 * stands in a line ask nothing that the flow hears. An element named as one of a line's (a link, a span) is a
 * block here where it is set as one: a linked picture that filled the sheet before is what ends the run, not
 * the block before the link. (Asked of the styles, where the page tells them; else by the element's name.)
 */
function asksAtEnd(ctx, last, depth = 0) {
	const { win } = ctx;
	for (let at = last; at; at = at.previousElementSibling) {
		if (!at.getClientRects().length) continue;
		const cs = win.getComputedStyle(at);
		if (cs.position === 'absolute' || cs.position === 'fixed') continue;
		if (cs.display ? /^inline/.test(cs.display) : inLine(ctx, at)) {
			// (a box of its own in a line ends the run, and its break is none of the flow's)
			if (NEVER_BROKEN.test(cs.display)) return false;
			continue;
		}
		if (ASKED.test(cs.breakAfter)) return true;
		if (at.hasAttribute(MARKS.empty)) {
			if (ASKED.test(cs.breakBefore)) return true;
			continue;
		}
		return depth < 16 && asksAtEnd(ctx, at.lastElementChild, depth + 1);
	}
	return false;
}

/**
 * True when what opens column `col` stands behind a break the page asked for: nothing comes back over it.
 * `own`: the text's own blocks, where the caller has them (blockChildren of the text).
 */
function askedFor(ctx, api, col, own = null) {
	const { win, text: root } = ctx;
	if (typeof win.getComputedStyle !== 'function') return false;
	let parent = root;
	for (let depth = 0; depth < 16; depth += 1) {
		const opener = firstReaching(api, depth === 0 && own ? own : blockChildren(ctx, parent), col);
		if (!opener) return false;
		const from = api.colOfX(opener.rects[0].left);
		if (from > col) return false;
		const cs = win.getComputedStyle(opener.el);
		// (a box that is never broken stands in a line: the break before the run it stands in counts, its own does not)
		const whole = NEVER_BROKEN.test(cs.display);
		if (from === col && ((!whole && ASKED.test(cs.breakBefore)) || asksAtEnd(ctx, opener.el.previousElementSibling))) return true;
		// (and a break inside it does nothing: the box went over the edge whole, by itself)
		if (whole) return false;
		parent = opener.el;
	}
	return false;
}

/**
 * Inside a layout: true where nothing comes back over the edge before column `col`, whatever the page gives:
 * what opens the column stands behind a break the page asked for, or the column or the one before it holds a
 * landscape sheet (whose foot is no room for what follows). For the repairs of the last sheet, which were
 * tried in vain there (breaks.js > tightenEnd, lastsheet.js): two layouts of the whole page each time, and on
 * a page with every section on a new sheet and a short last one, in every settle.
 */
export function edgeHolds(ctx, api, col) {
	const land = landColumns(ctx.text, api);
	return land.has(col) || land.has(col - 1) || askedFor(ctx, api, col);
}

/**
 * How far down column `col` - 1 is taken before what opens column `col`: to the floor of the box that ends
 * there (its padding and rule count, where the ink ends above them), and by the padding and rule that a box
 * which goes on to the next sheet draws again at the foot of the one it leaves (box-decoration-break: clone,
 * as the notes have it). The room of a sheet is what is left under that, not under its last ink: a picture
 * that missed by less than a box's floor was taken to fit, nothing was tried, and the foot stayed empty.
 */
function floorBefore(ctx, api, col, top) {
	const { win, text: root } = ctx;
	if (typeof win.getComputedStyle !== 'function') return 0;
	const px = (value) => Math.max(0, Number.parseFloat(value) || 0);
	let parent = root;
	let floor = 0;
	let drawnAgain = 0;
	for (let depth = 0; depth < 16; depth += 1) {
		const opener = firstReaching(api, blockChildren(ctx, parent), col);
		if (!opener) break;
		const before = neighbour(ctx, opener.el, 'previousElementSibling');
		const rects = before ? before.getClientRects() : [];
		const last = rects[rects.length - 1];
		if (last && api.colOfX(last.left) === col - 1) floor = Math.max(floor, last.bottom - top);
		if (api.colOfX(opener.rects[0].left) >= col) break;
		const cs = win.getComputedStyle(opener.el);
		if (cs.boxDecorationBreak === 'clone' || cs.webkitBoxDecorationBreak === 'clone') drawnAgain += px(cs.paddingBottom) + px(cs.borderBottomWidth);
		parent = opener.el;
	}
	return floor > 0 ? floor + drawnAgain : 0;
}

/**
 * The first of `children` (elements, in the page's order) whose box reaches column `col`: { at, el, rects },
 * or null when none does. Boxes stand in the page's order, so it is found by halving: a look reads the boxes
 * of a dozen children where the page's text has thousands. A child with no box says nothing: the next one
 * that has a box answers for it.
 */
function firstReaching(api, children, col) {
	let cols = STILL ? STILL.reaching.get(children) : null;
	if (STILL && !cols) STILL.reaching.set(children, (cols = new Map()));
	if (cols && cols.has(col)) return cols.get(col);
	const found = readReaching(api, children, col);
	if (cols) cols.set(col, found);
	return found;
}

/** firstReaching's answer, read from the layout. */
function readReaching(api, children, col) {
	const boxesFrom = (at, end) => {
		for (let k = at; k < end; k += 1) {
			const rects = children[k].getClientRects();
			if (rects.length) return { at: k, el: children[k], rects };
		}
		return null;
	};
	const reaches = (found) => api.colOfX(found.rects[found.rects.length - 1].left) >= col;
	let low = 0;
	let high = children.length;
	// (kept true: every child with a box before `low` ends before the column; if any child reaches it, one in low..high-1 does, or the first with a box from `high` on)
	while (low < high) {
		const mid = (low + high) >> 1;
		const found = boxesFrom(mid, high);
		if (found && !reaches(found)) low = found.at + 1;
		else high = mid;
	}
	const found = boxesFrom(low, children.length);
	return found && reaches(found) ? found : null;
}

/**
 * The space that would stand above what opens column `col`, were it not at a sheet's head: there the space
 * between two blocks takes no room, so what the layout shows of a block that moved is short of what the block
 * needs to come back by this much (a heading's 20 px decided which block was taken for the one that moved).
 * Reckoned as margins collapse: the largest of the block's own, the one below what stands before it, and its
 * first children's as far as they run out through boxes with no padding or border above. (Inside a box that is
 * closed above, a first child's space was not dropped: it is in the layout.) 0 where it cannot be told.
 */
function spaceAbove(ctx, api, col, top, leaf) {
	const { win, text: root } = ctx;
	if (typeof win.getComputedStyle !== 'function') return 0;
	const px = (value) => Math.max(0, Number.parseFloat(value) || 0);
	let space = 0;
	let again = 0;
	let parent = root;
	for (let depth = 0; depth < 16; depth += 1) {
		const opener = firstReaching(api, blockChildren(ctx, parent), col);
		if (!opener) break;
		const { el, rects } = opener;
		const from = api.colOfX(rects[0].left);
		if (from > col) break;
		const closed = isOurs(el) || el.matches(leaf);
		if (from < col) {
			// a box that began on an earlier sheet and goes on: what opens the column is inside it, whatever the
			// box is (a document's page that opens a sheet inside the figure the edition made for it came back
			// 15 px short: its own space above it was not counted). Lines of text have no blocks to look at.
			const cs = win.getComputedStyle(el);
			if (cs.boxDecorationBreak === 'clone' || cs.webkitBoxDecorationBreak === 'clone') again += px(cs.paddingTop) + px(cs.borderTopWidth);
			parent = el;
			continue;
		}
		if (rects[0].top - top - again >= 1) break;
		const cs = win.getComputedStyle(el);
		space = Math.max(space, px(cs.marginTop));
		const before = neighbour(ctx, el, 'previousElementSibling');
		if (before) space = Math.max(space, spaceBelow(ctx, before, leaf));
		if (closed || px(cs.paddingTop) + px(cs.borderTopWidth) > 0) break;
		parent = el;
	}
	return space;
}

/** What is one block to the reckoning of spaces: what the edition does not look into. */
function leafOf(ctx) {
	const { sel } = ctx;
	return `${SQUEEZE_LEAF}, ${sel.docusaurus.codeBlock}, ${sel.katex.display}, ${sel.katex.inline}, ${sel.mermaid.container}`;
}

/**
 * What the boxes that go on over the edge before column `col` draw there a second time: { foot, head }, the
 * padding and rule each draws again at the foot of the sheet it leaves and at the head of `col`
 * (box-decoration-break: clone, as the notes have it), px, summed over the boxes one inside the other. A box
 * that is back in one piece draws them once.
 */
function drawnAgain(ctx, api, col) {
	const { win, text: root } = ctx;
	const again = { foot: 0, head: 0 };
	if (typeof win.getComputedStyle !== 'function') return again;
	const px = (value) => Math.max(0, Number.parseFloat(value) || 0);
	let parent = root;
	for (let depth = 0; depth < 16; depth += 1) {
		const opener = firstReaching(api, blockChildren(ctx, parent), col);
		if (!opener || api.colOfX(opener.rects[0].left) >= col) break;
		const cs = win.getComputedStyle(opener.el);
		if (cs.boxDecorationBreak === 'clone' || cs.webkitBoxDecorationBreak === 'clone') {
			again.foot += px(cs.paddingBottom) + px(cs.borderBottomWidth);
			again.head += px(cs.paddingTop) + px(cs.borderTopWidth);
		}
		parent = opener.el;
	}
	return again;
}

/**
 * Inside a layout, for measure/lastsheet.js: what stands between the ink of the sheet before column `col` and
 * what opens `col`, as a hole is reckoned: { floor, above, again }. `floor`: how far down the sheet before is
 * taken by the box that ends there, its padding and rule with it (floorBefore; 0 where none is found). `above`:
 * the space that what opens `col` would stand under, were it back on the sheet before (spaceAbove; 0 where a
 * text runs on over the edge). `again`: what the boxes that go on over that edge draw a second time there
 * (drawnAgain; `floor` holds its `foot` where it is not 0, as a hole wants it: the box stays in two pieces
 * there). What a last sheet holds comes back where the page gives what it holds, less the room under that
 * floor, plus that space; and with it the boxes are in one piece again, so neither side of `again` is needed.
 */
export function footBefore(ctx, api, col, top) {
	return { floor: floorBefore(ctx, api, col, top), above: spaceAbove(ctx, api, col, top, leafOf(ctx)), again: drawnAgain(ctx, api, col) };
}

/**
 * Inside a layout, for measure/lastsheet.js: the sheets before the last on which a part of the page ends a
 * little way in: [{ col, from, opener, last, held, under, above, again }]. A part ends where a block of the
 * text opens the next sheet behind a break the page asks for (each section on a new sheet, a break of the
 * author's own, a landscape sheet: edgeHolds). Told only where what stands on the part's last sheet came over
 * its own edge by itself (that edge does not hold), so that smaller spaces can bring it back, and where it
 * reaches no further down than `most` px. `col`: that sheet's column; `from`: the column of the part's first
 * sheet (the sheets from there to `col` are the ones whose spaces can give); `opener`: the block behind the
 * break; `last`: the block that ends the part, by which its end is found again once the page is laid out
 * otherwise; `held`: how far down the sheet that block reaches (px); `under`: how far down the sheet before
 * is taken by the box that ends there (px, without what a box over the edge draws again; 0 where none is
 * found); `above` and `again` as footBefore() tells them of the sheet's own edge. Looked for among the text's
 * own blocks only: a break inside a box that runs over an edge is not found, and nothing is tried for it.
 * (Boxes are read for every sheet, a dozen each; styles only where a sheet ends that thin.)
 */
export function thinEnds(ctx, api, top, most) {
	const found = [];
	if (!ctx.text || api.sheets < 3) return found;
	const own = blockChildren(ctx, ctx.text);
	const land = landColumns(ctx.text, api);
	const holds = (col) => land.has(col) || land.has(col - 1) || askedFor(ctx, api, col, own);
	for (let col = 2; col < api.sheets; col += 1) {
		const opener = firstReaching(api, own, col);
		if (!opener) break;
		if (api.colOfX(opener.rects[0].left) !== col) continue;
		const last = neighbour(ctx, opener.el, 'previousElementSibling');
		const rects = last ? last.getClientRects() : [];
		const end = rects[rects.length - 1];
		if (!end || api.colOfX(end.left) !== col - 1) continue;
		const held = end.bottom - top;
		if (!(held > 0 && held <= most)) continue;
		if (!holds(col) || holds(col - 1)) continue;
		let from = col - 2;
		while (from > 0 && !holds(from)) from -= 1;
		const { floor, above, again } = footBefore(ctx, api, col - 1, top);
		found.push({ col: col - 1, from, opener: opener.el, last, held, under: floor > 0 ? floor - again.foot : 0, above, again: Math.min(again.head, held) });
	}
	return found;
}

/**
 * What a squeeze would do for one hole, read inside the layout: { share, spaces: [{ el, top, bottom }], total },
 * share being null when the spaces alone cannot give what the block misses by (they may still help a picture
 * drawn smaller: fitWithSqueeze); null when there are no spaces at all. The spaces are the margins of the blocks that begin on
 * the hole's sheet and, on the next one, down to the foot of the block that moved (they come back with it).
 * `short`: px the block misses by, the space above what moved counted in (spaceAbove). `leaf`: what is not
 * looked into. The sum is reckoned as margins collapse: two blocks one after the other share
 * the larger of their two margins, and a first child's margin runs out through a parent that has no padding or
 * border above it. It is an estimate, and the try is measured.
 */
function squeezeFor(ctx, api, hole, top, short, leaf, until = hole.el.getBoundingClientRect().bottom - top) {
	const { win, text: root } = ctx;
	if (!(short > 0) || typeof win.getComputedStyle !== 'function') return null;
	const col = hole.sheet - 1;
	const px = (value) => Math.max(0, Number.parseFloat(value) || 0);
	const entries = new Map();
	const order = [];
	const walk = (parent) => {
		const children = blockChildren(ctx, parent);
		const first = firstReaching(api, children, col);
		if (!first) return true;
		for (let at = first.at; at < children.length; at += 1) {
			const el = children[at];
			const rects = at === first.at ? first.rects : el.getClientRects();
			if (!rects.length) continue;
			const from = api.colOfX(rects[0].left);
			if (api.colOfX(rects[rects.length - 1].left) < col) continue;
			if (from > col + 1 || (from === col + 1 && rects[0].top - top >= until)) return false;
			if (from >= col) {
				const cs = win.getComputedStyle(el);
				if (cs.position === 'absolute' || cs.position === 'fixed' || (cs.float && cs.float !== 'none')) continue;
				// (Spaces a squeeze of this settle drew smaller already give nothing more: they are left as they are.)
				const given = el.hasAttribute(MARKS.given);
				const entry = {
					el,
					top: given ? 0 : px(cs.marginTop),
					bottom: given ? 0 : px(cs.marginBottom),
					openTop: px(cs.paddingTop) + px(cs.borderTopWidth) === 0,
					openBottom: px(cs.paddingBottom) + px(cs.borderBottomWidth) === 0,
					after: false,
					opens: from === col && col > 0 && rects[0].top - top < 1,
				};
				entries.set(el, entry);
				order.push(entry);
			}
			// (What the edition made itself, the contents list or a card, is one block here: the space around it
			// is squeezed with the rest, what is inside it is set as it is.)
			if (!isOurs(el) && !el.matches(leaf) && walk(el) === false) return false;
		}
		return true;
	};
	walk(root);
	// each block's own space above it, as margins collapse; a last child's space below it, inside a box that is closed below
	let total = 0;
	// (the space below each block as it collapses: a last child's runs out through a parent open below)
	const lastOf = new Map();
	for (const entry of order) if (entries.has(boxAround(entry.el))) lastOf.set(boxAround(entry.el), entry);
	for (const entry of order.slice().reverse()) {
		const last = entry.openBottom ? lastOf.get(entry.el) : null;
		entry.below = Math.max(entry.bottom, last ? last.below : 0);
	}
	for (const entry of order) {
		const before = neighbour(ctx, entry.el, 'previousElementSibling');
		const parent = entries.get(boxAround(entry.el));
		if (entry.opens) {
			// (at the sheet's head the space above takes no room, nor do those of its first children)
			entry.above = Infinity;
			if (before && entries.has(before)) entries.get(before).after = true;
			continue;
		}
		if (before && entries.has(before)) {
			entries.get(before).after = true;
			entry.above = Math.max(entry.top, entries.get(before).below);
			total += entry.above;
		} else if (before || !parent || !parent.openTop) {
			entry.above = entry.top;
			total += entry.above;
		} else {
			entry.above = Math.max(entry.top, parent.above);
			if (parent.above !== Infinity) total += entry.above - parent.above;
		}
	}
	for (const entry of order) {
		if (entry.after || !(entry.below > 0)) continue;
		const parent = entries.get(boxAround(entry.el));
		if (parent && !parent.openBottom && lastOf.get(boxAround(entry.el)) === entry) total += entry.below;
	}
	if (!(total > 0)) return null;
	// (`short` holds the space that stands above what moved once it is back, and `total` holds that space too:
	// drawn at the share, all the spaces together must give what the block misses by.)
	const reckoned = (total - short - SQUEEZE_SLACK) / total;
	const share = reckoned >= SQUEEZE_MOST ? Math.max(SQUEEZE_MOST, Math.min(0.97, Math.floor((reckoned - SQUEEZE_MARGIN) * 100) / 100)) : null;
	const spaces = order.filter((entry) => entry.top > 0 || entry.bottom > 0).map(({ el, top: above, bottom }) => ({ el, top: above, bottom }));
	return spaces.length ? { share, spaces, total: Math.round(total) } : null;
}

/** True for a computed break value that holds two blocks together. */
function holds(value) {
	return value === 'avoid' || value === 'avoid-page' || value === 'avoid-column';
}

/**
 * What must stay on the sheet with a block that ends there: { px, boxes }. A box is never parted from the
 * last thing in it, so a block that ends a box takes along what of the box lies under it: the box's floor
 * (its padding and border below), the descent of the line a picture stands on (6 px under a picture alone
 * in a division: with them it missed a hole of 68% of a sheet by 1 px, and was never tried, as the reckoning
 * had it fit). So for every box it ends; and a small block held to it (a row of tags under a picture, the
 * colophon under the last picture of a page) comes too. A picture drawn smaller to stay was reckoned without
 * them: it stayed and the box's floor went over alone (17 px on a sheet of its own), or it was given up as
 * not staying although a little less would have held it (a page of two sheets, the first 62% empty: the
 * colophon, which never stands alone, took the picture along). `px`: what hangs under the block; `boxes`:
 * the boxes that must end on the block's sheet. Read inside a layout.
 *
 * With `closing` (a look asks so, for a block that stands on the next sheet): `px` holds the closing edges
 * too, of the boxes that go on after all this and would be cut right under it (closingEdges).
 */
function hangsUnder(ctx, api, block, closing = false) {
	const { win, text: root } = ctx;
	const none = { px: 0, boxes: [] };
	if (typeof win.getComputedStyle !== 'function') return none;
	const px = (value) => Math.max(0, Number.parseFloat(value) || 0);
	const lastBox = (node) => {
		const rects = node.getClientRects();
		return rects.length ? rects[rects.length - 1] : null;
	};
	let total = 0;
	const boxes = [];
	// (An element set in the line that says something: not an empty anchor, nor one set out of the flow, which take
	// no room. In the line by what the page makes of it, not by its name alone: a span that is one of the pieces
	// of a box laid out as a row is a block there, and the box is never cut between its pieces: the words under
	// the sign of a picture that is missing were taken for text that goes on, the sign for a block that could
	// come back without them, and two layouts were tried that could not hold.)
	const goesOn = (node) => {
		if (!inLine(ctx, node) || node.hasAttribute(MARKS.empty)) return false;
		const cs = win.getComputedStyle(node);
		if ((cs.display !== undefined && !/^inline/.test(cs.display)) || /^(absolute|fixed)$/.test(cs.position)) return false;
		return /\S/.test(node.textContent || '') || Boolean(node.querySelector(TALL_IN_LINE));
	};
	let el = block;
	for (let depth = 0; depth < 12 && el && el !== root && el.parentElement; depth += 1) {
		// (Text that goes on after the block in its paragraph may break from it. So may a bold word, a word of
		// code, a link or a formula it goes on with: taken for no text, ten lines that began with one were said to
		// hang under their picture, which then needed less than 40% of its size and was left where it was; a
		// page with nine such paragraphs took 23 sheets for 21.)
		// (A line break is white space here, though it has a box: after a picture that stays a line it stood
		// between the picture and the words that go on, and those were taken for what hangs under the picture.)
		let after = el.nextSibling;
		while (after && !(after.nodeType === 3 && /\S/.test(after.nodeValue)) && !(after.nodeType === 1 && after.localName !== 'br' && after.getClientRects().length)) after = after.nextSibling;
		if (after && (after.nodeType === 3 || goesOn(after))) break;
		const next = neighbour(ctx, el, 'nextElementSibling');
		if (next) {
			// a block held to this one hangs under it when it is small; anything else ends the chain
			const r = next.getBoundingClientRect();
			const cs = win.getComputedStyle(next);
			if (!(holds(cs.breakBefore) || holds(win.getComputedStyle(el).breakAfter)) || r.height > api.H * HANGS_MOST) break;
			// (the space between the two as it collapses: what runs out of this one through its last block counts,
			// 15 px under a formula that ends a list's item, where the item itself has none)
			total += r.height + Math.max(px(cs.marginTop), spaceBelow(ctx, el, leafOf(ctx)));
			boxes.push(next);
			el = next;
			continue;
		}
		const parent = el.parentElement;
		if (parent === root) break;
		// (what of the box lies under its last block, where both end in one column: read, not reckoned)
		const mine = lastBox(el);
		const outer = lastBox(parent);
		const more = mine && outer && api.colOfX(mine.left) === api.colOfX(outer.left) ? outer.bottom - mine.bottom : 0;
		if (more > 0.5) {
			total += more;
			boxes.push(parent);
		}
		el = parent;
	}
	if (closing && el && el !== root) total += closingEdges(ctx, api, el, block);
	return boxes.length || total > 0 ? { px: Math.ceil(total), boxes } : none;
}

/**
 * What the boxes around `last` draw under it where the sheet ends right after it: a box that goes on to the
 * next sheet is closed at the foot of the one it leaves (box-decoration-break: clone: a card of the site's
 * own, a note), so its padding and rule below need room under the last thing that stays. For the boxes that
 * begin in the column `block` stands in: one that came over the edge before is closed at that foot already,
 * and the room is reckoned under it (floorBefore). Without them a listing in a card missed its sheet by the
 * card's 5 px, by the reckoning it would have fitted, no block was named and 42% of the sheet stayed empty
 * though a squeeze closes it; dozens of cards of one deck miss by 3 to 12 px. Read inside a layout.
 */
function closingEdges(ctx, api, last, block) {
	const { win, text: root } = ctx;
	const first = block.getClientRects()[0];
	if (!first) return 0;
	const col = api.colOfX(first.left);
	const px = (value) => Math.max(0, Number.parseFloat(value) || 0);
	let sum = 0;
	for (let up = last.parentElement; up && up !== root; up = up.parentElement) {
		const rects = up.getClientRects();
		// (a container with no box of its own draws nothing)
		if (!rects.length) continue;
		if (api.colOfX(rects[0].left) !== col) break;
		const cs = win.getComputedStyle(up);
		if (cs.boxDecorationBreak === 'clone' || cs.webkitBoxDecorationBreak === 'clone') sum += px(cs.paddingBottom) + px(cs.borderBottomWidth);
	}
	return sum;
}

/** How far down column `col` the ink of `el` reaches, in px from the sheet's top: its lines of text and its pictures. 0 for none. */
function inkFoot(ctx, api, el, col, top) {
	const { doc, sel } = ctx;
	let foot = 0;
	const note = (r) => {
		if (r.height > 0 && api.colOfX(r.left) === col) foot = Math.max(foot, r.bottom - top);
	};
	for (const pic of Array.from(el.querySelectorAll(`img, svg, canvas, video, iframe, hr, ${sel.katex.display}`))) Array.from(pic.getClientRects()).forEach(note);
	// (the one Range of this enter, lent for each reading: paginate.js > rangeOf says why)
	const range = rangeOf(ctx);
	if (!range) return foot;
	const silent = `${sel.katex.mathml}, style, script`;
	const walker = filteredWalker(doc, el, 1 | 4, (node) => (node.nodeType === 3 || !node.matches(silent) ? 1 : 2));
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (node.nodeType !== 3 || !/\S/.test(node.nodeValue)) continue;
		range.selectNodeContents(node);
		Array.from(range.getClientRects()).forEach(note);
	}
	return foot;
}

/**
 * The frame a picture takes its size from, inside `block` (see FRAME_MARK): { el, least }, least being the
 * smallest share the picture may be drawn at there. Null for a picture that sizes itself.
 */
function framed(ctx, pic, block) {
	const el = typeof pic.closest === 'function' ? pic.closest(`[${FRAME_MARK}]`) : null;
	if (!el || !(el === block || block.contains(el)) || !el.getAttribute(FRAME_MARK)) return null;
	let least = FIT_MIN;
	if (typeof ctx.win.getComputedStyle === 'function') {
		const said = Number.parseFloat(ctx.win.getComputedStyle(el).getPropertyValue(FRAME_LEAST));
		if (said > 0 && said <= 1) least = said;
	}
	return { el, least };
}

/**
 * The smallest share of its drawn size at which a picture's own detail stays legible, read inside a layout
 * (`rp`: its box): for a drawing, where its smallest type is TEXT_LEAST px tall (0 for one without type:
 * lines and shapes go as far as anything); for a photograph or screenshot, where it still has RASTER_LEAST
 * of its own pixels across; 1 where nothing is known. Only asked for a hole large enough to go under
 * FIT_MIN (leastOf).
 */
function legibleAt(ctx, pic, rp) {
	const tag = pic.tagName.toLowerCase();
	if (tag === 'img') {
		if (/\.svg(?:[?#]|$)/i.test(pic.getAttribute('src') || '')) return 1;
		const natural = pic.naturalWidth || 0;
		return natural > 0 && rp.width > 0 ? (natural * RASTER_LEAST) / rp.width : 1;
	}
	if (tag !== 'svg' || typeof ctx.win.getComputedStyle !== 'function') return 1;
	const box = pic.viewBox && pic.viewBox.baseVal;
	const drawn = box && box.width > 0 && box.height > 0 ? Math.min(rp.width / box.width, rp.height / box.height) : 1;
	let smallest = Infinity;
	const texts = pic.querySelectorAll('text, tspan, foreignObject *');
	for (let at = 0; at < texts.length && at < TEXTS_MOST; at += 1) {
		const size = Number.parseFloat(ctx.win.getComputedStyle(texts[at]).fontSize) * drawn;
		if (size > 0 && size < smallest) smallest = size;
	}
	return smallest === Infinity ? 0 : TEXT_LEAST / smallest;
}

/**
 * True when `pic` is the picture of one frame of an animation and another frame of its row is at least as tall. The
 * frames stand in a grid of equal columns, and a row of it is as tall as its tallest frame: with this picture
 * alone drawn smaller the row keeps its height, so the figure does, and it stays on the sheet it is on. Such a
 * picture is not tried: every try is a layout of the whole text, and none of them can change anything.
 * (A frame taller than the others of its row, or alone in it, is tried as any picture is.)
 */
function heldBeside(api, pic) {
	const frame = pic.closest(FRAME);
	const frames = frame && frame.parentElement;
	if (!frames || !frames.matches(FRAMES)) return false;
	const mine = frame.getBoundingClientRect();
	const column = api.colOfX(mine.left);
	for (const other of Array.from(frames.children)) {
		if (other === frame || !other.matches(FRAME)) continue;
		const r = other.getBoundingClientRect();
		if (r.height > 0 && api.colOfX(r.left) === column && Math.abs(r.top - mine.top) < 1 && r.height >= mine.height) return true;
	}
	return false;
}

/** How many boxes leadOf() looks out through, and in through: more than any page nests them. */
const LEAD_DEEP = 16;

/** Right under a heading, a label or a title set as a list, a text that ends a sheet has this many lines at least. */
const HEAD_LINES = 3;

/** The title a box opens with, that stays with the first thing under it: a table's head and caption, a dropdown's summary (a note's title bar is the theme's: sel.docusaurus.admonitionHeading). */
const OPENS_BOX = 'thead, caption, summary';

/** True for a displayed formula, and for a box that holds nothing else. */
function isFormula(ctx, el) {
	const { display } = ctx.sel.katex;
	return el.matches(display) || (el.children.length === 1 && el.firstElementChild.matches(display));
}

/** What draws in a line of text without a letter: its box is its ink. */
const IN_LINE_DRAWN = /^(img|svg|canvas|video|iframe|object|embed)$/;

/** The same as a selector: with a formula set in the line, what can make one line of a text higher than its leading. */
const TALL_IN_LINE = 'img, svg, canvas, video, iframe, object, embed';

/**
 * How many lines a text has, counted as lines: `most` at the most (the count stops there). A text of words
 * alone has its height over its leading. Something tall set in a line makes the line higher and no second
 * one: a column of three numbers, a key's picture. (Counted by its height, one line with a column of three in
 * it was three lines, and a heading was left with it at a sheet's foot.) Such a text is read off the boxes of
 * its words, of the pieces of a formula set in the line (each as high as all it holds) and of what is drawn in
 * the line: a box whose middle lies under all that the line so far holds opens the next line, and so does one
 * on a later sheet (`api`, where the caller has it). Where no box can be read, the height says it. A displayed
 * formula is one line up to SOLID_MOST lines high (the measure by which measure/keeps.js holds it as the one line
 * under a heading; its number, read when asked): a fraction in a fraction, 57 px at a leading of 20, counted as three
 * lines, and the heading right over it ended a sheet with it, the pair that keeps.js holds together.
 */
function linesOf(ctx, el, most, api = null) {
	const { win } = ctx;
	const rects = el.getClientRects();
	if (!rects.length) return 0;
	const leading = () => {
		const style = win.getComputedStyle(el);
		return Number.parseFloat(style.lineHeight) || Number.parseFloat(style.fontSize) * 1.5 || 24;
	};
	if (isFormula(ctx, el) && rects[rects.length - 1].bottom - rects[0].top <= SOLID_MOST * leading()) return 1;
	const range = el.querySelector(`${ctx.sel.katex.inline}, ${TALL_IN_LINE}`) ? rangeOf(ctx) : null;
	if (range) {
		let lines = 0;
		let low = Number.NEGATIVE_INFINITY; // the lowest foot of the line so far
		let column = -1;
		const walk = (parent) => {
			for (const node of parent.childNodes) {
				let boxes = null;
				if (node.nodeType === 3) {
					if (!/\S/.test(node.nodeValue)) continue;
					range.selectNodeContents(node);
					boxes = Array.from(range.getClientRects());
				} else if (node.nodeType !== 1) continue;
				else if (node.matches(ctx.sel.katex.inline)) boxes = Array.from(node.querySelectorAll(ctx.sel.katex.base), (base) => base.getBoundingClientRect());
				else if (IN_LINE_DRAWN.test(node.localName)) boxes = [node.getBoundingClientRect()];
				else {
					if (walk(node)) return true;
					continue;
				}
				for (const box of boxes) {
					if (!(box.width > 0) || !(box.height > 0)) continue;
					const on = api ? api.colOfX(box.left) : 0;
					if (on > column || (box.top + box.bottom) / 2 > low + 1) {
						lines += 1;
						low = box.bottom;
						column = Math.max(column, on);
						if (lines >= most) return true;
					} else low = Math.max(low, box.bottom);
				}
			}
			return false;
		};
		walk(el);
		if (lines > 0) return lines;
	}
	return Math.round((rects[rects.length - 1].bottom - rects[0].top) / leading());
}

/**
 * True for what leads the text under it as a heading does: a heading, a label, a title set as a list, and the
 * title of a box: a note's title bar and a dropdown's summary (both are held to what follows them by the
 * stylesheet, as a heading is; a box cut right after its opening is the same foot).
 */
function leadsLikeHead(ctx, el) {
	if (HEADING.test(el.localName) || el.localName === 'summary' || el.hasAttribute(MARKS.lead)) return true;
	if (el.matches(ctx.sel.docusaurus.admonitionHeading)) return true;
	return LIST.test(el.localName) && isTitleList(ctx, el);
}

/**
 * True where a text stands right under a heading (a label, a title set as a list, the title of a note or of a
 * dropdown: leadsLikeHead) and is too short to end a sheet with it: fewer than HEAD_LINES lines (linesOf), the
 * lines of the paragraphs between it and the heading counted with its own (two paragraphs of one line each are
 * two lines under their heading, as one paragraph of two is). Such a text stays with the block it announces
 * (see the top of the file). `api`: the layout it is asked in.
 * A LABEL IN RUNNING TEXT is a line of that text: a short bold label or a run-in title (MARKS.lead) with a
 * paragraph right above it does not stand at the foot as a heading would, the text goes on into it, and its
 * line and the lines above it are counted on. (Seen on the public site: a heading, a line, a label and a line
 * could end a sheet, the two tables they lead to standing whole on the next. The rule saw a label with one
 * line under it: all four rows went over, the sheet stayed 29% empty, the site's only hole, and one of the two
 * tables was drawn at 72% beside its twin at full size.) Right under a heading, or as the first thing after a
 * picture or a box, a label leads as before.
 */
function thinUnderHead(ctx, el, api = null) {
	const { text: root } = ctx;
	// (what stands before an element, out through every box it opens)
	const beforeOf = (from) => {
		let box = from;
		let before = neighbour(ctx, box, 'previousElementSibling');
		for (let depth = 0; depth < LEAD_DEEP && !before && box.parentElement && box.parentElement !== root; depth += 1) {
			box = box.parentElement;
			before = neighbour(ctx, box, 'previousElementSibling');
		}
		return before;
	};
	const plainText = (one) => Boolean(one) && one.localName === 'p' && !leadsLikeHead(ctx, one);
	let lines = 0;
	let at = el;
	for (let texts = 0; texts <= HEAD_LINES; texts += 1) {
		lines += linesOf(ctx, at, HEAD_LINES - lines, api);
		if (lines >= HEAD_LINES) return false;
		const before = beforeOf(at);
		if (!before) return false;
		if (leadsLikeHead(ctx, before)) {
			if (!(before.localName === 'p' && before.hasAttribute(MARKS.lead) && plainText(beforeOf(before)))) return true;
		} else if (before.localName !== 'p') return false;
		at = before;
	}
	return false;
}

/**
 * Inside a layout: the text that is held to a block that moved and may let go of it: { el, end, foot }, or
 * null. `el` is the piece right before the block (out through every box the block opens, and in through the
 * last thing of a box, whose hold counts for the box) that carries the mark of a piece held to what prints
 * after it; `end` is the outermost box it ends (`el` itself where it ends none); `foot` is how far down column
 * `col` that reaches, the block's lead and the floors of those boxes with it: a line let go while the padding
 * under it went over alone would leave the block under a strip of an empty box. Not a heading, not a label and
 * not a title set as a list ("2. **A title**"), which lead what stands under them; and only a piece that
 * stands whole on the block's sheet. Before a displayed formula, or a box that holds nothing else, only where
 * PARTS_FORMULA says so.
 *
 * The box's own title is looked past (OPENS_BOX): where the block is the first thing under it, the two open
 * the next sheet together and the text before the BOX is what may let go. (A table that may break is no
 * whole block: its first row is, and before that row stands the table's own head. The search went into the
 * head and ended there: no text ever let go of a table with a head, which is every table written in
 * Markdown, nor of a note or a dropdown that opens with what does not fit.)
 */
function leadOf(ctx, api, block, col, top) {
	const { win, text: root } = ctx;
	if (typeof win.getComputedStyle !== 'function') return null;
	if (!PARTS_FORMULA && isFormula(ctx, block)) return null;
	const title = `${OPENS_BOX}, ${ctx.sel.docusaurus.admonitionHeading}`;
	let at = block;
	let before = neighbour(ctx, at, 'previousElementSibling');
	for (let depth = 0; depth < LEAD_DEEP && (!before || before.matches(title)); depth += 1) {
		if (before) at = before;
		else if (at.parentElement && at.parentElement !== root) at = at.parentElement;
		else break;
		before = neighbour(ctx, at, 'previousElementSibling');
	}
	if (before && before.matches(title)) return null;
	const end = before;
	for (let depth = 0; depth < LEAD_DEEP && before && !before.hasAttribute(MARKS.next); depth += 1) {
		let last = before.lastElementChild;
		if (last && (!last.getClientRects().length || takesNoRoom(ctx, last))) last = neighbour(ctx, last, 'previousElementSibling');
		before = last;
	}
	if (!before || !before.hasAttribute(MARKS.next) || HEADING.test(before.localName) || before.hasAttribute(MARKS.lead)) return null;
	if (LIST.test(before.localName) && isTitleList(ctx, before)) return null;
	const rects = before.getClientRects();
	if (!rects.length || api.colOfX(rects[0].left) !== col || api.colOfX(rects[rects.length - 1].left) !== col) return null;
	const ends = end === before ? rects : end.getClientRects();
	const last = ends[ends.length - 1];
	if (!last || api.colOfX(last.left) !== col) return null;
	return { el: before, end, foot: Math.max(rects[rects.length - 1].bottom, last.bottom) - top };
}

/**
 * Inside a layout: the box held whole that a text held to a block is, or ends: { el, lead }, or null. `found`
 * is leadOf's answer for a piece that does not fit the hole's room. A quotation whose last words announce the
 * listing under it carries the hold itself, or its last paragraph does, which counts for the box; such a box
 * is held whole by the boxes' rules like any other (measure/boxes.js), and may be let break like any other
 * (releasableBox names them). `lead` is how far down its sheet the box starts, the space above it counted, as
 * hole.lead tells of the block.
 */
function heldBox(ctx, api, found, col, top, join) {
	const whole = `[${WHOLE_BOX}], ${ctx.sel.docusaurus.admonition}:not([${TALL_BOX}])`;
	const el = [found.end, found.el].find((one) => one && typeof one.matches === 'function' && !one.matches('tr') && one.matches(whole));
	if (!el) return null;
	const r = el.getBoundingClientRect();
	return { el, lead: Math.ceil(r.top - top - headOver(api, el, col, r.top - top) + join) };
}

/**
 * Inside a layout: the text that ends column `col` CUT BY ITS OWN HOLD: { el, end, takes }, or null. A piece
 * held to what prints after it (MARKS.next) whose block does not fit under it is cut by the browser, which
 * finds no better place: the piece's last lines go over with the block, and the sheet ends in the middle of a
 * sentence above the room those very lines would stand in. (Seen by every reader of the printed sheets: a
 * paragraph stops at "the direction in which", five lines of its box stay empty under it, and its last two
 * lines open the next sheet over the quotation they lead to.) `by` is the column's lowest ink (lookAt's), `el`
 * the held piece it stands in, `end` the outermost box that ends with it, `takes` what comes back with its
 * last lines, in px. Only where that fits the room (`free`, less what a box that goes on over the edge draws
 * at the foot): a piece cut where its sheet is full is cut as any text is. Never a heading, a label or a
 * title set as a list, as for leadOf.
 */
function tornAt(ctx, api, col, by, free, top) {
	const { text: root } = ctx;
	const from = by && by.node ? by.node.parentElement : null;
	const el = from && typeof from.closest === 'function' ? from.closest(`[${MARKS.next}]`) : null;
	if (!el || el === root || !root.contains(el)) return null;
	if (HEADING.test(el.localName) || el.hasAttribute(MARKS.lead) || (LIST.test(el.localName) && isTitleList(ctx, el))) return null;
	const rects = el.getClientRects();
	if (rects.length < 2 || api.colOfX(rects[rects.length - 1].left) !== col + 1) return null;
	// (the boxes it ends went over with its last lines, and come back with them)
	let end = el;
	for (let depth = 0; depth < LEAD_DEEP; depth += 1) {
		const box = boxAround(end);
		if (!box || box === root || !root.contains(box) || neighbour(ctx, end, 'nextElementSibling')) break;
		end = box;
	}
	const ends = end.getClientRects();
	const last = ends[ends.length - 1];
	if (!last || api.colOfX(last.left) !== col + 1) return null;
	const again = drawnAgain(ctx, api, col + 1);
	const takes = Math.max(rects[rects.length - 1].bottom, last.bottom) - top - again.head;
	return takes > 0 && takes + again.foot <= free ? { el, end, takes: Math.ceil(takes) } : null;
}

/**
 * The sheets more than NEAR empty, each with the block that moved from it, the picture in that block and
 * what a squeeze would do, from one measure: { holes, sheets }, or null when the measure failed. A hole
 * with `near` is a short foot: under HOLE.
 */
function findHoles(ctx, measureOnce, wants = null) {
	let result = null;
	measureOnce('holes', (api) => {
		result = lookAt(ctx, api, wants);
	});
	return result;
}

/** The whole blocks of a page are asked of the lists kept (lookAt) where the text has this many times their number of elements. */
const WHOLE_AGAIN = 20;

/**
 * Inside a layout: the holes and short feet of the page as it is laid out, and the pictures that could have
 * more of their size again: { holes, sheets, grow }. (findHoles's look; growBack reads it in the layout of
 * its own try, so that a try and the look after it are one layout.)
 *
 * `wants` is closeHoles's, and spares what its loop would not read (without it everything is read):
 *   turn(hole)   true for a hole or short foot that still has a turn at which something may be tried;
 *                tries(): true while tries are left. A short foot has its turn only when no hole has one any
 *                more and a try is left, and all that is read for a foot alone is the spaces of its sheet
 *                (squeezeFor). So the feet's spaces are read only in a look with no such hole and with tries
 *                left, and only for the feet that have a turn; else `spaces` is undefined, which closeHoles
 *                takes as "not read". (A deck of 140 sheets has 75 short feet in every look; their spaces
 *                were two fifths of each look.)
 *   kept         { pictures, whole, elements }: lists this call of closeHoles asks the page for once. What
 *                draws in a sheet (pictures, rules, displayed formulas) is neither made nor removed by a
 *                repair. The whole blocks only get fewer (a listing or a box let break) and come back when
 *                that is taken back: the first answer holds every block a later look can find, and where the
 *                text is large against it (WHOLE_AGAIN, with `elements` the number of the text's elements)
 *                asking each of them again is far less than asking the text: 18 ms of a look of 56 on a page
 *                of 160 000 elements, most of them a formula's.
 */
function lookAt(ctx, api, wants = null) {
	const { doc, win, sel, text: root } = ctx;
	let result = null;
	const outer = STILL;
	STILL = { children: new Map(), reaching: new Map() };
	try {
		const top = doc.body.getBoundingClientRect().top;
		const foot = {};
		const lowest = {}; // by column: the text whose box is the lowest ink there ({ node, height }), null where a picture is
		// What is really drawn in a column: lines of text and pictures (a box that breaks is stretched
		// to the column's foot, so boxes say nothing about where the ink ends).
		// (`part`: the part of the page a text is read in. The texts of a part are read last first (see below), and
		// of two texts that end a column on one line the one that stands first in its part is the column's lowest,
		// as it was when a part was read from its start: its line's leading and its hold are what a hole is told by.)
		const col = typeof api.cols === 'function' ? api.cols() : api.colOfX;
		const note = (r, node = null, part = null) => {
			if (!r.height) return;
			const c = col(r.left);
			const at = r.bottom - top;
			const known = foot[c] || 0;
			if (at < known) return;
			if (at === known) {
				const by = lowest[c];
				if (!part || !by || by.part !== part || by.node === node) return;
			}
			foot[c] = at;
			lowest[c] = node ? { node, height: r.height, part } : null;
		};
		/**
		 * Where the line of a column's lowest text ends: the box of the type stands in its line with half of
		 * what the leading adds above it and half below (type of 16 px in a line of 20: 2 px). What comes back
		 * to the sheet stands under the line, not under the type: reckoned from the type, the room was told
		 * 2 px too large where the sheet's edge cuts a text (no box ends there to say better), and a block that
		 * missed the sheet by one px "would have fitted": no reason was found for a sheet left 46% empty.
		 */
		const lineFoot = (c) => {
			const by = lowest[c];
			if (!by || typeof win.getComputedStyle !== 'function' || !by.node.parentElement) return foot[c] || 0;
			const leading = Number.parseFloat(win.getComputedStyle(by.node.parentElement).lineHeight);
			return (foot[c] || 0) + (leading > by.height ? (leading - by.height) / 2 : 0);
		};
		const range = rangeOf(ctx);
		const silent = `${sel.katex.mathml}, style, script`;
		const holder = root.parentElement;
		// (The pictures first: they are few, and a column they fill needs no text read for it.)
		const kept = wants && wants.kept ? wants.kept : null;
		const pictures = (kept && kept.pictures) || Array.from(holder.querySelectorAll(`img, svg, canvas, video, iframe, hr, ${sel.katex.display}`));
		if (kept) kept.pictures = pictures;
		for (const el of pictures) {
			if (!el.parentElement || (el.tagName.toLowerCase() === 'svg' && el.parentElement.closest('svg'))) continue;
			for (const r of Array.from(el.getClientRects())) note(r);
		}
		const text = (node, part) => {
			if (!range || !/\S/.test(node.nodeValue)) return;
			range.selectNodeContents(node);
			for (const r of Array.from(range.getClientRects())) note(r, node, part);
		};
		// (measure/above.js: a box that stands whole above the foot known in its column is not read. Not on a page
		// that stays wider than its sheets, where what sticks out of a column draws in the next.)
		const loose = api.cut ? null : api.loose || null;
		const held = api.cut ? null : holdsItsInk(ctx, loose);
		const room = (r) => {
			const c = col(r.left);
			return col(r.right) === c ? (foot[c] || 0) - (r.bottom - top) : NaN;
		};
		/**
		 * The lines of text inside an element: every text that draws, none inside what `silent` names, the last
		 * first, and none inside a box that stands above what the column is known to hold already.
		 */
		const lines = (element, part) => {
			const kids = element.childNodes;
			for (let at = kids.length - 1; at >= 0; at -= 1) {
				const kid = kids[at];
				if (kid.nodeType === 3) text(kid, part);
				else if (kid.nodeType === 1 && !kid.matches(silent)) {
					// (a drawing that clips what it draws is all in its own box, one of the pictures noted first:
					// words set under its edge are not on paper. measure/above.js > drawingClips)
					if (kid.localName === 'svg' && drawingClips(win, kid)) continue;
					if (held && held(kid)) {
						const boxes = kid.getClientRects();
						// (a block with no box that is not displayed: nothing in it draws. measure/above.js > notDisplayed)
						if (boxes.length ? standsAbove(kid, boxes, room) : notDisplayed(win, kid)) continue;
					}
					lines(kid, part);
				}
			}
		};
		// A hole is a column whose ink ends above the last NEAR of the sheet, so a column whose ink is known
		// to reach lower is settled, and a part of the page with a box in settled columns only has nothing to
		// add: its text is not read. The parts are taken last first, since a column's lowest lines are in
		// its last part; and within a part its boxes are, for the same reason (measure/above.js). (Every text of the page was read, one range for each: 0.27 s of a count of 1.7 s on a
		// page of 82 sheets of formulas, for answers that in most columns came with the last paragraph.) A box
		// of a part stands in every column its content does; where the page stays wider than its sheets, what
		// sticks out reaches into the next columns, and every part is read as before.
		const settled = (c) => (api.H - (foot[c] || 0)) / api.H <= NEAR;
		const parts = [];
		for (const kid of Array.from(holder.childNodes)) {
			if (kid !== root) parts.push(kid);
			else if (!root.matches(silent)) parts.push(...Array.from(root.childNodes));
		}
		if (!holder.closest(silent)) {
			for (let at = parts.length - 1; at >= 0; at -= 1) {
				const part = parts[at];
				if (part.nodeType === 3) {
					text(part, part);
					continue;
				}
				if (part.nodeType !== 1 || part.matches(silent)) continue;
				if (!api.cut) {
					const boxes = Array.from(part.getClientRects());
					if (!boxes.length && notDisplayed(win, part)) continue;
					// (a part that holds something drawn out of its place may draw in a column none of its boxes stands in)
					if (boxes.length > 0 && !(loose && loose.has(part)) && boxes.every((box) => settled(col(box.left)))) continue;
					if (held(part) && standsAbove(part, boxes, room)) continue;
				}
				lines(part, part);
			}
		}
		const holes = [];
		const whole = wholeBlocks(ctx);
		const again = kept && kept.whole && kept.whole.length * WHOLE_AGAIN < kept.elements;
		const all = again ? kept.whole.filter((el) => el.isConnected && el.matches(whole)) : Array.from(root.querySelectorAll(whole));
		if (kept && !kept.whole) kept.whole = all;
		const away = `${sel.katex.inline}, ${NOT_A_CAUSE}`;
		const leaf = leafOf(ctx);
		const land = landColumns(root, api);
		// The column each whole block starts in (null: none that can be a cause), read at the first hole and
		// kept for the others: the layout stands still in here. (Read again for every hole, these boxes were
		// a third of a count on a long page: 2 s of 5.6 s under the profiler, 76 sheets.)
		let starts = null;
		const startOf = (el) => {
			// (its box first: a whole block in what is not displayed has none, and most of a page's may stand there)
			const r = el.getClientRects()[0];
			if (!r || !(r.height > 0)) return null;
			if ((el.closest('svg') && el.tagName.toLowerCase() !== 'svg') || el.closest(away)) return null;
			return api.colOfX(r.left);
		};
		// The page's pictures with their boxes and columns, read at the first hole that asks and kept for the
		// others (giverAbove): the layout stands still in here.
		let givers = null;
		const mayGive = () => {
			if (!givers) givers = picturesOf(ctx, api);
			return givers;
		};
		const spacesOf = (hole) => {
			hole.spaces = squeezeFor(ctx, api, hole, top, hole.short, leaf);
			hole.squeeze = hole.spaces && hole.spaces.share !== null ? hole.spaces : null;
		};
		for (let c = 0; c < api.sheets - 1; c += 1) {
			if (land.has(c) || land.has(c + 1)) continue; // a landscape sheet, or the sheet before one: no hole to close
			const empty = api.H - (foot[c] || 0);
			if (empty / api.H <= NEAR) continue;
			const free = Math.min(api.H - lineFoot(c), api.H - floorBefore(ctx, api, c + 1, top));
			const near = empty / api.H <= HOLE;
			// (A sheet that ends before a break the page asks for ends where it was told to: no hole, however empty.
			// Listed as one with no block, the end of every section counted among the holes left where each section
			// opens a sheet: a foot's repair that left a section's last sheet emptier was taken back for "a hole
			// more", and a last sheet saved was refused for what the page "left empty".)
			if (askedFor(ctx, api, c + 1)) continue;
			// the first whole block at the top of the next column that would not have fitted the room left here
			if (!starts) starts = all.map(startOf);
			const cands = all.filter((el, at) => starts[at] === c + 1);
			// (what opens the next sheet would stand under a space of its own, were it back on this one)
			const join = spaceAbove(ctx, api, c + 1, top, leaf);
			let block = null;
			for (const cand of cands) {
				// (A piece held to what prints after it comes back only together with that: it is no cause by
				// itself. The block after it, where it is a whole one, counts both: the piece stands above it.)
				if (cand.hasAttribute(MARKS.next)) continue;
				const r0 = cand.getBoundingClientRect();
				const lead = r0.top - top - headOver(api, cand, c + 1, r0.top - top);
				if (lead > api.H * LEAD_MOST) break;
				// (with what hangs under it: a block that fits by itself and not with its box's floor moved too)
				if (r0.height + lead + join + hangsUnder(ctx, api, cand, true).px > free) {
					block = cand;
					break;
				}
			}
			if (block) {
				for (let up = block.parentElement; up && up !== root; up = up.parentElement) {
					if (up.getClientRects().length === 1 && cands.includes(up)) block = up;
				}
			}
			let pic = null;
			if (block) {
				const tag = block.tagName.toLowerCase();
				const all = tag === 'img' || tag === 'svg' ? [block] : Array.from(block.querySelectorAll(`img, svg:not(${sel.katex.inline} svg)`));
				let tallest = 0;
				for (const one of all) {
					if (one.closest(CODES) || (one.tagName.toLowerCase() === 'svg' && !(one.viewBox && one.viewBox.baseVal && one.viewBox.baseVal.width))) continue;
					const { height } = one.getBoundingClientRect();
					if (height < PICTURE_LEAST || height <= tallest) continue;
					tallest = height;
					pic = one;
				}
			}
			// (the text that ends this sheet cut by its own hold: tornAt)
			const torn = tornAt(ctx, api, c, lowest[c], free, top);
			// (A short foot with no block that moved whole is a foot like any other: only a hole is listed without
			// one, and a foot whose text is cut by its hold.)
			if (near && !block && !torn) continue;
			const rb = block && block.getBoundingClientRect();
			const over = block ? headOver(api, block, c + 1, rb.top - top) : 0;
			const rp = pic && pic.getBoundingClientRect();
			const frame = pic ? framed(ctx, pic, block) : null;
			// (what must stay with the block at the foot: the floors of the boxes it ends, a small block held to it)
			const under = block ? hangsUnder(ctx, api, block, true) : { px: 0, boxes: [] };
			const hole = {
				sheet: c + 1,
				empty: Math.round((empty / api.H) * 100) / 100,
				el: block,
				pic,
				kind: kindOf(ctx, block, pic),
				width: rp ? rp.width : 0,
				height: rp ? rp.height : 0,
				need: rp ? Math.round(((free - join - (rb.bottom - top - over - rp.height) - under.px - FOOT_ROOM) / rp.height) * 1000) / 1000 : null,
				// (the share that leaves FOOT_LEAST under it: what its smallest share is held against)
				tight: rp ? Math.round(((free - join - (rb.bottom - top - over - rp.height) - under.px - FOOT_LEAST) / rp.height) * 1000) / 1000 : null,
				beside: pic ? heldBeside(api, pic) : false,
				frame: frame ? frame.el : null,
				own: rp && !frame ? ownSize(ctx, pic, rp) : null,
				least: frame ? frame.least : FIT_MIN,
				near,
				was: Number.parseFloat((frame ? frame.el : pic || root).getAttribute(FITTED)) / 100 || 1,
				short: rb ? Math.ceil(rb.bottom - top - over + join + under.px - free) : null,
				under: under.boxes,
				room: Math.floor(free),
				lead: rb ? Math.ceil(rb.top - top - over + join) : 0,
				tall: rb ? rb.height : 0,
				squeeze: null,
				spaces: null,
				floor: null,
				parts: null,
				partsEnd: null,
				opens: null,
				back: false,
				torn: false,
				held: null,
				inner: null,
				run: null,
				giver: null,
				key: block,
			};
			// (the sheet's spaces: `squeeze` where they alone bring the block back, `spaces` whatever they give; a
			// short foot's are read after the last sheet, where one of the feet may be the next thing tried)
			if (block && near && wants) hole.spaces = undefined;
			else if (block) spacesOf(hole);
			if (block && !near) {
				// (the text before the block, where it fits the room and fills the foot: it may stay behind. What a
				// box that goes on over the edge draws again above it, a note's padding, it does not need on the
				// sheet before: reckoned with it, a line of 251 to 260 px in 260 px of room was not tried.)
				// (A text held to a text held to the block, a sentence before a quotation before a listing: where the
				// nearer one does not fit the room, the one further up is asked. Only then: one that fits and would
				// leave the foot too empty, or too little under a heading, has nothing better above it. A card's
				// question, its label, a sentence and a quotation came to 376 px for a room of 293, only the
				// quotation was asked, and 36% of the sheet stayed empty where the sentence could end it.)
				let under = block;
				let lead = leadOf(ctx, api, block, c + 1, top);
				for (let depth = 0; lead && depth < LEAD_DEEP; depth += 1) {
					const takes = lead.foot - drawnAgain(ctx, api, c + 1).head;
					if (takes + join <= free) {
						if ((free - join - takes) / api.H <= LEAD_LEAVES && !thinUnderHead(ctx, lead.el, api)) {
							hole.parts = lead.el;
							hole.partsEnd = lead.end;
							hole.opens = formulaAtTop(ctx, under);
						}
						break;
					}
					// (it does not fit the room: where it is a box held whole, it may break and keep its hold)
					if (!hole.held) hole.held = heldBox(ctx, api, lead, c + 1, top, join);
					under = lead.el;
					lead = leadOf(ctx, api, lead.el, c + 1, top);
				}
			}
			// (The text this sheet ends with is cut by its own hold, and no text that stands whole on the next sheet
			// lets go for more: it lets go, and ends the sheet whole. For a short foot too, which is worth no
			// other letting go: this text is parted already, from its own last lines.)
			if (torn && !hole.parts) {
				const after = neighbour(ctx, torn.end, 'nextElementSibling');
				hole.parts = torn.el;
				hole.partsEnd = torn.end;
				hole.opens = after ? formulaAtTop(ctx, after) : null;
				hole.torn = true;
				if (!block) {
					hole.key = torn.el;
					hole.kind = 'cut text';
				}
			}
			if (block && !near && !hole.parts && c > 0 && !land.has(c - 1)) {
				// (the text held to the block stands on this sheet, the block could not stand under it: all that
				// this sheet holds goes back to the one before where that has the room for it)
				const back = leadOf(ctx, api, block, c, top);
				if (back && !askedFor(ctx, api, c)) {
					const room = Math.min(api.H - (foot[c - 1] || 0), api.H - floorBefore(ctx, api, c, top));
					if (back.foot - drawnAgain(ctx, api, c).head + spaceAbove(ctx, api, c, top, leaf) <= room) {
						hole.parts = back.el;
						hole.partsEnd = back.end;
						hole.opens = formulaAtTop(ctx, block);
						hole.back = true;
						// (a heading with fewer than HEAD_LINES lines under it would end the sheet before: see closeHoles)
						hole.thin = thinUnderHead(ctx, back.el, api);
					}
				}
			}
			// (a box held whole whose listing, held whole too, stands where the sheet would end: let break together)
			if (block && !near && block.hasAttribute(WHOLE_BOX)) hole.inner = listingAcross(ctx, block, rb, free - hole.lead);
			// (No block, or one that stands further down the next sheet than this one has room for: what did not
			// come back is a run of blocks tied one to the next from the head of the next sheet, which no whole
			// block names. See runOf.)
			if (!near && (!block || hole.lead > free)) {
				hole.run = runOf(ctx, api, c + 1, top, free, join, leaf);
				if (!block && hole.run) hole.key = hole.run.el;
			}
			// (how far the picture's own detail lets it go: read only where the hole's size lets it go under FIT_MIN)
			if (pic && !near && !frame && hole.empty > SLIDE_FROM && hole.need < FIT_MIN) hole.floor = legibleAt(ctx, pic, rp);
			// (a picture above the block on this sheet that can give what the block misses by: A PICTURE ABOVE THE BLOCK GIVES)
			if (block && !near && hole.short > 0 && hole.short + SQUEEZE_SLACK <= api.H * (1 - FIT_MIN)) hole.giver = giverAbove(ctx, api, c, hole.short + SQUEEZE_SLACK, mayGive);
			holes.push(hole);
		}
		// (the short feet's spaces: see `wants`)
		const feet = !wants || (wants.tries() && !holes.some((hole) => !hole.near && wants.turn(hole)));
		if (wants && feet) for (const hole of holes) if (hole.near && hole.spaces === undefined && wants.turn(hole)) spacesOf(hole);
		// The pictures a hole's repair drew smaller that stand where there is room for more of them (growBack):
		// the room under the block, down to FOOT_ROOM above the foot of its sheet, less what the boxes that go on
		// over that edge draw again there. (No picture of the page is one on most looks: nothing is read.)
		const grow = [];
		for (const el of Array.from(root.querySelectorAll(`[${FITTED}]`))) {
			const own = OWN.get(el);
			const was = Number.parseFloat(el.getAttribute(FITTED)) / 100;
			if (!own || own.end || !(was > 0 && was < 1) || !own.block.isConnected || !own.pic.isConnected) continue;
			const rp = own.pic.getBoundingClientRect();
			// (a picture that gave its room to a block under it: the room is what is left under that block, as long
			// as the two stand on one sheet)
			const at = own.block !== own.pic && !own.block.contains(own.pic) && !(own.block.getClientRects().length === 1 && api.colOfX(own.block.getBoundingClientRect().left) === api.colOfX(rp.left)) ? own.pic : own.block;
			if (at.getClientRects().length !== 1) continue;
			const rb = at.getBoundingClientRect();
			const c = api.colOfX(rb.left);
			if (land.has(c) || !(rp.height > 0)) continue;
			const under = hangsUnder(ctx, api, at);
			const share = (room) => Math.min(1, Math.floor(((rp.height + room) / rp.height) * was * 1000) / 1000);
			let room = api.H - FOOT_ROOM - (rb.bottom - top) - under.px;
			if (share(room) - was < GROW_LEAST) continue;
			if (c + 1 < api.sheets) room -= drawnAgain(ctx, api, c + 1).foot;
			if (share(room) - was < GROW_LEAST) continue;
			grow.push({ key: el, pic: own.pic, frame: own.frame, own: own.frame ? null : ownSize(ctx, own.pic, rp), el: at, sheet: c + 1, was, share: share(room), width: rp.width, height: rp.height, under: under.boxes });
		}
		result = { holes, sheets: api.sheets, grow, feet };
	} finally {
		STILL = outer;
	}
	return result;
}

/**
 * Inside a layout: true when a hole's block stands on the hole's sheet with all that hangs under it (hangsUnder).
 * Or on an earlier one: text held to text held to the block stood on a sheet each, and with the block drawn
 * smaller the whole chain stands on the sheet before the hole's (refused, the block was drawn smaller still and
 * the sheets stayed as they were).
 */
/**
 * The listing held whole inside a box held whole that stands where the sheet would end, were the box let break
 * with `inside` px of it on the hole's sheet: the listing that must be let break with the box, or null. A
 * drop-down that holds one listing is a box of a third of a sheet with nothing in it that may break: let go
 * alone, it went over whole as before, and four sheets of a page of twelve such drop-downs stayed 28% empty.
 * Only a listing with the lines for a clean cut whose first piece finds room (as releasable() asks of one that
 * stands by itself).
 */
function listingAcross(ctx, box, rb, inside) {
	const { sel } = ctx;
	for (const listing of Array.from(box.querySelectorAll(`${sel.docusaurus.codeBlock}[${SHORT_LISTING}]`))) {
		const r = listing.getBoundingClientRect();
		const from = r.top - rb.top;
		if (!(from < inside && from + r.height > inside)) continue;
		const lines = listing.querySelectorAll(sel.prism.line).length;
		return lines >= RELEASE_LINES && from + (r.height / lines) * RELEASE_FIRST <= inside ? listing : null;
	}
	return null;
}

/**
 * Inside a layout: THE RUN that opens column `col`: the blocks tied one to the next from the head of the column
 * to the first place the page may be cut there, as the stylesheets ask it (a break-after or a break-before
 * that holds, a break-inside that keeps whole, the lines a paragraph keeps together at a cut):
 * { el, over, last, end, ties }, or null where nothing begins at the column's head, where the run does not
 * end in the column, and where it cannot be told.
 *   el     what opens the column: the outermost block that begins at its head;
 *   over   px: what stands above it there and does not come back with it (what a box that goes on draws
 *          again at a head, a table's head said again);
 *   last   the block the run ends with, or inside (a paragraph that may be cut after its first lines);
 *   end    px from the column's top to that first cut;
 *   ties   the holds between two items of a list along the run that the list's own rule makes (_lists.scss: a
 *          first item with the second, the last but one with the last), each { el, end }: the item, and where
 *          the run would end were it let go there.
 * WHY: a hole whose cause is no whole block. A heading, the label of a card, a sentence that announces a list
 * and the list's first two items are one run: together they missed 276 px of room by 4 and left 34% of a sheet
 * empty; the first whole block further down was taken for the cause, with more above it than the sheet had
 * room for, and nothing could be tried on it.
 * A reading of the page's rules, not a layout: whatever is tried from it is tried in a layout (closeHoles).
 */
function runAt(ctx, api, col, top, leaf) {
	const { win, text: root } = ctx;
	if (typeof win.getComputedStyle !== 'function') return null;
	const px = (value) => Math.max(0, Number.parseFloat(value) || 0);
	const style = (el) => win.getComputedStyle(el);
	const kidsOf = (el) => blockChildren(ctx, el).filter((kid) => kid.getClientRects().length > 0 && !takesNoRoom(ctx, kid));
	// (lines of a box that no block stands for: words, or something drawn in a line)
	const loose = (node) => {
		if (node.nodeType === 3) return /\S/.test(node.nodeValue || '');
		if (node.nodeType !== 1 || !inLine(ctx, node) || node.hasAttribute(MARKS.empty) || !node.getClientRects().length) return false;
		return /\S/.test(node.textContent || '') || Boolean(node.querySelector(TALL_IN_LINE));
	};
	const looseBefore = (box, kid) => {
		for (const node of Array.from(box.childNodes)) {
			if (node === kid || (node.nodeType === 1 && node.contains(kid))) return false;
			if (loose(node)) return true;
		}
		return false;
	};
	const looseAfter = (el) => {
		for (let node = el.nextSibling; node; node = node.nextSibling) {
			if (loose(node)) return true;
			if (node.nodeType === 1 && !inLine(ctx, node) && (node.getClientRects().length || node.getAttribute(THROUGH) === 'through')) return false;
		}
		return false;
	};
	// what opens the column, and what stands over it there
	let parent = root;
	let opener = null;
	let over = 0;
	for (let depth = 0; depth < 16 && !opener; depth += 1) {
		const found = firstReaching(api, blockChildren(ctx, parent), col);
		if (!found) return null;
		const from = api.colOfX(found.rects[0].left);
		if (from > col) return null;
		if (from === col) opener = found.el;
		else {
			if (isOurs(found.el) || found.el.matches(leaf)) return null;
			const cs = style(found.el);
			if (cs.boxDecorationBreak === 'clone' || cs.webkitBoxDecorationBreak === 'clone') over += px(cs.paddingTop) + px(cs.borderTopWidth);
			parent = found.el;
		}
	}
	if (!opener) return null;
	const above = opener.getClientRects()[0].top - top;
	over += headOver(api, opener, col, above - over);
	// (lines that go on over the edge stand above it: the page was cut inside a block, no run was held back)
	if (above - over >= 1) return null;
	over = above;
	const bottomOf = (el) => {
		const rects = el.getClientRects();
		const last = rects[rects.length - 1];
		return last && api.colOfX(last.left) === col ? last.bottom - top : null;
	};
	// (the hold before a block: its own, or the one its first block hands out to it)
	const heldBefore = (el) => {
		let cur = el;
		for (let depth = 0; depth < 12; depth += 1) {
			const cs = style(cur);
			if (holds(cs.breakBefore)) return true;
			if (isOurs(cur) || cur.matches(leaf) || SIDE_BY_SIDE.test(cs.display)) return false;
			const kids = kidsOf(cur);
			if (!kids.length || looseBefore(cur, kids[0])) return false;
			[cur] = kids;
		}
		return false;
	};
	// Down to the first thing in a block that stays whole: { at, cut }, `cut` where the page may be cut inside
	// it before anything in it ends (px from the column's top), else null.
	const enter = (el) => {
		let cur = el;
		for (let depth = 0; depth < 16; depth += 1) {
			const cs = style(cur);
			if (holds(cs.breakInside) || isOurs(cur) || SIDE_BY_SIDE.test(cs.display) || cur.localName === 'tr') return { at: cur, cut: null };
			// (a table is cut between its rows, whatever leafOf says of it)
			const rows = /^(table|thead|tbody|tfoot)$/.test(cur.localName);
			const kids = !rows && cur.matches(leaf) ? [] : kidsOf(cur);
			if (!kids.length) {
				// lines of text: the page may be cut after the first of them where there are enough for both sides
				if (rows || (cur.matches(leaf) && !TEXT_LEAF.test(cur.localName))) return { at: cur, cut: null };
				const rects = cur.getClientRects();
				const first = Math.max(1, Number.parseInt(cs.orphans, 10) || 2);
				const least = first + Math.max(1, Number.parseInt(cs.widows, 10) || 2);
				if (rects.length !== 1 || linesOf(ctx, cur, least, api) < least) return { at: cur, cut: null };
				const line = Number.parseFloat(cs.lineHeight) || Number.parseFloat(cs.fontSize) * 1.5 || 24;
				return { at: cur, cut: rects[0].top - top + px(cs.paddingTop) + px(cs.borderTopWidth) + line * first };
			}
			// (lines, then a block: the page may be cut between them unless the block holds on to them)
			if (looseBefore(cur, kids[0]) && !heldBefore(kids[0])) return { at: cur, cut: kids[0].getClientRects()[0].top - top - px(style(kids[0]).marginTop) };
			[cur] = kids;
		}
		return { at: cur, cut: null };
	};
	const ties = [];
	let piece = enter(opener);
	for (let steps = 0; steps < RUN_STEPS; steps += 1) {
		if (piece.cut !== null) return { el: opener, over, last: piece.at, end: piece.cut, ties };
		// The hold after the piece: its own, and that of every box it ends (a hold is handed out through a
		// last block). `solid`: the outermost box it ends that has a box of its own.
		let at = piece.at;
		let solid = at;
		let own = holds(style(at).breakAfter);
		let inner = false;
		let next = null;
		let text = false;
		for (let depth = 0; depth < 16 && !next && !text; depth += 1) {
			text = looseAfter(at);
			if (text) break;
			next = neighbour(ctx, at, 'nextElementSibling');
			if (next) break;
			const up = at.parentElement;
			// (the text ends with the run: there is no cut to find)
			if (!up || up === root) return null;
			if (up.getClientRects().length) {
				inner = inner || own;
				own = holds(style(up).breakAfter);
				solid = up;
			}
			at = up;
		}
		if (!next && !text) return null;
		const end = bottomOf(solid);
		// (the run does not end in this column: no room of a sheet holds it)
		if (end === null) return null;
		if (text) return own || inner ? null : { el: opener, over, last: solid, end, ties };
		const before = heldBefore(next);
		if (!own && !inner && !before) return { el: opener, over, last: solid, end, ties };
		// (held by the list's rule and by nothing else: this hold may be let go)
		if (own && !inner && !before && solid === at && at.localName === 'li' && next.localName === 'li' && !at.hasAttribute(MARKS.next)) ties.push({ el: at, end });
		piece = enter(next);
	}
	return null;
}

/**
 * Inside a layout: what the run that opens column `col` (runAt) needs to stand in the `free` px at the foot of
 * the sheet before: { el, last, short, squeeze, tie }, or null where no run can be told.
 *   short    px by which the run misses that room, with the space that would stand above it there (`join`) and
 *            the closing edges of the boxes it would be cut in (closingEdges);
 *   squeeze  the spaces of the sheet and of the run where they give that much (squeezeFor);
 *   tie      a hold between two items of a list in the run, where the run fits once it is let go, fills the
 *            foot, and the item may end a sheet (thinUnderHead): { el }. The last such one.
 * Null too where the run is reckoned to fit: it did not come back, so something no reading of the rules knows
 * holds it (a box the browser never cuts, taken for lines of text), and a try would be a guess.
 */
function runOf(ctx, api, col, top, free, join, leaf) {
	const run = runAt(ctx, api, col, top, leaf);
	if (!run) return null;
	const needs = (end, last) => end - run.over + join + closingEdges(ctx, api, last, run.el);
	const short = Math.ceil(needs(run.end, run.last) - free);
	if (!(short > 0)) return null;
	const spaces = squeezeFor(ctx, api, { sheet: col, el: run.el }, top, short, leaf, run.end);
	let tie = null;
	for (const one of run.ties) {
		const left = free - needs(one.end, one.el);
		if (left >= 0 && left / api.H <= LEAD_LEAVES && !thinUnderHead(ctx, one.el, api)) tie = { el: one.el };
	}
	return { el: run.el, last: run.last, short, squeeze: spaces && spaces.share !== null ? spaces : null, tie };
}

/**
 * The page's pictures that a repair may draw smaller, with their boxes and columns: [{ pic, r, c }]. A drawing
 * with a view box of its own (none inside another drawing, none of a formula), a picture file; none of a code's
 * (CODES), none under PICTURE_LEAST. Read inside a layout.
 */
function picturesOf(ctx, api) {
	const { sel, text: root } = ctx;
	const found = [];
	if (!root) return found;
	for (const pic of Array.from(root.querySelectorAll(`img, svg:not(${sel.katex.inline} svg)`))) {
		if (pic.tagName.toLowerCase() === 'svg' && (pic.parentElement.closest('svg') || !(pic.viewBox && pic.viewBox.baseVal && pic.viewBox.baseVal.width))) continue;
		if (pic.closest(CODES)) continue;
		const r = pic.getBoundingClientRect();
		if (r.height >= PICTURE_LEAST) found.push({ pic, r, c: api.colOfX(r.left) });
	}
	return found;
}

/**
 * A PICTURE ABOVE THE BLOCK GIVES (the top of the file): the picture of column `col` that gives `need` px at the
 * largest share of its size, the tallest one, as { pic, frame, width, height, least, scale, was } for
 * drawSmaller(); null where none can within its smallest share. All that stands in the column of a hole's
 * sheet stands above the block that missed it. None that a repair has drawn smaller already (it has given, and
 * growBack reckons with one share for each), none held by a taller frame beside it.
 */
function giverAbove(ctx, api, col, need, pictures) {
	let best = null;
	for (const { pic, r, c } of pictures()) {
		if (c !== col || (best && r.height <= best.height)) continue;
		const scale = Math.floor(((r.height - need) / r.height) * 1000) / 1000;
		if (!(scale > 0)) continue;
		// (a frame says itself how far its picture may go, as it does for the last sheet: tailPicture)
		const frame = framed(ctx, pic, ctx.text);
		const least = frame ? frame.least : FIT_MIN;
		if (scale < least) continue;
		if (pic.hasAttribute(FITTED) || (frame && frame.el.hasAttribute(FITTED)) || heldBeside(api, pic)) continue;
		if (slipsBeside(ctx, pic, r, scale, pictures())) continue;
		if (!frame && scale < readableAt(ctx, pic, r)) continue;
		best = { pic, frame: frame ? frame.el : null, own: frame ? null : ownSize(ctx, pic, r), width: r.width, height: r.height, least, scale, was: 1 };
	}
	return best;
}

/**
 * The smallest share at which a drawing that is none of the hole's own may still be drawn: its smallest type stays
 * at the size under which the report calls a drawing's type too small (diagnostics/detectors.js, smallestPt), or
 * keeps the size it has where that is smaller already. 0 for a picture file and for a drawing without type.
 */
function readableAt(ctx, pic, r) {
	if (pic.tagName.toLowerCase() !== 'svg') return 0;
	const legible = legibleAt(ctx, pic, r);
	return Math.min(1, (legible * GIVER_TYPE) / TEXT_LEAST);
}

/**
 * True where a picture drawn at `scale` would leave the room beside it for a picture that stands under or over it
 * in the same box of lines (two pictures in one paragraph, one a line): the other would slip up beside it.
 */
function slipsBeside(ctx, pic, r, scale, pictures) {
	const boxOf = (el) => {
		let up = el.parentElement;
		while (up && inLine(ctx, up)) up = up.parentElement;
		return up;
	};
	const box = boxOf(pic);
	const cs = box && typeof ctx.win.getComputedStyle === 'function' ? ctx.win.getComputedStyle(pic) : null;
	if (!cs || !/^inline/.test(cs.display)) return false;
	return pictures.some((one) => one.pic !== pic && (one.r.top >= r.bottom - 1 || one.r.bottom <= r.top + 1) && box.contains(one.pic) && boxOf(one.pic) === box
		&& /^inline/.test(ctx.win.getComputedStyle(one.pic).display) && one.r.width + r.width * scale <= box.getBoundingClientRect().width);
}

/**
 * Draws the picture above a hole's block (hole.giver) at the share that gives what the block misses by, and
 * returns that share, or null with the page as it was where the block does not come back for it (the picture
 * stands beside something as tall, or in a box of a fixed height: its room is not the column's). One layout,
 * counted with the settle's tries. `changed.page` as for fitPicture.
 */
function giveRoom(ctx, measureOnce, hole, changed, spent) {
	const { giver } = hole;
	spent.tries += 1;
	const mark = ctx.ledger.mark();
	drawSmaller(ctx, { ...giver, el: hole.el }, giver.scale);
	const m = measureOnce('fit', (api) => staysWith(api, hole));
	const stays = Boolean(m && m.answer === true);
	if (spent.log) spent.log.push({ sheet: hole.sheet, how: 'a picture above gives', pic: ctx.log.el(giver.pic), scale: giver.scale, of: Math.round(giver.height), stays });
	if (stays) {
		changed.page = true;
		return giver.scale;
	}
	if (ctx.ledger.rollback(mark).failed.length > 0) changed.page = true;
	return null;
}

function staysWith(api, hole) {
	const sheet = api.sheetOf(hole.el);
	if (!(sheet >= 1 && sheet <= hole.sheet)) return false;
	return (hole.under || []).every((box) => api.lastSheetOf(box) === sheet);
}

/**
 * The smallest share a hole's picture may be drawn at: a short foot is worth less than a hole, a frame may
 * say its own, and a large hole is worth more than FIT_MIN: from SLIDE_FROM of the sheet on the share goes
 * down to FIT_FLOOR at SLIDE_TO, as far as the picture's own detail stays legible (`floor`: legibleAt).
 */
export function leastOf(hole) {
	const was = hole.was || 1;
	// (of its own size, as for a hole: a picture that saved the last sheet at 0.73 was drawn at 0.9 of that
	// again for a short foot, 0.65 of its size)
	if (hole.near) return Math.max(NEAR_FIT_MIN, hole.least || 0) / was;
	const least = (hole.least || FIT_MIN) / was;
	if (hole.frame || !(hole.empty > SLIDE_FROM) || hole.floor === null || hole.floor === undefined) return least;
	const slid = FIT_MIN - (FIT_MIN - FIT_FLOOR) * Math.min(1, (hole.empty - SLIDE_FROM) / (SLIDE_TO - SLIDE_FROM));
	return Math.min(least, Math.max(slid / was, FIT_FLOOR / was, hole.floor));
}

/** The scales tried for a picture that needs `need` of its size: from just under that down to FIT_MIN, a step apart. */
function scalesFor(need, least = FIT_MIN) {
	const scales = [];
	for (let scale = Math.min(FIT_FIRST, need); scale >= least - 1e-9; scale -= FIT_STEP) scales.push(scale);
	if (scales.length > 0 && scales[scales.length - 1] - least > 0.002) scales.push(least);
	return scales;
}

/**
 * What a hole reads like: the same again means the same block with the same room. Not the number of its sheet:
 * a sheet saved earlier in the page moves every hole after it and changes none of them (a squeeze refused on
 * sheet 31 was tried again on sheet 30, a listing let break on 33 again on 32: two layouts and two of the
 * page's tries for nothing). And whether its text may go back (hole.back): that hangs on the room of the sheet
 * BEFORE the hole's, which a repair further up changes while every measure of the hole itself stays. (Three
 * lines stayed alone on their sheet, 93% empty, before a formula as tall as a sheet: the sheet before them was
 * full at the first look, and had the room once a short foot above it was closed. Given up as it read, the
 * hole was not asked again, by that asking or the next.)
 */
function readsLike(hole) {
	return [hole.empty, hole.need, Math.round(hole.width), Math.round(hole.height), hole.short, ...(hole.run ? [hole.run.short] : []), ...(hole.back ? ['back'] : [])].join('|');
}

/**
 * The measures of a hole that is left, for the report: the room at the foot (px), what stands above the block
 * on the next sheet and comes back with it (`lead`: more than the room where the block is not the cause, see
 * closeHoles), how far the block misses the sheet (`short`), and which repairs its look found open. Numbers
 * only: a reader of the report sees why nothing was tried. (Not the block's height: a count made again from
 * its logbook tells the same holes, and a block's height is not one of the things it keeps.)
 */
function measuresOf(hole) {
	// (`run`: px by which the run of tied blocks that opens the next sheet misses the room, where one was read)
	const blind = hole.run ? { run: hole.run.short } : {};
	if (!hole.el) return { room: hole.room, ...blind };
	return {
		room: hole.room,
		lead: hole.lead,
		short: hole.short,
		...blind,
		...(hole.squeeze ? { squeeze: hole.squeeze.share } : {}),
		...(hole.giver ? { gives: hole.giver.scale } : {}),
		...(hole.parts ? { parts: hole.torn ? 'cut' : hole.back ? (hole.thin ? 'back-thin' : 'back') : 'stay' } : {}),
	};
}

/** A hole as the report keeps it: no elements, only facts. */
function plain(ctx, hole, extra) {
	return { sheet: hole.sheet, empty: hole.empty, kind: hole.kind, need: hole.need, ...(hole.near ? { near: true } : {}), ...(hole.el ? { el: ctx.log.el(hole.el) } : {}), ...extra };
}

/**
 * Squeezes a hole's sheet (see the top of the file) and returns the share its spaces are drawn at, or null with
 * the page as it was when the block does not come back. `changed.page` as for fitPicture; `spent.tries` counts
 * the layouts tried.
 */
/** Draws a hole's spaces (`spaces`: squeezeFor's) at a share of their size: through the ledger, so a rollback takes it back. */
function drawSpaces(ctx, hole, spaces, share) {
	const { ledger } = ctx;
	for (const space of spaces) {
		if (space.top > 0) ledger.style(space.el, 'margin-top', `${Math.round(space.top * share * 100) / 100}px`, 'important');
		if (space.bottom > 0) {
			const below = `${Math.round(space.bottom * share * 100) / 100}px`;
			// (The room under a tab panel that ends its sheet is a margin for as long as the panel carries that mark,
			// and its padding when the mark has gone: with the block the squeeze brings back, the next panel may come
			// back too, and the mark goes. The room is written by its own name, which the stylesheet reads for both.
			// css/print/_dropdowns-tabs.scss says what a written margin did.)
			if (space.el.hasAttribute(MARKS.tabEnd)) ledger.style(space.el, MARKS.roomProperty, below);
			// (A heading that a later round gives room below it (breaks.js: --pe-need) takes that room back by this same margin:
			// a share written as a length alone stood in its way, and the room was blank paper between a heading and its text.)
			else ledger.style(space.el, 'margin-bottom', HEADING.test(space.el.localName) ? `calc(${below} - var(${MARKS.needProperty}, 0px))` : below, 'important');
		}
		// (A space that has given is marked: no later squeeze takes from it again. The mark is the page's, set
		// through the ledger, so a try that is rolled back takes it off, a settle made again from its logbook
		// sets it again, and a later asking reads it whoever asks.)
		ledger.attr(space.el, MARKS.given, '');
	}
	ledger.attr(hole.el, SQUEEZED, String(Math.round(share * 100)));
}

function squeezeSheet(ctx, measureOnce, hole, changed, spent) {
	const { ledger } = ctx;
	const tryAt = (share) => {
		spent.tries += 1;
		const mark = ledger.mark();
		drawSpaces(ctx, hole, hole.squeeze.spaces, share);
		const m = measureOnce('fit', (api) => staysWith(api, hole));
		const stays = Boolean(m && m.answer === true);
		if (spent.log) spent.log.push({ sheet: hole.sheet, how: 'squeeze', share, of: hole.squeeze.total, short: hole.short, ...(hole.run === true ? { run: true } : {}), stays });
		if (stays) {
			changed.page = true;
			return true;
		}
		if (ledger.rollback(mark).failed.length > 0) changed.page = true;
		return false;
	};
	const first = hole.squeeze.share;
	if (tryAt(first)) return first;
	if (first - SQUEEZE_MOST >= SQUEEZE_AGAIN && spent.tries < spent.most && tryAt(SQUEEZE_MOST)) return SQUEEZE_MOST;
	return null;
}

/**
 * A hole's run (hole.run: runOf) as squeezeSheet takes a hole: what opens the next sheet stands for the block,
 * and it has come back when it stands on the hole's sheet, cut wherever the page then allows.
 */
function runHole(hole) {
	return { sheet: hole.sheet, el: hole.run.el, squeeze: hole.run.squeeze, short: hole.run.short, under: [], run: true };
}

/**
 * A hold between two items of a list is let go (hole.run.tie; the list's own rule, which _lists.scss lifts
 * where it reads data-pe-free): the run that did not come back ends a block sooner, at an item that may end a
 * sheet. True when what opens the next sheet stands on the hole's sheet then; else the page is as it was.
 */
function releaseItem(ctx, measureOnce, hole, changed, spent) {
	spent.tries += 1;
	const mark = ctx.ledger.mark();
	ctx.ledger.attr(hole.run.tie.el, MARKS.free, 'first last');
	const m = measureOnce('fit', (api) => staysWith(api, { sheet: hole.sheet, el: hole.run.el, under: [] }));
	const stays = Boolean(m && m.answer === true);
	if (spent.log) spent.log.push({ sheet: hole.sheet, how: 'release-item', stays });
	if (stays) {
		changed.page = true;
		return true;
	}
	if (ctx.ledger.rollback(mark).failed.length > 0) changed.page = true;
	return false;
}

/**
 * True for a listing that is held whole, has the lines for a clean cut, and whose first piece (what stands
 * above it on the next sheet, its head and RELEASE_FIRST of its lines, reckoned from its height) finds room
 * at the hole's foot: only then is letting it break tried.
 */
function releasable(ctx, hole) {
	const { sel } = ctx;
	if (hole.near || !hole.el || !hole.el.matches(`${sel.docusaurus.codeBlock}[${SHORT_LISTING}]`)) return false;
	const lines = hole.el.querySelectorAll(sel.prism.line).length;
	if (lines < RELEASE_LINES) return false;
	return hole.lead + (hole.tall / lines) * RELEASE_FIRST <= hole.room;
}

/** Lets a listing that was held whole break: true when its first lines then stand on the hole's sheet. */
function releaseListing(ctx, measureOnce, hole, changed, spent) {
	spent.tries += 1;
	const mark = ctx.ledger.mark();
	ctx.ledger.attr(hole.el, SHORT_LISTING, null);
	const m = measureOnce('fit', (api) => api.sheetOf(hole.el));
	const stays = Boolean(m && m.answer === hole.sheet);
	if (spent.log) spent.log.push({ sheet: hole.sheet, how: 'release', stays });
	if (stays) {
		changed.page = true;
		return true;
	}
	if (ctx.ledger.rollback(mark).failed.length > 0) changed.page = true;
	return false;
}

/**
 * True for a box that is held whole (measure/boxes.js) and may be let break to close a hole: the room under
 * what stands above it takes a first piece worth having. Not a table's row, which never breaks.
 */
function releasableBox(ctx, hole) {
	const { sel } = ctx;
	if (hole.near || !hole.el || hole.el.matches('tr')) return false;
	if (!hole.el.matches(`[${WHOLE_BOX}], ${sel.docusaurus.admonition}:not([${TALL_BOX}])`)) return false;
	return hole.room - hole.lead >= RELEASE_ROOM;
}

/**
 * Lets a box that was held whole break: true when its first piece then stands on the hole's sheet and fills
 * it (the foot no emptier than RELEASE_LEAVES). A box whose first piece is its head and little else, the
 * next thing in it too tall for the room, is whole again: a hole inside an open box reads worse than a hole.
 */
function releaseBox(ctx, measureOnce, hole, changed, spent) {
	spent.tries += 1;
	const mark = ctx.ledger.mark();
	if (hole.el.hasAttribute(WHOLE_BOX)) ctx.ledger.attr(hole.el, WHOLE_BOX, null);
	ctx.ledger.attr(hole.el, TALL_BOX, '');
	// (the listing that stands where the sheet would end is let break with its box: listingAcross)
	if (hole.inner) ctx.ledger.attr(hole.inner, SHORT_LISTING, null);
	let left = null;
	const m = measureOnce('fit', (api) => {
		if (api.sheetOf(hole.el) !== hole.sheet) return false;
		const top = ctx.doc.body.getBoundingClientRect().top;
		left = (api.H - inkFoot(ctx, api, hole.el, hole.sheet - 1, top)) / api.H;
		return left <= RELEASE_LEAVES;
	});
	const stays = Boolean(m && m.answer === true);
	if (spent.log) spent.log.push({ sheet: hole.sheet, how: 'release-box', stays, ...(hole.inner ? { listing: true } : {}), ...(left === null ? {} : { left: Math.round(left * 100) / 100 }) });
	if (stays) {
		changed.page = true;
		return true;
	}
	if (ctx.ledger.rollback(mark).failed.length > 0) changed.page = true;
	return false;
}

/** True for a hole with a box held whole that is held to its block (hole.held) and has room for a first piece worth having. */
function releasableHeld(hole) {
	return !hole.near && Boolean(hole.held) && hole.room - hole.held.lead >= RELEASE_ROOM;
}

/**
 * Lets the box held whole that is held to a hole's block break, its hold as it is (hole.held): true when its
 * first piece then stands on the hole's sheet and fills it (the foot no emptier than RELEASE_LEAVES), as for
 * a block that is such a box (releaseBox). What goes over with the block is the box's end, two lines of it
 * where it holds text: where the browser cuts a text that is held to what follows it.
 */
function releaseHeld(ctx, measureOnce, hole, changed, spent) {
	const box = hole.held.el;
	spent.tries += 1;
	const mark = ctx.ledger.mark();
	if (box.hasAttribute(WHOLE_BOX)) ctx.ledger.attr(box, WHOLE_BOX, null);
	ctx.ledger.attr(box, TALL_BOX, '');
	let left = null;
	const m = measureOnce('fit', (api) => {
		if (api.sheetOf(box) !== hole.sheet) return false;
		const top = ctx.doc.body.getBoundingClientRect().top;
		left = (api.H - inkFoot(ctx, api, box, hole.sheet - 1, top)) / api.H;
		return left <= RELEASE_LEAVES;
	});
	const stays = Boolean(m && m.answer === true);
	if (spent.log) spent.log.push({ sheet: hole.sheet, how: 'release-held', stays, ...(left === null ? {} : { left: Math.round(left * 100) / 100 }) });
	if (stays) {
		changed.page = true;
		return true;
	}
	if (ctx.ledger.rollback(mark).failed.length > 0) changed.page = true;
	return false;
}

/**
 * True for a hole whose look leaves closeHoles something to try: a picture that may be drawn smaller, or, with
 * tries left (`tries`), one of the repairs that are counted. As closeHoles asks for each of them. (A hole given
 * up earlier in the settle and found as it was is tried for nothing: closeHoles's `before`, asked there.)
 */
function hasTurn(ctx, hole, tries) {
	if (hole.pic && !(hole.tight < leastOf(hole)) && !hole.beside) return true;
	if (!tries) return false;
	if (hole.squeeze || hole.parts || releasable(ctx, hole) || releasableBox(ctx, hole) || releasableHeld(hole)) return true;
	if (hole.pic && hole.tight < leastOf(hole) && !hole.near && !hole.beside && givenBySpaces(hole) > 0) return true;
	return Boolean(hole.run && (hole.run.squeeze || hole.run.tie));
}

/** The room above a formula that opens a sheet, in px (formulaAtTop). */
const FORMULA_ROOM = 1;

/**
 * The displayed formula a block opens with: itself, or the first thing in it, box in box, with no word before
 * it; null for any other block, and for a formula that has room of its own above it already.
 * A formula's ink rises a fraction of a px above its box (the tops of tall brackets: 0.4 px read). In the
 * middle of a sheet that shows nowhere. Where the formula OPENS a sheet, that ink lies above the sheet's edge,
 * and the tops of four brackets were printed at the very foot of the sheet before, a tenth of a millimetre
 * high. A sentence is held to its formula, so a text let go here is nearly the only way a formula comes to
 * open a sheet (the one such place on 1985 sheets): it gets FORMULA_ROOM of room above it with the letting go
 * (releaseLead), through the ledger, and the try is measured with it. Read inside a layout (hole.opens).
 */
function formulaAtTop(ctx, block) {
	const { display } = ctx.sel.katex;
	const opens = (el) => {
		for (const node of el.childNodes) {
			if (node.nodeType === 1) return node;
			if (node.nodeType === 3 && /\S/.test(node.nodeValue)) return null;
		}
		return null;
	};
	for (let el = block, depth = 0; el && depth < LEAD_DEEP; el = opens(el), depth += 1) {
		if (!el.matches(display)) continue;
		const above = typeof ctx.win.getComputedStyle === 'function' ? Number.parseFloat(ctx.win.getComputedStyle(el).paddingTop) : 0;
		return above > 0 ? null : el;
	}
	return null;
}

/**
 * Lets the text before a block that moved go of it (hole.parts: leadOf): true when that text then ends on
 * the hole's sheet, the box it ends with it (hole.partsEnd), and leaves its foot no emptier than LEAD_LEAVES.
 * The block opens the next sheet as it did, and what stood above it there ends the sheet before. The text is
 * marked as parted on purpose (MARKS.parted), for the diagnostics. With hole.back the text stood alone on the
 * hole's sheet: true when it then ends on a sheet before, and the block opens the sheet after that one. (The
 * sheet right before, as a rule. Text held to text held to the block stands on a sheet each, and let go, all
 * of it goes back to the sheet the first came from: two sheets back, the block one. Asked for the sheet right
 * before only, that was refused, and the sheets between stayed as good as empty.)
 */
function releaseLead(ctx, measureOnce, hole, changed, spent) {
	spent.tries += 1;
	const mark = ctx.ledger.mark();
	ctx.ledger.attr(hole.parts, MARKS.next, null);
	ctx.ledger.attr(hole.parts, MARKS.parted, '');
	// (the block then opens a sheet: a formula gets its room above it, see formulaAtTop)
	if (hole.opens) ctx.ledger.style(hole.opens, 'padding-top', `${FORMULA_ROOM}px`, 'important');
	let left = null;
	const m = measureOnce('fit', (api) => {
		// (the text, and the box it ends with its floor)
		const ends = hole.back ? api.lastSheetOf(hole.parts) : hole.sheet;
		if (hole.back && !(ends >= 1 && ends < hole.sheet)) return false;
		if (api.lastSheetOf(hole.parts) !== ends || api.lastSheetOf(hole.partsEnd || hole.parts) !== ends) return false;
		const top = ctx.doc.body.getBoundingClientRect().top;
		left = (api.H - inkFoot(ctx, api, hole.parts, ends - 1, top)) / api.H;
		// (a text that was cut by its hold is whole on its sheet: the foot under it can only be fuller than it was)
		if (hole.torn) return true;
		return hole.back ? api.sheetOf(hole.el) === ends + 1 : left <= LEAD_LEAVES;
	});
	const stays = Boolean(m && m.answer === true);
	if (spent.log) spent.log.push({ sheet: hole.sheet, how: hole.torn ? 'release-cut' : 'release-lead', stays, ...(hole.back ? { back: true } : {}), ...(left === null ? {} : { left: Math.round(left * 100) / 100 }) });
	if (stays) {
		changed.page = true;
		return true;
	}
	if (ctx.ledger.rollback(mark).failed.length > 0) changed.page = true;
	return false;
}

/**
 * Inside a layout: the picture on the sheet before the last that, drawn `need` px less tall, would make room
 * for what the last sheet holds: { pic, frame, width, height, least, scale }, or null. The tallest one that
 * may go that far (the gentlest scale), never below FIT_MIN or what its frame says, as for a hole: a sheet
 * saved is worth what a hole closed is. None that a hole's repair has drawn smaller already, none held by a
 * taller frame beside it. For measure/lastsheet.js, which draws it with drawSmaller() and measures. `end`
 * says whose it is: a picture the last sheet was saved by is not given its size again (growBack).
 */
export function tailPicture(ctx, api, need) {
	const { sel, text: root } = ctx;
	if (!root || !(need > 0) || api.sheets < 2) return null;
	const col = api.sheets - 2;
	let best = null;
	for (const pic of Array.from(root.querySelectorAll(`img, svg:not(${sel.katex.inline} svg)`))) {
		if (pic.tagName.toLowerCase() === 'svg' && (pic.parentElement.closest('svg') || !(pic.viewBox && pic.viewBox.baseVal && pic.viewBox.baseVal.width))) continue;
		if (pic.closest(CODES)) continue;
		const r = pic.getBoundingClientRect();
		if (r.height < PICTURE_LEAST || api.colOfX(r.left) !== col) continue;
		const frame = framed(ctx, pic, root);
		if (pic.hasAttribute(FITTED) || (frame && frame.el.hasAttribute(FITTED)) || heldBeside(api, pic)) continue;
		const least = frame ? frame.least : FIT_MIN;
		const scale = Math.floor(((r.height - need) / r.height) * 1000) / 1000;
		if (scale < least) continue;
		if (best && r.height <= best.height) continue;
		const own = frame ? null : ownSize(ctx, pic, r);
		best = { pic, frame: frame ? frame.el : null, ...(own ? { own } : {}), width: r.width, height: r.height, least, scale, end: true };
	}
	return best;
}

/**
 * The size a picture's own style gives it as `width` and `height`, px, where that is not its box as drawn (`r`):
 * inside a zoom (a box that scrolled sideways is drawn with one: data-pe-unscroll) or a transform the box holds
 * it already, and a width written from the box would be made smaller by it a second time; with
 * box-sizing: content-box the box holds a padding and a border the width does not. With it the names of the least
 * sizes its style holds it to, which give way with its size (with its least width kept, a picture drawn smaller
 * stood in the middle of a box as wide as before, 42px in). Null where the two are one and there are none.
 * Read in a measure, as every style is.
 */
function ownSize(ctx, pic, r) {
	if (typeof ctx.win.getComputedStyle !== 'function') return null;
	const cs = ctx.win.getComputedStyle(pic);
	const [width, height] = [Number.parseFloat(cs.width), Number.parseFloat(cs.height)];
	const floors = [['min-width', cs.minWidth], ['min-height', cs.minHeight]].filter(([, value]) => Number.parseFloat(value) > 0).map(([name]) => name);
	if (!(width > 0 && height > 0) || (!floors.length && Math.abs(width - r.width) < 1 && Math.abs(height - r.height) < 1)) return null;
	return { width, height, floors };
}

/**
 * Draws a picture at a scale of its size: through the ledger, so a rollback takes it back. `hole`: { pic,
 * frame, width, height, was } as they are now, and `el` (the block that comes back with it) and `end` (the
 * last sheet is saved by it) where there are any. What its style held before the first time is kept (OWN).
 */
export function drawSmaller(ctx, hole, scale) {
	const size = hole.own || hole;
	const floors = hole.own ? hole.own.floors : [];
	const { ledger } = ctx;
	const key = hole.frame || hole.pic;
	if (!key.hasAttribute(FITTED)) {
		const names = hole.frame ? [hole.frame.getAttribute(FRAME_MARK)] : ['width', 'height', 'max-width', 'max-height', ...floors];
		OWN.set(key, { pic: hole.pic, frame: hole.frame || null, block: hole.el || hole.pic, end: Boolean(hole.end), had: names.map((name) => [name, key.style.getPropertyValue(name), key.style.getPropertyPriority(name)]) });
	} else if (hole.end && OWN.has(key)) OWN.get(key).end = true;
	if (hole.frame) {
		// (the frame's property holds the picture's height: the picture, and what lies over it, follow)
		ledger.style(hole.frame, hole.frame.getAttribute(FRAME_MARK), `${Math.floor(hole.height * scale)}px`);
		ledger.attr(hole.frame, FITTED, String(Math.round(scale * (hole.was || 1) * 100)));
		return;
	}
	ledger.style(hole.pic, 'width', `${Math.floor(size.width * scale)}px`, 'important');
	ledger.style(hole.pic, 'height', `${Math.floor(size.height * scale)}px`, 'important');
	ledger.style(hole.pic, 'max-width', 'none', 'important');
	ledger.style(hole.pic, 'max-height', 'none', 'important');
	for (const name of floors) ledger.style(hole.pic, name, '0', 'important');
	ledger.attr(hole.pic, FITTED, String(Math.round(scale * (hole.was || 1) * 100)));
}

/** Gives a picture drawn smaller its own size again: what its style held before (OWN), and no mark. Through the ledger. */
function drawOwn(ctx, grow) {
	const { ledger } = ctx;
	for (const [name, value, priority] of OWN.get(grow.key).had) ledger.style(grow.key, name, value === '' ? null : value, priority);
	ledger.attr(grow.key, FITTED, null);
}

/**
 * True where a look shows the page worse than the look before it did: a sheet more, a hole or a short foot
 * that was not there, or one emptier than it was. (A hole is the same one by its block; one that no single
 * block left, by its sheet.)
 */
function worseThan(before, after) {
	if (after.sheets > before.sheets) return true;
	return after.holes.some((hole) => {
		const old = before.holes.find((one) => sameHole(one, hole));
		return !old || hole.empty > old.empty + 0.01;
	});
}

/** True for the same hole in two looks: the same block, or with no block the same sheet. */
function sameHole(one, other) {
	return other.el ? one.el === other.el : !one.el && one.sheet === other.sheet;
}

/**
 * What makes a look worse than the look before: a hole more (no short foot: { sheet }, the first that was none
 * before, or the last where each was one), or with as many holes a sheet more ({ sheets }); null where it has
 * neither. The holes are counted, not known again one by one: what closes a foot moves every hole behind it to
 * another block or another sheet, and a hole that only moved is none that was opened. (Known again by its
 * block, four in ten of the feet closed on five sites were taken back for holes that had only moved: 22 more
 * sheets on 616 prints.) The holes weigh more than the sheets: a sheet saved is not worth a hole (as
 * lastsheet.js has it), and a hole less is worth a sheet.
 */
function opensHole(before, after) {
	const holes = (look) => look.holes.filter((hole) => !hole.near);
	const [were, are] = [holes(before), holes(after)];
	if (are.length > were.length) {
		const fresh = are.find((hole) => !were.some((old) => sameHole(old, hole)));
		return { sheet: (fresh || are[are.length - 1]).sheet };
	}
	return are.length === were.length && after.sheets > before.sheets ? { sheets: after.sheets } : null;
}

/**
 * THE SIZE A PICTURE HAS AGAIN (the top of the file): the pictures `look` names (lookAt's `grow`), each tried
 * once in the page's order at the share reckoned for it, the next reckoned on the page as the one before left
 * it. A try is one layout: the block must stand on its sheet with what hangs under it, and the look made in
 * that layout must be no worse than the one before (worseThan); otherwise the page is as it was. Returns
 * { look, grown }: the look that describes the page now, and what was given back ([{ sheet, el, from, to }]).
 * Counted with the settle's tries (`spent`), and none is made where none is left.
 */
function growBack(ctx, measureOnce, found, spent, see) {
	const grown = [];
	const tried = new Set();
	let look = found;
	while (look && spent.tries < spent.most) {
		const grow = look.grow.find((one) => !tried.has(one.key));
		if (!grow) break;
		tried.add(grow.key);
		spent.tries += 1;
		const mark = ctx.ledger.mark();
		if (grow.share >= 1) drawOwn(ctx, grow);
		else drawSmaller(ctx, grow, grow.share / grow.was);
		let next = null;
		const before = look;
		const m = measureOnce('grow', (api) => {
			const sheet = api.sheetOf(grow.el);
			if (sheet !== grow.sheet || !grow.under.every((box) => api.lastSheetOf(box) === sheet)) return false;
			next = lookAt(ctx, api);
			return !worseThan(before, next);
		});
		const stays = Boolean(m && m.answer === true && next);
		if (spent.log) spent.log.push({ sheet: grow.sheet, how: 'grow', from: grow.was, share: grow.share, stays });
		if (stays) {
			grown.push({ sheet: grow.sheet, el: ctx.log.el(grow.el), from: grow.was, to: grow.share });
			see(next, 'grown');
			look = next;
			continue;
		}
		// (the page is as it was, and the look stands: but for a change that could not be taken back)
		if (ctx.ledger.rollback(mark).failed.length > 0) {
			look = findHoles(ctx, measureOnce);
			if (look) see(look, 'again');
		}
	}
	return { look, grown };
}

/**
 * Draws a hole's picture as large as it stays on the hole's sheet and returns that scale, or null with the page
 * as it was when it stays at none. `changed.page` is set when the page is left other than it was found (a picture
 * drawn smaller, or a try that could not be taken back).
 *
 * The order of the tries: the largest scale first, where most pictures stay. Then the smallest: a picture that
 * does not stay even there is given up (a smaller picture never needs more room, so it stays at none between).
 * One that does is tried at the scales between, largest first, and is left at the smallest when none of them
 * holds it.
 */
function fitPicture(ctx, measureOnce, hole, changed, spent) {
	const tryAt = (scale) => {
		// (A short foot's tries are counted like a squeeze's: a hole's are not, as they never were.)
		if (hole.near) spent.tries += 1;
		const mark = ctx.ledger.mark();
		drawSmaller(ctx, hole, scale);
		const m = measureOnce('fit', (api) => staysWith(api, hole));
		if (m && m.answer === true) return true;
		if (ctx.ledger.rollback(mark).failed.length > 0) changed.page = true;
		return false;
	};
	// (a picture that keeps FOOT_ROOM only under its smallest share has that one share to try: see FOOT_LEAST)
	const smallest = leastOf(hole);
	const scales = scalesFor(Math.max(hole.need, smallest), smallest);
	const least = scales[scales.length - 1];
	if (tryAt(scales[0])) {
		changed.page = true;
		return scales[0];
	}
	const may = () => !hole.near || spent.tries < spent.most;
	if (scales.length < 2 || !may()) return null;
	const mark = ctx.ledger.mark();
	if (!tryAt(least)) return null;
	// (It stays at the smallest: from here it ends drawn smaller, at the largest scale between that holds it.)
	changed.page = true;
	ctx.ledger.rollback(mark);
	for (const scale of scales.slice(1, -1)) if (may() && tryAt(scale)) return scale;
	drawSmaller(ctx, hole, least);
	return least;
}

/**
 * What the spaces of a hole's sheet give its picture when they are drawn at SQUEEZE_MOST, px: room the picture
 * need not give. 0 where there are none, or where the picture would still be under its smallest share with
 * them: nothing is tried then (fitWithSqueeze).
 */
function givenBySpaces(hole) {
	if (!hole.spaces || !(hole.height > 0)) return 0;
	const given = hole.spaces.total * (1 - SQUEEZE_MOST) - SQUEEZE_SLACK;
	return given > 0 && hole.tight + given / hole.height >= leastOf(hole) ? given : 0;
}

/**
 * A picture that would need less than its smallest share, tried once with the sheet's spaces at SQUEEZE_MOST
 * too: what the spaces give is room the picture need not give (a picture that needed 0.69 of its size stays
 * at 0.72 with 10 px from the spaces above it). Returns { scale, squeeze } with the page changed, or null
 * with the page as it was. One counted try, a second at the smallest share where the first was above it.
 */
function fitWithSqueeze(ctx, measureOnce, hole, changed, spent) {
	const { ledger } = ctx;
	const given = givenBySpaces(hole);
	const least = leastOf(hole);
	if (!(given > 0)) return null;
	// (with what the spaces give: `need` keeps FOOT_ROOM under the picture, `tight` what it may be held against)
	const need = hole.need + given / hole.height;
	const tryAt = (scale) => {
		spent.tries += 1;
		const mark = ledger.mark();
		drawSpaces(ctx, hole, hole.spaces.spaces, SQUEEZE_MOST);
		drawSmaller(ctx, hole, scale);
		const m = measureOnce('fit', (api) => staysWith(api, hole));
		const stays = Boolean(m && m.answer === true);
		if (spent.log) spent.log.push({ sheet: hole.sheet, how: 'squeeze and fit', share: SQUEEZE_MOST, scale, of: hole.spaces.total, stays });
		if (stays) {
			changed.page = true;
			return true;
		}
		if (ledger.rollback(mark).failed.length > 0) changed.page = true;
		return false;
	};
	// (the reckoning of the spaces is an estimate: the first share stands a margin under it)
	const first = Math.max(least, Math.min(FIT_FIRST, Math.floor((need - SQUEEZE_MARGIN) * 100) / 100));
	if (tryAt(first)) return { scale: Math.round(first * 100) / 100, squeeze: SQUEEZE_MOST };
	if (first - least > 0.002 && spent.tries < spent.most && tryAt(least)) return { scale: Math.round(least * 100) / 100, squeeze: SQUEEZE_MOST };
	return null;
}

/** Closes what holes it can (see the contract). */
export function closeHoles(ctx, measureOnce, gaveUp = new Map(), spent = { tries: 0 }) {
	const started = ctx.win.performance.now();
	spent.log = []; // each squeeze and release this call tried, for the step's log
	const report = { before: 0, closed: [], left: [] };
	// (Each block tried in this call: what its hole read like then, how often, and whether it was closed. A
	// block is tried once, and one that was refused a second time where a later repair has changed its hole: a
	// tall picture refused at 0.67 of its size needed 0.94 once the short foot above it was closed, and was
	// left alone on a sheet with one line, its reason no longer true. A block whose hole was closed is not
	// asked again for the short foot its own repair left: nothing that was tried there helps the second time.)
	const tried = new Map();
	// (Every look this call takes, and what each was taken after: 'first'; 'closed', a repair that stands (a
	// short foot's for the time being: settleTrial, which takes no look to take it back); 'again', nothing new
	// on the page, but a foot's spaces to read; 'grown', a picture given back its size; 'changed', a try that
	// could not be taken back.)
	const looks = [];
	const after = [];
	const see = (look, why) => {
		looks.push(look.holes.map((h) => plain(ctx, h)));
		after.push(why);
	};
	const whys = new Map();
	// (A turn that asks for no layout takes none of the rounds: a hole that is only looked at, its block one
	// that nothing can be done about, costs nothing, and forty of them used up every round of both askings
	// before a picture behind them that needed 92% of its size. Such a turn ends the block's part in this
	// look, so the holes still open get fewer with each: the loop ends by itself.)
	let asked = 0;
	const tryOnce = (why, read) => {
		asked += 1;
		return measureOnce(why, read);
	};
	let rounds = 0;
	let first = true;
	// (Tries left for a hole, and for a short foot: the page's weight is known with its first look, and until
	// then nothing has been spent.)
	const left = () => !(spent.most >= 0) || spent.tries < spent.most;
	const feetLeft = () => !(spent.most >= 0) || spent.tries < (spent.feet >= 0 ? spent.feet : spent.most);
	/** True for a hole or short foot of a look that may still be tried. */
	const isOpen = (x) => {
		if (!x.key) return false;
		const was = tried.get(x.key);
		if (!was) return true;
		if (was.times >= 2 || was.like === readsLike(x)) return false;
		// (The short foot a block's own repair left is not its turn again. Another hole it is now the reason
		// for is: a label stood alone on a sheet, its picture on the next; drawn at 98% the picture stood
		// under the label, and the sheet before them, 73% empty, was told as 'not-tried' with two rounds
		// used, though at 69% all three stand on it.)
		return !was.closed || !x.near;
	};
	// (what a look need not read, and the lists it asks the page for once in this call: lookAt)
	const wants = {
		turn: (x) => isOpen(x) && gaveUp.get(x.key) !== readsLike(x) && (x.near || hasTurn(ctx, x, left())),
		tries: feetLeft,
		kept: { pictures: null, whole: null, elements: spent.elements || 0 },
	};
	// (A look stands until the page is changed: a hole nothing can be done about changes nothing, so the
	// next round reads the same look. Looked at again each round, every such hole cost a measure of the
	// whole text: two of them were an eighth of a count on a page of 43 sheets.)
	let found = null;
	let again = false;
	let next = 'first';
	// (A short foot whose repair stands on trial: the look after it showed the page worse (opensHole). What it
	// opened has its turns first, as every hole has; `settleTrial` says then whether the foot stays closed.)
	let trial = null;
	/**
	 * Ends the trial of a short foot's repair on the page as `found` describes it: where the page is still worse
	 * than the foot found it, the page, the report and what this call remembers are as they were before the
	 * foot's turn, and the foot is given up. True where the repair was taken back.
	 */
	const settleTrial = () => {
		const { foot, turn, mark, look, closed, memory } = trial;
		trial = null;
		const worse = found ? opensHole(look, found) : null;
		if (!worse) return false;
		if (spent.log) spent.log.push({ sheet: foot.sheet, how: 'undone', ...(worse.sheet ? { for: worse.sheet } : { sheets: worse.sheets }) });
		report.closed.length = closed;
		for (const [map, was] of [[tried, memory.tried], [gaveUp, memory.gaveUp], [whys, memory.whys]]) {
			map.clear();
			for (const [key, value] of was) map.set(key, value);
		}
		if (memory.starved) spent.starved = memory.starved;
		else delete spent.starved;
		turn.closed = false;
		gaveUp.set(foot.key, readsLike(foot));
		whys.set(foot.key, 'opens-a-hole');
		// (the page is as the foot found it, and that look stands: but for a change that could not be taken back)
		if (ctx.ledger.rollback(mark).failed.length > 0) {
			found = null;
			next = 'changed';
		} else found = look;
		again = false;
		return true;
	};
	while (rounds < HOLE_ROUNDS) {
		if (!found) {
			found = findHoles(ctx, measureOnce, wants);
			if (found) see(found, next);
		}
		if (!found) break;
		if (!(spent.most >= 0)) {
			spent.elements = ctx.text.querySelectorAll('*').length;
			spent.most = triesFor(spent.elements, found.sheets);
			spent.feet = feetFor(spent.elements, found.sheets);
		}
		wants.kept.elements = spent.elements || 0;
		if (first) report.before = found.holes.filter((x) => !x.near).length;
		first = false;
		// The holes first, in the page's order (what closes one moves all that follows), then the short feet,
		// as long as the feet have tries left (feetFor): a short foot is tried with counted tries only.
		const open = found.holes.filter(isOpen);
		// (the holes a foot's repair opened have had their turns: the foot stays closed or the page is as it found it)
		if (trial && !open.some((x) => !x.near) && settleTrial()) continue;
		const hole = open.filter((x) => !x.near)[0] || (feetLeft() ? open.filter((x) => x.near)[0] : null);
		if (!hole) break;
		// (Given up earlier in this settle and found again as it was: not tried again.)
		const before = gaveUp.get(hole.key) === readsLike(hole);
		// (A short foot whose spaces its look did not read: a hole had its turn to come then, and what was
		// tried for it has not changed the page. Looked at once more, now that none has; a foot that is
		// unread even then has no spaces to give.)
		if (hole.near && hole.spaces === undefined && !before) {
			if (!again) {
				again = true;
				found = null;
				next = 'again';
				continue;
			}
			hole.spaces = null;
			hole.squeeze = null;
		}
		again = false;
		const turn = { like: readsLike(hole), times: (tried.get(hole.key) || { times: 0 }).times + 1, closed: false };
		tried.set(hole.key, turn);
		const askedBefore = asked;
		// Why the picture cannot help, if it cannot: the hole's `why` when nothing else helps either.
		let why = null;
		if (!hole.pic) why = 'cannot-shrink';
		else if (hole.tight < leastOf(hole)) why = 'too-small';
		else if (hole.beside) why = 'beside';
		if (before) why = why || 'did-not-stay';
		const changed = { page: false };
		let closed = null;
		const start = ctx.ledger.mark();
		// (text alone on the hole's sheet, held to a block that cannot stand under it: back to the sheet before,
		// first of all: nothing is drawn smaller for it, and the page has a sheet less. Not first where it
		// would end that sheet as a heading with fewer than HEAD_LINES lines under it (hole.thin): the foot the
		// top of the file calls worse than the hole. There the block is tried as for any hole, a picture drawn
		// 2% smaller stands under both, and the text goes back only where nothing else closed the hole: a
		// heading and a line alone on a sheet are worse still.)
		if (!before && hole.back && !hole.thin && spent.tries < spent.most && releaseLead(ctx, tryOnce, hole, changed, spent)) closed = { parted: true };
		if (!closed && !why) {
			const scale = fitPicture(ctx, tryOnce, hole, changed, spent);
			if (scale === null) why = 'did-not-stay';
			else closed = { scale: Math.round(scale * (hole.was || 1) * 100) / 100 };
		}
		if (!closed && !before && hole.squeeze && spent.tries < spent.most) {
			const share = squeezeSheet(ctx, tryOnce, hole, changed, spent);
			if (share !== null) closed = { squeeze: share };
		}
		// (a picture too large by little: with the sheet's spaces drawn smaller it may stay at a share it may have)
		if (!closed && !before && why === 'too-small' && !hole.near && !hole.beside && hole.spaces && spent.tries < spent.most) {
			closed = fitWithSqueeze(ctx, tryOnce, hole, changed, spent);
		}
		// (A run of tied blocks is the cause and the sheet's spaces may bring it back: asked before a picture above
		// gives, which is asked for what the whole block further down misses by. Spaces go before pictures.)
		let runAsked = false;
		if (!closed && !before && !hole.near && hole.giver && spent.givers !== false && hole.run && hole.run.squeeze && spent.tries < spent.most) {
			runAsked = true;
			const share = squeezeSheet(ctx, tryOnce, runHole(hole), changed, spent);
			if (share !== null) closed = { squeeze: share, run: true };
		}
		// (the block cannot give, or not enough: a picture that stands above it on the hole's sheet may, before anything is let break)
		if (!closed && !before && !hole.near && hole.giver && spent.givers !== false && spent.tries < spent.most) {
			const gave = giveRoom(ctx, tryOnce, hole, changed, spent);
			if (gave !== null) closed = { gave: Math.round(gave * 100) / 100, by: ctx.log.el(hole.giver.pic) };
		}
		if (!closed && !before && spent.tries < spent.most && releasable(ctx, hole) && releaseListing(ctx, tryOnce, hole, changed, spent)) closed = { released: true };
		if (!closed && !before && spent.tries < spent.most && releasableBox(ctx, hole) && releaseBox(ctx, tryOnce, hole, changed, spent)) closed = { released: true };
		// (a box held whole that is held to the block breaks before any text lets go: its end goes over with the block)
		if (!closed && !before && spent.tries < spent.most && releasableHeld(hole) && releaseHeld(ctx, tryOnce, hole, changed, spent)) closed = { released: true, held: true };
		// (nothing brings the block back: the text before it may still end the hole's sheet, or go back after all)
		if (!closed && !before && hole.parts && (!hole.back || hole.thin) && spent.tries < spent.most && releaseLead(ctx, tryOnce, hole, changed, spent)) closed = { parted: true, ...(hole.torn ? { torn: true } : {}) };
		// (No whole block is the cause, a run of tied blocks is: the sheet's spaces and its own, drawn smaller;
		// then the hold between two items of a list, let go.)
		if (!closed && !before && !runAsked && hole.run && hole.run.squeeze && spent.tries < spent.most) {
			const share = squeezeSheet(ctx, tryOnce, runHole(hole), changed, spent);
			if (share !== null) closed = { squeeze: share, run: true };
		}
		if (!closed && !before && hole.run && hole.run.tie && spent.tries < spent.most && releaseItem(ctx, tryOnce, hole, changed, spent)) closed = { freed: true };
		// (A short foot stays closed only where the page is no worse for it in the end. What comes back for it
		// moves all that follows, and a block further down that fitted its sheet may miss it then. Seen on a page
		// of the mathematics site: the last try the page had closed a foot 14% empty, six sheets on a quotation
		// missed its sheet by 4 px, and 37% of that sheet stayed empty with no try left for it. The look that
		// tells is the one the next round would take. Where it shows a hole more, the repair stands on trial:
		// the hole has its turns, and the foot is judged by the page they leave (settleTrial). Taken back at
		// once, as it first was, the feet of a page of 71 sheets were left open for holes that a picture drawn
		// a little smaller closed: 73 sheets, two of them holes, where the page had none.)
		let seen = false;
		if (closed && hole.near && changed.page && !trial) {
			const now = findHoles(ctx, measureOnce, wants);
			if (now) {
				see(now, 'closed');
				if (opensHole(found, now)) {
					trial = { foot: hole, turn, mark: start, look: found, closed: report.closed.length, memory: { tried: new Map(tried), gaveUp: new Map(gaveUp), whys: new Map(whys), starved: spent.starved ? new Set(spent.starved) : null } };
				}
				found = now;
				seen = true;
			}
		}
		// (A page left as it was found is the page the look describes: only a changed one is looked at afresh.)
		if (changed.page && !seen) {
			found = null;
			next = closed ? 'closed' : 'changed';
		}
		if (asked > askedBefore || changed.page) rounds += 1;
		if (closed) {
			// (A block whose text went back was not tried itself: it opens another sheet now, and the hole that
			// stands before it there is a new one, for which it has its turn. Left out, that hole was told as
			// 'not-tried', which says that the rounds ended.)
			turn.closed = !(closed.parted && hole.back);
			report.closed.push(plain(ctx, hole, closed));
		} else {
			gaveUp.set(hole.key, readsLike(hole));
			// (No try was left for it: told so at every asking of the settle, not as a block nothing helps the
			// second time it is found.)
			const starved = why === 'cannot-shrink' && !(spent.tries < spent.most) && (!before || Boolean(spent.starved && spent.starved.has(hole.key)));
			if (starved) (spent.starved = spent.starved || new Set()).add(hole.key);
			whys.set(hole.key, starved ? 'no-tries' : why);
		}
	}
	if (!found && (rounds >= HOLE_ROUNDS || trial)) {
		found = findHoles(ctx, measureOnce, wants);
		if (found) see(found, next);
	}
	// (the rounds ended, or a look failed, with a foot's repair on trial: judged by the page as it stands)
	if (trial && settleTrial() && !found) {
		found = findHoles(ctx, measureOnce, wants);
		if (found) see(found, next);
	}
	// (the holes are done: a picture one of them made smaller has its size again where the others left it room)
	const back = found && found.grow.length > 0 ? growBack(ctx, measureOnce, found, spent, see) : null;
	if (back) found = back.look;
	if (back && back.grown.length > 0) report.grown = back.grown;
	// (a hole whose block had its turns at other holes of this call and none here: not one whose turn never came)
	for (const x of found ? found.holes : []) if (!x.near) report.left.push(plain(ctx, x, { why: x.el ? whys.get(x.el) || (tried.has(x.el) ? 'turns-spent' : 'not-tried') : 'no-block', ...measuresOf(x) }));
	ctx.log.step('holes', ctx.win.performance.now() - started, { looks, after, closed: report.closed, left: report.left, ...(report.grown ? { grown: report.grown } : {}), tried: spent.log, tries: spent.tries, of: spent.most, ...(spent.feet >= 0 ? { feet: spent.feet } : {}) });
	delete spent.log;
	return report;
}
