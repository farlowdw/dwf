/**
 * measure/settle.js: the settle: measure, close holes, mark breaks, write the sheet numbers into
 * the contents, and measure again until a round changes nothing. Everything here refines an
 * edition that is already complete: whatever goes wrong in it never stands between the reader and
 * the print dialog. __tests__/settle.test.mjs drives it with a made-up measure.
 *
 * THE CONTRACT
 *   settle(ctx) returns the measure of the page as the settle leaves it (paginate.js), plus
 *     rounds       how many rounds of numbering were run
 *     converged    true when a round changed nothing before the fixed limit; false is logged as
 *                  the issue `settle-not-converged`, never thrown
 *     holes        { before, closed: [...], left: [...] } (holes.js)
 *     measures, layouts, turned, tightened, numbered, tops, kept, alone, heads, ms    what the settle did,
 *                  for the report (layouts: how many layouts the measures were read from; turned:
 *                  landscape.js's pieces on landscape sheets; heads: how many times the head of a table
 *                  drawn in a listing is said again, measure/heads.js)
 *   It is synchronous (it runs inside the browser's beforeprint) and never throws. A measure that
 *   fails ends the measuring: the issue `failed:measure` is logged and the count is the estimate,
 *   with `exact: false`. Anything else that throws is logged as `failed:settle`, the page goes back
 *   to where the settle started, and the count is the estimate.
 *   Settling twice gives what settling once gave: the first settle of an enter takes a ledger mark,
 *   and every later one rolls the page back to it before it starts (unless something else changed
 *   the page since, which is noted and settled on top of).
 *   Each measure is logged as the step 'measure#n', each round as 'round#n' with every mark it set
 *   and why; holes.js logs what it found.
 *   WHAT IT TOLD IS TRUE OF THE PAGE AS IT STANDS. Where a layout stayed up through changes, the layout the
 *   settle ends on is made afresh, and what the numbering wrote is held against it before it is described
 *   (toldTrue): the pictures of cut rules, frames and boxes are those of that layout, and a mark that moves
 *   the page or a sheet number that would be another has the page settled once more, nothing staying up
 *   (the issue `told-not-true`; beside `stood-not-fresh`, `walk-not-whole` and `not-firm-stood`, each logged
 *   once). The same where the numbering's last round read a layout that had stayed up and a later step made
 *   the columns afresh. WHAT IS HELD SO IS THE NUMBERING: the contents' numbers and the marks of breaks.js.
 *   What the look for holes and the tries of smaller spaces decided on a layout that stayed up is held only
 *   by the page as it stood being the page made afresh (`stood-not-fresh`): that sees a page that stands
 *   otherwise, not a decision a layout from nothing would have made otherwise.
 *   SETTLED AGAIN. A page that was settled before, and is as it was then (the same options, the same
 *   pieces turned by the reader, whether the options name them or the session remembers them, the same
 *   changes made by enter, as many elements, the same pictures loaded, each of its own size), is not found
 *   out a second time: the changes the first settle wrote are made again from the ledger's logbook
 *   (ledger.js), and one layout checks them: the sheets are as many, a round of the numbering changes
 *   nothing, every block of the text stands where it stood and is as tall, and the boxes end on every
 *   sheet where they ended. Then the result is the first settle's, with `again: true` and the measure of
 *   the page as it now stands, and what the first settle told the preview and the options step of wide
 *   pieces is told again (landscape.js > turnedAgain). What it told the log of the last sheet and of the
 *   spaces (the steps `last-sheet` and `spaces`, lastsheet.js) is kept with the notes, since nothing is
 *   tried this time and it says why the page stands as it does: toldBefore(ctx) gives it to whoever logs
 *   the count (lifecycle.js count(), which tells it again). Anything else, and the page goes back to where the
 *   settle started and is settled afresh. (A count of 74 sheets with 15 holes closed took 39 measures; the
 *   same count asked again, when the options step is opened a second time or a choice is taken back,
 *   takes two, of one layout.) `deps.again: false` settles afresh whatever is kept.
 *   What the check cannot see: a line more or fewer inside a block of several sheets, where the lines that
 *   must stay together at a sheet's edge take the difference up and the block ends where it ended.
 *   settle(ctx, { show: true }) leaves its last layout in place for the preview, as paginate.js's
 *   measure does with `show`: the result then holds `shown`, what `show` adds (the api's W, H, pitch,
 *   originX, its four functions, repeats), and the caller shows the sheets from it or takes it away
 *   (lifecycle.js count(), which asks the preview first). Without it, and whenever the last layout
 *   cannot be kept, the page is put back as always and the result holds no `shown`.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:1455-1487   settleSheets
 *   print-poc.js:1202-1320   numberSheets, the loop, with its writes into the contents' slots
 *   print-poc.js:1800-1853   estimate: the walk that guesses the count where it cannot be measured,
 *                            now for the paper and margins in force (it knew Letter only)
 *   countSoon and countNow (print-poc.js:1509-1523) are the options step's (when to count) and
 *   lifecycle.js's count() (count now).
 *
 * HOW TO CHANGE IT
 *   The limit of rounds: SETTLE_PASSES. The order of the steps is settle()'s, and it matters: the
 *   holes first (they move what follows), then the numbers, then the holes and the last sheet once
 *   more, so one settle ends where two would; and the holes are looked for again as long as a look
 *   closes one, HOLE_LOOKS times at most. Holes: holes.js; marks: breaks.js.
 */

import { facesLoading } from '../faces.js';
import { messageOf } from '../log.js';
import { optionOf } from '../options.js';
import { isOurs } from '../page.js';
import { HOOKS, SELECTORS } from '../selectors.js';
import { breakCounts, isTight, laterPaint, onlyBoxColours, onlyColours, paintedBoxes, planBreaks, readBreaks, repaintCuts, resumePlan, tightenEnd, writeBreaks } from './breaks.js';
import { readMargins, textArea } from './constants.js';
import { headCount } from './heads.js';
import { closeHoles } from './holes.js';
import { releaseTails } from './tails.js';
import { askedOf, piecesStand, turnedAgain, turnedBack, turnedOf, turnWide } from './landscape.js';
import { fewerHoles, lastSheet, listBack } from './lastsheet.js';
import { measure, standing, unshow } from './paginate.js';
// (unshow: also what takes a layout kept by `show` away when the settle fails after keeping it.)

/** Rounds of measuring the sheets in one numbering; the last STILL_PASSES change nothing but the numbers. */
export const SETTLE_PASSES = 10;
const STILL_PASSES = 2;

/**
 * Looks for holes in one asking after a numbering, at most: one that closes a hole is followed by a numbering,
 * and that by the next look (settleSteps > lookAgain). A settle asks so after its first numbering, and once
 * more where the closing lines were then set close and a hole had been left: twice this many looks at most.
 */
const HOLE_LOOKS = 4;

/** Two descriptions of one page say the same where nothing in them is this far apart, in px (sameLayout). */
const SAME_PX = 0.5;

/**
 * True: a layout stays up through a change it can take as it stands (measurer > STAYING UP). False makes
 * every change rest the layout, as it was before; the counts are the same either way, only slower.
 */
const STAND = true;

/** The contents list's slots for sheet numbers, and the mark on an entry whose number is written (furniture/contents.js). */
const SLOTS = '.pe-toc [data-pe-page]';
const SLOT_TARGET = 'data-pe-page';
const PAGED = 'data-pe-paged';

/** Where the settle keeps, by enter (its ledger: a WeakMap, so an old enter's is let go), the mark it rolls back to. */
const SETTLED = 'measure:settled';

/** Where the settle keeps, by page view, the notes of what it wrote for a page as it then was (settleAgain). */
const AGAIN = 'measure:again';

/** How many of them: the newest, one for each state of the page the reader went through. */
const AGAIN_KEPT = 6;

/**
 * The steps of a settle that say why the page stands as it does, not what was done to find it out: its last sheet
 * and its spaces (lastsheet.js). They are kept with its notes (toldBefore).
 */
const TELLING = Object.freeze(['last-sheet', 'spaces']);

/** No holes looked at: what a settle that does not close holes reports. */
const NO_HOLES = Object.freeze({ before: 0, closed: [], left: [] });

/** The point the page is settled from: the page as enter left it, rolled back to when it was settled before. */
function startFresh(ctx) {
	const held = settledMarks(ctx).get(ctx.ledger);
	if (held) {
		if (ctx.ledger.size === held.end) {
			ctx.ledger.rollback(held.mark);
			return held.mark;
		}
		ctx.log.note('settle', 'settled on top: the page changed since the last count');
		// (a step as well: the diagnostic report tells steps, not notes, and whoever reads it has to see why this
		// count did not start from the page as enter left it)
		ctx.log.step('on-top', 0, { why: 'the page changed since the last count' });
	}
	return ctx.ledger.mark();
}

/** The marks of this page view's settles, by ledger. */
function settledMarks(ctx) {
	if (!ctx.cache.has(SETTLED)) ctx.cache.set(SETTLED, new WeakMap());
	return ctx.cache.get(SETTLED);
}

/** Notes where this settle ended, for the next one to roll back from. */
function noteSettled(ctx, mark) {
	settledMarks(ctx).set(ctx.ledger, { mark, end: ctx.ledger.size });
}

/** Sets an element's text through the ledger: one text node, or none for ''. */
function setText(ctx, el, text) {
	const only = el.childNodes.length === 1 && el.childNodes[0].nodeType === 3 ? el.childNodes[0] : null;
	if (only && text) {
		ctx.ledger.text(only, text);
		return;
	}
	for (const child of Array.from(el.childNodes)) ctx.ledger.remove(child);
	if (text) ctx.ledger.insert(ctx.doc.createTextNode(text), el);
}

/** Writes each slot's sheet number (or none) and marks its entry: how many numbers changed. */
function writeNumbers(ctx, slots, pages) {
	let changed = 0;
	for (const slot of slots) {
		const n = pages[slot.getAttribute(SLOT_TARGET)];
		const text = n ? String(n) : '';
		if (slot.textContent !== text) {
			setText(ctx, slot, text);
			changed += 1;
		}
		const entry = slot.closest('a');
		if (entry) ctx.ledger.attr(entry, PAGED, n ? '' : null);
	}
	return changed;
}

/** The contents list's slots that take a sheet number, where the count is exact and the numbers are asked for. */
function slotsOf(ctx) {
	// (The slots are looked for in the whole page: in a blog post the contents list stands in the post's
	// header, outside the text root.)
	return ctx.caps.exactCount && ctx.options.toc === 'on' && ctx.options.pagenums === 'on' ? Array.from(ctx.doc.querySelectorAll(SLOTS)) : [];
}

/** Inside a layout: the sheet each slot's heading stands on, into `pages` by the heading's id. */
function readPages(ctx, slots, api, pages) {
	for (const slot of slots) {
		const heading = ctx.doc.getElementById(slot.getAttribute(SLOT_TARGET));
		if (heading && heading.getClientRects().length) pages[heading.id] = api.textSheetOf(heading);
	}
}

/**
 * Sheet numbers into the contents list and the marks of breaks.js: measured, written, and measured
 * again until a round changes nothing (the numbers' own width can move a line). The last rounds
 * move nothing: the numbers are written from a layout that then stands. Returns { firm, rounds,
 * slots, plan, pages, stood } (pages: the numbers as they were read last, as text; stood: the round that
 * read last read a layout that had stayed up through a change: toldTrue), or null when a measure
 * failed. A round count that ran out before nothing moved is
 * not firm: the count is then one way the page can fall (measured on a page of 523 headings, 166
 * sheets one time and 165 another).
 */
function numberSheets(ctx, measureOnce, counter, repaint) {
	const slots = slotsOf(ctx);
	const plan = planBreaks(ctx);
	let settled = false;
	let firm = false;
	let last = null;
	let rounds = 0;
	let stood = false;
	for (let pass = 0; pass < SETTLE_PASSES && !settled; pass += 1) {
		const still = pass >= SETTLE_PASSES - STILL_PASSES;
		const pages = {};
		let seen = null;
		const m = measureOnce('number', (api) => {
			seen = readBreaks(ctx, plan, api, still);
			readPages(ctx, slots, api, pages);
			stood = measureOnce.stood() > 0;
		});
		if (!m) return null;
		rounds += 1;
		counter.rounds += 1;
		const breaks = writeBreaks(ctx, plan, seen, still, repaint);
		let numbers = 0;
		const now = JSON.stringify(pages);
		if (now !== last) {
			last = now;
			numbers = writeNumbers(ctx, slots, pages);
		}
		settled = breaks.changed + numbers === 0;
		firm = settled && !still;
		ctx.log.step(`round#${counter.rounds}`, m.ms, { sheets: m.sheets, still, changed: breaks.changed, numbers, marks: breaks.marks });
	}
	return { firm, rounds, slots, plan, pages: last, stood };
}

/**
 * WHAT THE NUMBERING TOLD, HELD AGAINST THE PAGE AS IT STANDS. A round of the numbering reads the layout that
 * stands, and where the columns stayed up through a change that is a layout the browser made from the one
 * before (measurer > STAYING UP). The settle's end compares the page as it stood last with a layout made
 * afresh; a round in between may have read another. Seen: the mark that has a box laid out anew sent a
 * listing over whole for the length of one round (paginate.js > THE MARK), the page stood right again by the
 * end, and the rules of its sheets were painted for a page that no longer stood. So the layout made afresh
 * is read once more as a round of the numbering reads it, whole, before it is described:
 *   - the pictures of cut rules, frames and boxes and the marks of rules at a sheet's edge are left for later
 *     as in every round, so what is painted at the end is read from this layout: that costs the reading alone;
 *   - a mark that moves nothing and is not counted may be written (a rule newly cut, or cut no longer);
 *     columns that stayed up through that are made afresh once more, so the description rests on a layout
 *     made from nothing, as ever;
 *   - where the round would change the page as a round does (a heading alone at its sheet's foot wants room,
 *     a table's head is to be said again or no longer, a tab panel ends its sheet or no longer does, a
 *     heading opens a sheet), or a sheet number is another, the page that stands is not the one that was
 *     numbered: false, and settle() settles it once more with nothing staying up. What the round wrote goes
 *     with the page that settle starts from.
 * Asked where the numbering ended firm and either the layout that stands at the settle's end stayed up, or
 * the numbering's last round read one that had (`numbered.stood`): the last-sheet step and the tries of smaller
 * spaces make the columns afresh after that round, and the end then finds a layout made from nothing, with
 * nothing held against what was told. (Of 4,312 page states of the five sites 206 ended so. With a fault put
 * into the reading of a layout that stayed up, three page states of nine printed contents numbers that were
 * wrong, and no issue said so.) Without either, every round read a layout made afresh; without a
 * firm end there is no page the numbers are known to be true of (its last rounds are the ones that set no
 * room any more, so that they end). The step `told` says the time of the check itself, which is the reading:
 * where the layout made afresh falls into its measure, that layout's time is the measure's own step's, as it
 * would be the description's without the check. (It said the measure's time: up to 750 ms on a long page with
 * formulas, for a check that takes 75 at the most.)
 */
function toldTrue(ctx, measureOnce, numbered, repaint) {
	const pages = {};
	let seen = null;
	const m = measureOnce('told', (api) => {
		seen = readBreaks(ctx, numbered.plan, api, false);
		readPages(ctx, numbered.slots, api, pages);
	});
	// (a measure that failed has said so itself, and the settle ends as one whose measure failed)
	if (!m) return true;
	const breaks = writeBreaks(ctx, numbered.plan, seen, false, repaint);
	if (measureOnce.stood() > 0) measureOnce.afresh();
	const numbers = JSON.stringify(pages) === numbered.pages;
	const made = m.laid && !m.laid.stood ? (m.laid.probe || 0) + (m.laid.walk || 0) + (m.laid.columns || 0) : 0;
	ctx.log.step('told', Math.max(0, Math.round((m.ms - made) * 10) / 10), { sheets: m.sheets, changed: breaks.changed, numbers, marks: breaks.marks });
	return breaks.changed === 0 && numbers;
}

/**
 * One measure, counted and logged; null once a measure has failed (the failure is logged once).
 *
 * ONE LAYOUT FOR SEVERAL MEASURES. The settle often reads the page several times between two changes of it:
 * the last sheet, then the holes; a hole nothing can close, then the next hole; the numbers that stand, the
 * holes again, the last sheet again, the description. Each of those was a layout of its own (the page laid
 * out twice and put back, the table heads repeated row by row: 285 ms a time on a page of 76 sheets, by
 * test, seven to nine times a count). Now a layout stands (paginate.js > standing) until the page is about
 * to change: the ledger, through which every change goes, says so first (ledger.watch), and the layout's
 * columns are taken away before the change is made, so a change never meets the layout's own marks on a box.
 * A reader that follows with no change in between reads the layout that stands, which is the layout a
 * measure of its own would have made. `done()` ends the last layout and stops watching.
 *
 * RESTING, NOT ENDING. At the ledger's word the layout rests: its columns go, its frame (the print rules
 * in force) stays, and nothing is laid out; the next measure makes the columns again, afresh, for the page
 * as it then is (paginate.js > layUp says why that is the same reading, and what it saves). So between two
 * measures the page stands under its print rules, not laid out: the settle's steps change it there and read
 * it only through a measure. The changes a layout makes itself while it is made (bringin.js: what sticks
 * out) rest nothing. A stand-in without rest() is ended at the ledger's word, as every layout once was.
 *
 * STAYING UP. A layout that has stand(nodes) is asked first: where it answers true the columns stay, the
 * change is made under them, and the next measure reads what the browser made of it (paginate.js > THE
 * COLUMNS THAT STAY says when, and what such a layout cannot see). `state.stood` counts those changes.
 * So that no result rests on a layout the browser made from another, `stood()` says whether the layout that
 * stands has stayed up through a change, and `afresh()` rests it: settleWith() describes the page both ways
 * at its end and takes a difference for a reason to settle once more with `deps.stand: false`.
 *
 * `keep(boxes, write)` leaves the layout that stands to the preview instead of ending it: `write()` first
 * makes the change of `boxes`' own style that is still due (the pictures of cut rules), under the layout
 * (paginate.js > unclipWalk's amend). It returns what `show` adds to a measure, or null when nothing stands
 * or it cannot be kept: the caller then ends as always (done()) and writes for itself.
 * `deps.measure` (the tests' stand-in for a whole measure) is asked every time, as before; `deps.standing`
 * stands in for paginate.js's standing(). Exported for its tests (__tests__/settle.test.mjs).
 */
export function measurer(ctx, deps, state) {
	const lay = deps.standing || (deps.measure ? null : standing);
	let live = null;
	let reading = false;
	let laying = false;
	let resting = false;
	let changed = false;
	let scaling = false; // inside scaled(): what is written on the page's root is its spaces at a factor
	/** The layout away, whole: the page as it was before it. */
	const end = () => {
		if (!live) return;
		const layout = live;
		live = null;
		resting = false;
		try {
			layout.end();
		} catch (error) {
			// (A layout that could not be taken away whole: nothing measured after it can be trusted. The
			// ledger goes on with its change either way.)
			if (!state.failed) {
				state.failed = messageOf(error);
				ctx.log.issue('failed:measure', 'error', { why: 'end', message: state.failed });
			}
		}
	};
	/** The ledger's word: the page is about to change. */
	const change = (nodes) => {
		if (laying) return; // the layout's own changes while it is made
		// (which nodes change, for the layout's next walk of the boxes: paginate.js > unclipAgain; and whether the
		// root's change among them is its spaces at a factor: scaled() below)
		if (live && typeof live.touch === 'function') live.touch(nodes || null, scaling);
		if (reading) {
			changed = true; // a reader changed the page: its layout goes when it has read
			return;
		}
		if (!live || resting) return;
		if (typeof live.rest !== 'function') {
			end();
			return;
		}
		// (A layout that can take this change as it stands keeps its columns: see STAYING UP.)
		if (typeof live.stand === 'function') {
			let stays = false;
			try {
				stays = live.stand(nodes || null) === true;
			} catch {
				stays = false;
			}
			if (stays) {
				state.stood = (state.stood || 0) + 1;
				return;
			}
		}
		rest();
	};
	/** The columns of the layout that stands, away: the next measure makes them again. */
	const rest = () => {
		try {
			live.rest();
			resting = true;
		} catch (error) {
			// (Columns that could not be taken away whole: as a layout that could not be ended.)
			if (!state.failed) {
				state.failed = messageOf(error);
				ctx.log.issue('failed:measure', 'error', { why: 'rest', message: state.failed });
			}
			end();
		}
	};
	const unwatch = lay && typeof ctx.ledger.watch === 'function' ? ctx.ledger.watch(change) : null;
	/**
	 * The faces of the page that are on their way as a measure was read: it went by the widths of the families
	 * that stand in for them. Looked up here, right after the reading, while the layout stands, and nowhere
	 * later: the layout's end takes the print rules back, a browser makes every face of the document anew as it
	 * does, and until the next layout the document's list shows none on its way (faces.js > A FACE THAT HAS
	 * COME). The settle is told (`deps.faces.onWay`: it keeps no notes of such a settle), and so is the edition
	 * (ctx.onWay(faces): it hears when they come). Never throws.
	 */
	const facesLook = () => {
		let loading = null;
		try {
			loading = facesLoading(ctx.doc);
		} catch {
			loading = null; // a set of faces that cannot be read names none on its way
		}
		if (!loading || loading.length === 0) return;
		if (deps.faces) deps.faces.onWay = true;
		try {
			if (typeof ctx.onWay === 'function') ctx.onWay(loading);
		} catch {
			// the edition's own to hear of; the measure stands either way
		}
	};
	const once = (why, read) => {
		if (state.failed) return null;
		try {
			let m = null;
			if (!lay || !unwatch) m = (deps.measure || measure)(ctx, { read });
			else {
				if (!live || resting) {
					laying = true;
					try {
						if (!live) live = lay(ctx, { whole: deps.walk === 'whole', stand: STAND && deps.stand !== false });
						else live.up();
					} finally {
						laying = false;
					}
					resting = false;
					state.layouts += 1;
				}
				reading = true;
				changed = false;
				try {
					m = live.measure({ read });
				} finally {
					reading = false;
				}
				facesLook();
				if (changed) change();
				// (a layout that had stayed up and could not vouch for a change made its columns again while it was read)
				if (m.laid && m.laid.fell) state.layouts += 1;
			}
			state.measures += 1;
			ctx.log.step(`measure#${state.measures}`, m.ms, { why, sheets: m.sheets, shrink: m.shrink, ...(m.heads ? { heads: m.heads } : {}), ...(m.laid ? { laid: m.laid } : {}) });
			return m;
		} catch (error) {
			reading = false;
			laying = false;
			end();
			state.failed = messageOf(error);
			ctx.log.issue('failed:measure', 'error', { why, message: state.failed });
			return null;
		}
	};
	once.done = () => {
		end();
		if (unwatch) unwatch();
	};
	/**
	 * The margins the stylesheet gives, read once for the settle (paginate.js > layUp reads them once for all its
	 * layouts too: no step of a settle changes them). A step that asked them again after the page had changed, the
	 * first step of a settle from other spaces, had the browser lay the whole page out at the window's width for
	 * the answer: a layout that nothing read (paginate.js > THE ORDER, AND WHY).
	 */
	let margins = null;
	once.margins = () => {
		if (!margins) margins = readMargins(ctx.win, ctx.doc.documentElement);
		return margins;
	};
	/** How many changes the layout that stands has stayed up through; 0 where none stands or it was made afresh since. */
	once.stood = () => {
		if (!live || resting || state.failed || typeof live.stood !== 'function') return 0;
		try {
			return Number(live.stood()) || 0;
		} catch {
			return 0;
		}
	};
	/** The layout that stands rests, as at a change: the next measure lays the page out anew. */
	once.afresh = () => {
		if (!live || resting || state.failed || typeof live.rest !== 'function') return;
		rest();
	};
	/**
	 * `write()` runs, and what it writes on the page's root or takes back from it through the ledger is told to
	 * the layout as the root's spaces at a factor: the walk of the boxes that stands is kept through it, where a
	 * change of the root otherwise has the whole page walked (paginate.js > touch > A LOOK'S SPACES says why that
	 * holds, and what the caller vouches for). Everything else `write()` changes is told as ever. For the looks of
	 * the last-sheet step only (lastsheet.js > endAt). Answers what `write()` answers; the word ends with it,
	 * whether it returns or throws.
	 */
	once.scaled = (write) => {
		if (scaling) return write();
		scaling = true;
		try {
			return write();
		} finally {
			scaling = false;
		}
	};
	/** True when the layout that stands was made as a layout of its own would be (paginate.js > audit); a layout that cannot say is. */
	once.audit = () => {
		if (!live || resting || state.failed || typeof live.audit !== 'function') return true;
		try {
			return live.audit() !== false;
		} catch {
			return false;
		}
	};
	once.keep = (boxes, write) => {
		if (!live || resting || state.failed || typeof live.keep !== 'function') return null;
		// (No longer told of changes: the one that follows is made under the layout, on purpose.)
		if (unwatch) unwatch();
		let more = null;
		try {
			more = live.keep(boxes, write);
		} catch (error) {
			ctx.log.issue('failed:measure', 'warn', { why: 'keep', message: messageOf(error) });
			end();
			return null;
		}
		// The layout is kept from here on, whatever happens next: it is the preview's, and the caller is told
		// so. (A scroll that could not be put back used to answer null here, although the layout stood: the
		// pictures were then written a second time and nobody took the layout away.)
		const kept = live;
		live = null;
		try {
			if (typeof kept.settleScroll === 'function') kept.settleScroll();
		} catch (error) {
			ctx.log.issue('failed:measure', 'warn', { why: 'scroll', message: messageOf(error) });
		}
		return more || {};
	};
	return once;
}

/** The result where nothing could be measured: the estimate, marked not exact. */
function unmeasured(ctx) {
	// (the margins the stylesheet has, or its defaults where even the root's styles cannot be read: this is
	// what a settle answers with when everything else failed, and it never throws)
	let margins = null;
	try {
		margins = readMargins(ctx.win, ctx.doc.documentElement);
	} catch {
		margins = readMargins(null, null);
	}
	const area = textArea(ctx.options, margins);
	return { exact: false, paper: ctx.options.paper, textArea: area, sheets: estimateSafely(ctx), blocks: [], headings: new Map(), perSheet: [], shrink: 1 };
}

/** The settle's steps, in the prototype's order, from the ledger mark `mark` (see settle()). */
function settleFrom(ctx, deps, mark) {
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const measureOnce = measurer(ctx, deps, state);
	try {
		return settleWith(ctx, measureOnce, state, mark, deps.show === true);
	} finally {
		measureOnce.done();
	}
}

/**
 * The settle's steps from the page as it stands to the sheets numbered, the holes closed and the end
 * tightened: the run, { turned, tightened, holes, numbered, repaint }. Run a second time by lastsheet.js,
 * from the page with its spaces a little smaller.
 */
function settleSteps(ctx, measureOnce, state, givers = true) {
	const exact = Boolean(ctx.caps.exactCount);
	const fit = exact && ctx.options.holes === 'fit';
	// (First, as a landscape sheet moves everything after it.)
	const { turned } = turnWide(ctx, measureOnce);
	let tightened = exact && tightenEnd(ctx, measureOnce);
	// (What the first asking gave up on is not tried again by the second while it reads the same.)
	const gaveUp = new Map();
	// (How many squeezes and releases this settle has tried: holes.js > triesFor.)
	const spent = { tries: 0, ...(givers ? {} : { givers: false }) };
	let holes = fit ? closeHoles(ctx, measureOnce, gaveUp, spent) : null;
	// (A sheet that ends early for a listing's last six lines: tails.js. After the holes, whose repairs move the
	// cuts, and before the numbers, which then read the cut rules and the frames where the cuts stay.)
	if (fit) releaseTails(ctx, measureOnce);
	// (The pictures of cut rules that only want making afresh are written last: breaks.js > writeBreaks.)
	// (and the marks of rules that end or open a sheet and the frames of cut listings, which move nothing
	// either: breaks.js > readEdges, frameEnds)
	const repaint = laterPaint();
	let numbered = numberSheets(ctx, measureOnce, state, repaint);
	// (The holes were closed on the sheets as they stood before the numbering, and the numbers and the
	// heading marks move what follows: a picture they leave short of a sheet's foot was only drawn smaller
	// by a SECOND settle. So the holes are asked again after the numbering; and where that look closed one,
	// the sheets are numbered again, which moves what follows once more: asked again, until a look closes
	// nothing, HOLE_LOOKS times at most. The holes the run tells are then the holes of the page that stands,
	// which is what a try of smaller spaces is judged by. With one look after the numbering, what its second
	// numbering opened nobody looked at. A look that closes nothing ends the asking, so a page whose numbering
	// opens no hole pays the one look it paid before. The tries are bounded as before: what was given up on is
	// not tried again while it reads the same (`gaveUp`), and the squeezes and releases of a settle are counted
	// (`spent`).)
	const lookAgain = () => {
		for (let look = 0; look < HOLE_LOOKS; look += 1) {
			const again = closeHoles(ctx, measureOnce, gaveUp, spent);
			holes = bothAskings(holes, again);
			// (a picture given its size again moves what follows as a hole closed does: holes.js > growBack; and a
			// listing's cut with it: its last lines are asked about once more)
			if (!again.closed.length && !again.grown) return;
			releaseTails(ctx, measureOnce);
			numbered = numberSheets(ctx, measureOnce, state, repaint);
		}
	};
	if (fit && holes) lookAgain();
	// (The numbers and the heading marks move the last sheet after tightenEnd looked at it: asked again
	// here, once, for the same reason. Asked of the page, not of what was taken first: a round gives the
	// closing lines their space back where their sheet has the room after all (breaks.js > spareTight), and
	// a hole closed after that can leave them a line over the edge once more.)
	if (exact && !isTight(ctx)) {
		tightened = tightenEnd(ctx, measureOnce);
		if (tightened) {
			numbered = numberSheets(ctx, measureOnce, state, repaint);
			// (The closing lines set close bring back what had gone over the edge with them, and the foot that
			// stood empty before them is full: a hole that was told as left is none any more. Where one was
			// left the holes are asked once more, so that the run tells the page that stands. A try of smaller
			// spaces was turned down for a hole its page did not have, and the page kept a sheet more than it
			// needed: lastsheet.js > fewerHoles.)
			if (fit && holes && holes.left.length) lookAgain();
		}
	}
	return { turned, tightened: exact && isTight(ctx), holes, numbered, repaint, gaveUp, spent };
}

/**
 * Two askings of the holes as one report: how many the first found, what both closed, what the later one
 * left, and the pictures either gave their size back (holes.js > growBack; no list where there are none).
 */
function bothAskings(first, again) {
	const grown = (first.grown || []).concat(again.grown || []);
	return { before: first.before, closed: first.closed.concat(again.closed), left: again.left, ...(grown.length > 0 ? { grown } : {}) };
}

/**
 * After a change near the page's end (lastsheet.js draws a picture smaller): the holes asked once more and
 * the sheets numbered again on the page as it stands. Returns the run brought up to date, with pictures of
 * cut rules of its own, so that the run it was given still describes the page as it stood before the change.
 * The holes are asked as one more look of the settle, not as a new settle's first: what the looks before gave
 * up on is not tried again while it reads the same, and the tries they spent stay spent (holes.js > triesFor).
 * Each on a copy, since the change may be taken back and the run it was given must then still stand.
 * ONE look, then the numbering: what that numbering opens is not looked at again here, as it is in a settle
 * (lookAgain). (Used in 10 of 1,738 page states that a check counted, its look closed nothing in any.)
 */
function settleMore(ctx, measureOnce, state, run) {
	const repaint = laterPaint(run.repaint);
	let { holes } = run;
	if (holes && ctx.options.holes === 'fit') {
		const again = closeHoles(ctx, measureOnce, new Map(run.gaveUp || []), { ...(run.spent || { tries: 0 }) });
		holes = bothAskings(holes, again);
	}
	const numbered = numberSheets(ctx, measureOnce, state, repaint);
	// (the change may have come with the colophon tight, and a round may have given its space back: the page says)
	return { ...run, holes, numbered, repaint, tightened: Boolean(ctx.caps.exactCount) && isTight(ctx) };
}

/**
 * The settle's steps with a measurer at hand (settleFrom ends its last layout whatever happens in here).
 * `show`: the last layout is left for the preview when it can be (see the contract).
 */
function settleWith(ctx, measureOnce, state, mark, show = false) {
	const exact = Boolean(ctx.caps.exactCount);
	let run = settleSteps(ctx, measureOnce, state);
	// (what the steps took: a settle afresh from other spaces is reckoned to take as many. lastsheet.js > settleCost)
	const took = state.measures;
	// (A last sheet that holds little is saved where the page's spaces, a little smaller, save it: the
	// page is then settled afresh from them, and that run is the settle's. lastsheet.js)
	let last = null;
	if (exact && ctx.options.holes === 'fit' && !state.failed && run.numbered && run.numbered.firm) {
		const first = run;
		// (what the first run told of wide pieces: a settle from smaller spaces tells its own, and where it is
		// given up for the first one, made again from its notes, the first one's is the page's that stands)
		const stood = turnedOf(ctx);
		// (what an asking is given: the settle's steps run again; and of the run that stands, the holes and the numbers asked once more)
		const afresh = () => settleSteps(ctx, measureOnce, state);
		// (what a settle leaves beside the page, taken and put back with a page that an asking keeps and makes again)
		const keeps = () => turnedOf(ctx);
		const keptAgain = (kept) => turnedAgain(ctx, kept);
		const moreOf = (stands) => () => settleMore(ctx, measureOnce, state, stands);
		// (Where the run that stands has holes left, what would settle the page afresh at spaces that no look
		// vouches for waits for the tries against them, and says here that it does. lastsheet.js: WHERE HOLES ARE LEFT)
		let waiting = false;
		const waitOf = (stands) => (stands.holes && Array.isArray(stands.holes.left) && stands.holes.left.length ? () => { waiting = true; } : null);
		// (The factor the spaces stood at when an asking set the list of addresses in columns; null where none did.
		// Smaller spaces after that may have made its room by themselves. lastsheet.js: THE LIST BACK IN ONE COLUMN)
		let listAt = null;
		// (what the askings about the last sheet settle the page afresh at, and what came of it: the tries against
		// holes do not settle the same page again. lastsheet.js > fewerHoles: NOTHING SETTLED TWICE)
		const known = [];
		/**
		 * The answer of an asking made after another had saved the sheet with every space as it was, and that
		 * one's, as one: null where the page could not be made again and was settled as it was first (nothing
		 * stands of what had saved the sheet).
		 */
		const joined = (was, part) => (part.to < part.from ? { ...part, from: was.from, ...(part.list || was.list ? { list: part.list || was.list } : {}) } : null);
		last = lastSheet(ctx, measureOnce, { mark, turned: run.turned, settle: afresh, stood: keeps, restore: keptAgain, more: moreOf(first), first, measures: took, wait: waitOf(first), known });
		if (last) run = last.run;
		else turnedAgain(ctx, stood);
		if (last && last.list) listAt = last.factor;
		// (A sheet saved by the list of addresses or by a picture, with every space as it was: the page now ends on a
		// sheet that is full enough, or says that it holds little once more, and an earlier part's end that holds
		// little is asked about as on any such page. Only the spaces bring that back, which the first asking never
		// came to. lastsheet.js: A SHEET SAVED IS THE ANSWER)
		if (last && last.factor === 1 && last.parts && last.to < last.from && !state.failed && run.numbered && run.numbered.firm) {
			const saved = run;
			const told = turnedOf(ctx);
			waiting = false;
			const part = lastSheet(ctx, measureOnce, { mark, turned: saved.turned, settle: afresh, stood: keeps, restore: keptAgain, more: moreOf(saved), first: saved, measures: took, wait: waitOf(saved), known });
			if (part) {
				run = part.run;
				last = joined(last, part);
				listAt = last && last.list ? (part.list ? part.factor : listAt) : null;
			} else turnedAgain(ctx, told);
		}
		// (Holes that nothing closed: the page settled afresh from spaces a little smaller meets its sheets
		// otherwise, and the page that leaves fewer of them is kept. lastsheet.js > fewerHoles)
		if (!state.failed && run.numbered && run.numbered.firm) {
			const before = turnedOf(ctx);
			// (whether the first asking saved the last sheet, by the list of addresses, by a picture or by the spaces)
			const saved = Boolean(last && (last.factor < 1 || last.picture || last.list));
			const spaced = fewerHoles(ctx, measureOnce, {
				mark, turned: run.turned, run, factor: last ? last.factor : 1, measures: took,
				settle: (givers = true) => settleSteps(ctx, measureOnce, state, givers),
				stood: keeps, restore: keptAgain, known,
			});
			if (spaced && spaced.factor < 1) {
				run = spaced.run;
				last = spaced;
				// (the list an asking had set in columns stands so on the page that is kept, or is back in one)
				if (spaced.list === 1) listAt = null;
				// (The page that is kept ends elsewhere than the one that stood: it is asked about its last sheet
				// as every page is. A picture may give for it; the spaces have given. lastsheet.js > lastSheet)
				const kept = run;
				const ended = lastSheet(ctx, measureOnce, { mark, turned: kept.turned, settle: null, more: moreOf(kept), first: kept, spaces: false });
				if (ended) {
					run = ended.run;
					last = { ...spaced, run, to: ended.to, picture: ended.picture, list: ended.list };
					if (ended.list) listAt = spaced.factor;
				}
			} else if (spaced) {
				// (Never seen: the settle that stood could not be made again from its notes, and the page was settled
				// once more as it was first. Its spaces stand at their own size, and nothing is said of them. What
				// had saved its last sheet went with the settle that stood: it is asked for once more, as of any page.)
				run = spaced.run;
				last = null;
				listAt = null;
				if (saved && !state.failed && run.numbered && run.numbered.firm) {
					const again = run;
					const told = turnedOf(ctx);
					last = lastSheet(ctx, measureOnce, { mark, turned: again.turned, settle: afresh, stood: keeps, restore: keptAgain, more: moreOf(again), first: again, measures: took });
					if (last) run = last.run;
					else turnedAgain(ctx, told);
					if (last && last.list) listAt = last.factor;
				}
			} else {
				turnedAgain(ctx, before);
				// (The tries against the holes kept nothing, and the spaces stand as they were: what waited for
				// them is asked now. lastsheet.js: WHERE HOLES ARE LEFT)
				if (waiting && (!last || last.factor === 1) && !state.failed && run.numbered && run.numbered.firm) {
					const now = run;
					const told = turnedOf(ctx);
					const late = lastSheet(ctx, measureOnce, { mark, turned: now.turned, settle: afresh, stood: keeps, restore: keptAgain, more: moreOf(now), first: now, measures: took, late: true });
					if (late) {
						run = late.run;
						last = last ? joined(last, late) : late;
						listAt = last && last.list ? (late.list ? late.factor : listAt) : null;
					} else turnedAgain(ctx, told);
				}
			}
		}
		// (The list of addresses that an asking set in columns, on a page whose spaces were made smaller after
		// that: they may have made its room by themselves. lastsheet.js: THE LIST BACK IN ONE COLUMN)
		if (listAt !== null && last && last.factor < listAt && !state.failed && run.numbered && run.numbered.firm) {
			const stands = run;
			const back = listBack(ctx, measureOnce, { more: moreOf(stands), first: stands });
			if (back) run = back.run;
		}
	}
	const { turned, tightened, holes, numbered, repaint } = run;
	// (Where the layout that stands has stayed up through changes, the browser made it from the layout before:
	// the page is described as it stands so, the layout is made afresh once, and the description that follows,
	// which is the settle's, must say the same. settle() settles once more, nothing standing, where it does not.)
	const stoodAs = measureOnce.stood() > 0 ? measureOnce('stood') : null;
	if (stoodAs) measureOnce.afresh();
	// (and what the numbering told is held against that layout made afresh, before it is described: toldTrue. Also
	// where a later step has made the columns afresh already and the numbering's last round had read a layout that
	// stayed up: `numbered.stood`)
	const told = state.failed || !numbered || !numbered.firm || (!stoodAs && !numbered.stood) || toldTrue(ctx, measureOnce, numbered, repaint);
	// The result describes the page as the settle leaves it, block by block: the one measure that describes.
	const final = measureOnce('final');
	// (a page that reading changed is not the page that stood: it is settled once more for what was told, not compared)
	const fresh = !stoodAs || !told || (Boolean(final) && sameLayout(stoodAs, final));
	// (The layouts of this settle walked the page's boxes from one another where little had changed: one
	// walk of the whole page, which changes nothing, says whether the last of them stands as a layout of its
	// own would. settle() settles once more, every walk whole, where it does not. paginate.js > audit)
	const sound = measureOnce.audit();
	// (The pictures of cut rules are written last, when nothing is read any more: under the layout when it
	// is kept for the preview, which then shows them; after it has gone otherwise.)
	const shown = final && show ? measureOnce.keep(paintedBoxes(repaint), () => repaintCuts(ctx, repaint)) : null;
	if (!shown) {
		measureOnce.done();
		repaintCuts(ctx, repaint);
	}
	noteSettled(ctx, mark);
	const converged = Boolean(!state.failed && numbered && numbered.firm);
	// (A numbering that did not end firm while columns stayed up: a layout the browser made from the one before may
	// be what kept it from ending, so the page is settled once more, nothing staying up, as for the other three.
	// A net: no real page has done it. With an older mark a made-up page went 20 rounds so, 40 contents numbers
	// wrong, and ended in 6 with nothing staying up.)
	const adrift = !converged && !state.failed && state.stood > 0;
	const result = {
		...(final || unmeasured(ctx)),
		...(shown ? { shown } : {}),
		rounds: state.rounds,
		converged,
		holes: holes || { ...NO_HOLES },
		measures: state.measures,
		layouts: state.layouts,
		turned,
		tightened: Boolean(tightened),
		numbered: numbered ? numbered.slots.length : 0,
		...(numbered ? breakCounts(numbered.plan) : { tops: 0, kept: 0, alone: 0 }),
		heads: exact ? headCount(ctx) : 0,
		...(last && last.factor < 1 ? { spaces: last.factor } : {}),
		...(sound && fresh && told && !adrift ? {} : { unsound: !told ? 'told' : !fresh ? 'stood' : !sound ? true : 'firm' }),
	};
	// (for the diagnostics: how many changes the columns stayed up through, and what the layout made afresh said)
	if (state.stood) ctx.log.step('stood', 0, { changes: state.stood, checked: Boolean(stoodAs), fresh, ...(told ? {} : { told }) });
	// (a numbering adrift is settled once more before anything is said of it: the settle that follows says it, if it must)
	if (!converged && !state.failed && !adrift) ctx.log.issue('settle-not-converged', 'warn', { rounds: result.rounds, sheets: result.sheets });
	return result;
}

/** True where a settle can be made again from its notes: an exact count, and a ledger that keeps a logbook. */
function canSettleAgain(ctx) {
	const { ledger } = ctx;
	return Boolean(ctx.caps.exactCount && ledger && typeof ledger.logbook === 'function' && typeof ledger.since === 'function' && typeof ledger.redo === 'function');
}

/**
 * The options that move no box: they change what the page is painted with, never where anything stands.
 * A settle made under one value is made again under another (pageKey leaves them out); the one thing a
 * settle writes that holds a colour, the picture of a cut rule, is then made afresh (settleAgain).
 */
const PAINT_ONLY = Object.freeze(['tone', 'ink']);

/** What the page is painted with, as text: the values of the PAINT_ONLY options. */
function paintOf(ctx) {
	return PAINT_ONLY.map((key) => String((ctx.options || {})[key])).join('|');
}

/**
 * The choices that say what form a kind of thing takes on paper: a dropdown, a set of tabs, an animation, a
 * video, an embedded document. Only the pieces read them, each for the things of its kind, so on a page that
 * holds none of a kind that choice has nothing to act on and makes no other page: pageKey leaves it out, as it
 * leaves out what only paints. (A starting point names several at once: the ink saver says that a video
 * prints as a card. Kept in the key, that had every page without a video found out afresh at the first click
 * on it, 1.8 s for 43 sheets, where the settle that stood was made again in a sixth of that.) What the settle
 * itself reads is never among them: the same page with the same notes is another print under another `holes`.
 */
const FORMS_ONLY = Object.freeze(['details', 'tabs', 'anim', 'video', 'docs']);

/**
 * The FORMS_ONLY choices with nothing to act on on this page: those whose own `when` (options.js) says the
 * page holds none of their kind, by the facts the edition counted when it went on. None where the facts were
 * never counted. (A piece that finds a thing the facts did not count draws it its own way all the same; the
 * settle is then made again from notes that fit another page, and the check in settleAgain says so.)
 */
function idleForms(ctx) {
	const { facts } = ctx;
	if (!facts || !facts.has || typeof facts.has !== 'object') return [];
	return FORMS_ONLY.filter((key) => {
		const entry = optionOf(key);
		if (!entry || typeof entry.when !== 'function') return false;
		try {
			return !entry.when(facts, ctx.options || {});
		} catch {
			return false;
		}
	});
}

/** A picture's classes as its page wrote them: without the one a zoom script adds later; null where none is left. */
function ownClasses(value) {
	const rest = String(value || '').split(/\s+/).filter((name) => name && name !== HOOKS.embeds.zoomClass);
	return rest.length ? rest.join(' ') : null;
}

/**
 * How many elements the text has and how long its words are, for pageKey(): { elements, words }, without
 * what a loaded code editor holds (SELECTORS.shared.editor). An editor draws the lines it shows by itself,
 * and draws them again after the options step has opened: it colours them a moment after it has loaded, lets
 * its scroll bars fade, and shows other lines once the edition has changed its width. On a public page of
 * nine editors that was 19 elements more a second after the step opened, and 2,402 characters fewer, with no
 * box of the sheet moved (by measure). Held in the key, each had the page's next count, the one a print
 * makes, settled afresh: 0.9 s for 48 sheets, where making the page again takes 0.1. No editor is on paper:
 * what prints of one is the listing the edition makes of its code (forms/editor.js), which stands beside it
 * and is counted here with the rest of the text; a listing that grew stands otherwise, and the check in
 * settleAgain sees that. A text that cannot be read says nothing here: the settle finds that out where it
 * reads it, and answers for it.
 */
function sizeOf(text) {
	if (!text) return { elements: 0, words: 0 };
	let elements = text.querySelectorAll('*').length;
	let words = 0;
	try {
		words = String(text.textContent).length;
	} catch {
		words = 0;
	}
	try {
		for (const editor of Array.from(text.querySelectorAll(SELECTORS.shared.editor))) {
			elements -= editor.querySelectorAll('*').length;
			if (words > 0) words -= String(editor.textContent).length;
		}
	} catch {
		// (an editor that cannot be asked is counted with the rest)
	}
	return { elements, words };
}

/** This page view's kept settles, by pageKey(): a Map, the newest last. */
function keptOf(ctx) {
	if (!ctx.cache.has(AGAIN)) ctx.cache.set(AGAIN, new Map());
	return ctx.cache.get(AGAIN);
}

/**
 * What a page is settled from, as text: two settles with the same `key` started from the same page as far
 * as can be told without laying it out. (What it cannot tell, the check in settleAgain does.) `base` is the
 * key without what only paints: two settles with the same base differ at most in tone and ink, and in what
 * the pieces wrote for them when the edition went on (the ledger's mark). A choice of form with nothing on
 * the page to act on is in neither (FORMS_ONLY).
 */
function pageKey(ctx, mark, asked = askedOf(ctx)) {
	const { doc } = ctx;
	// (The article's pictures that are loaded, each with where it comes from and its own size: one that the
	// page has replaced by another since was drawn at the size the notes held for the one before it. And of
	// every picture of the article, loaded or not, what the page itself says of it, attribute for attribute:
	// a size, a class, a style. A picture a hole's repair had drawn smaller and that the page showed lower since was drawn at
	// the size the notes held, which the check then read as the page's own. The edition's own marks are
	// left out: the pieces write them before the settle starts, the same ones each time.
	// Two things that come late and move nothing are left out as well, since each had the first change of
	// tone or ink after the step opened settled afresh, three times the work, for a page that had not
	// changed. The class a zoom script puts on the pictures it serves, a second after the load. And whether
	// one of the edition's own pictures has loaded: each is given its box when it is made (the masthead's
	// logo its proportions, the colophon's a size, a drawn page and a frame their width and height, a
	// poster its block's shape), so its arrival moves no box; where it could not be given one (a logo
	// whose size was never seen), the text under it moves when it comes, and the check sees that.)
	// (Only the pictures of the article, the part of the page that prints: the site's own parts around it
	// hold pictures too, and one of them comes late on every page of a site that shows itself dark. The
	// edition turns the site light, the site then draws the logo of its top bar anew, and that picture loads
	// some milliseconds after the step's first count: with it in the key, the next count of every page, the
	// one a print makes or the first choice, was settled afresh for a page that had not changed. 0.9 s where
	// 0.1 does, on a public page of 48 sheets, by measure. A settle writes on no picture outside the article;
	// one out there that moves the article when it comes moves its blocks, and the check sees that.)
	const root = ctx.root && typeof ctx.root.contains === 'function' ? ctx.root : null;
	let pictures = 0;
	let shapes = 7;
	const fold = (text) => {
		const short = text.length > 256 ? `${text.length}:${text.slice(0, 96)}${text.slice(-96)}` : text;
		for (let at = 0; at < short.length; at += 1) shapes = (shapes * 31 + short.charCodeAt(at)) % 2147483647;
	};
	for (const img of Array.from(doc.images || [])) {
		if (root && !root.contains(img)) continue;
		for (const name of typeof img.getAttributeNames === 'function' ? img.getAttributeNames() : []) {
			if (name.startsWith('data-pe-')) continue;
			const said = name === 'class' ? ownClasses(img.getAttribute(name)) : img.getAttribute(name);
			if (said !== null) fold(`${name}=${said};`);
		}
		if (isOurs(img)) continue;
		if (!(img.complete && img.naturalWidth > 0)) continue;
		pictures += 1;
		fold(String(img.currentSrc || (typeof img.getAttribute === 'function' && img.getAttribute('src')) || ''));
		shapes = (shapes * 31 + img.naturalWidth * 8191 + (img.naturalHeight || 0)) % 2147483647;
	}
	// (The faces are not in it: the set's status says 'loading' while a change of style waits to be laid out,
	// and a face counts as not loaded while Chrome swaps it for one of the same rule, so a page that did not
	// change at all had a new key every other time. A face that arrives moves the ink on some sheet, and the
	// check in settleAgain sees that; what it cannot see, a page whose blocks end where they did while its
	// spaces and its holes were decided by a stand-in's widths, has no notes: settle() keeps none of a settle
	// that ended with a face on its way.)
	const how = `${ctx.facts ? String(ctx.facts.studio) : ''}:${Array.isArray(ctx.only) ? ctx.only.join(',') : ''}`;
	const laid = { ...(ctx.options || {}) };
	for (const key of PAINT_ONLY) delete laid[key];
	// (a choice of form for a kind of thing the page holds none of: FORMS_ONLY)
	for (const key of idleForms(ctx)) delete laid[key];
	// (the pieces the reader turned: the option's list, or the session's where the options hold none; in one
	// order whatever order they were turned in: a piece turned back and turned again is the same page)
	laid.turned = [...asked].sort();
	// (How many elements the text has and how long its words are: a text that lost a line inside a block of
	// several sheets moves no box the check can see, and its length says it. What a loaded code editor
	// holds for itself is in neither: sizeOf.)
	const { elements, words } = sizeOf(ctx.text);
	const base = [JSON.stringify(laid), how, elements, words, `${pictures}.${shapes}`].join('|');
	return { base, key: [base, mark, paintOf(ctx)].join('|'), asked };
}

/**
 * The key a settle is kept by: pageKey()'s as it was made before the settle, with the reader's list as it
 * stands after it. (The settle drops the names that find no piece from the session's list: kept by the
 * list it was asked with, the page was found out a second time by the next settle, which asks with the
 * list that is left.) The picture and the words of the key are those read before the settle: the page with
 * the settle's own changes on it is not what the next one starts from.
 */
function keyKept(ctx, at) {
	const now = askedOf(ctx);
	if (now.length === at.asked.length && now.every((name, k) => name === at.asked[k])) return at;
	const swap = (text) => {
		const from = JSON.stringify([...at.asked].sort());
		const to = JSON.stringify([...now].sort());
		const start = text.indexOf(`"turned":${from}`);
		return start < 0 ? null : `${text.slice(0, start)}"turned":${to}${text.slice(start + `"turned":${from}`.length)}`;
	};
	const base = swap(at.base);
	const key = swap(at.key);
	return base === null || key === null ? at : { base, key, asked: now };
}

/**
 * How a measured page stands, as text: where the boxes end on each sheet, and for every block of the text the
 * sheet it starts on, how far down, and how tall it is in all. What settleAgain compares. (The sheets alone
 * say nothing of a sheet whose last block runs on: its box reaches the sheet's foot whatever its last line
 * there is. A paragraph a line shorter above such a block went unseen; its own height says it.)
 */
/**
 * True when two descriptions of the page say the same layout: as many sheets, shrunk alike, every sheet used
 * as far, every block on its sheet, as far down and as tall, and every heading on its sheet. "As far" and "as
 * tall" within SAME_PX: the two are one page laid out twice, and the browser's sums of fractions of a px differ
 * in their last figures. Held as whole px, as the notes of a settle are (usedOf), two descriptions 0.03 px
 * apart fell on two sides of a half, and the whole page was settled a second time for it: two option states
 * of a private page, three times the time each.
 *   A BLOCK THAT RUNS ON over a sheet's edge reaches that sheet's foot in a layout made afresh. In one that
 * stayed up its piece may end at its last line there instead: the browser's own bookkeeping, nothing stands
 * elsewhere. So how far a sheet is used whose last block runs on is not held by itself: such a block is held
 * by how tall it is without what its pieces use of the sheets it runs over, which says the same whether a
 * piece is told to end at the foot or a little above it. (A dropdown over
 * three sheets of a long public page in small type on A4, everything open: its first piece ended 1.9 px above
 * the foot, at the last row of a listing, on the layout that stayed up, and at the foot on the one made
 * afresh. No text stood elsewhere, the two prints are the same to the pixel, and the page was settled twice:
 * 2.9 s for 1.1.) What a piece that ends at its last line says of where that line is, the description made
 * afresh never says, so nothing that was held before is given up.
 */
function sameLayout(a, b) {
	if (a.sheets !== b.sheets || a.shrink !== b.shrink || !Array.isArray(a.perSheet) || !Array.isArray(b.perSheet)) return false;
	const near = (one, other) => Math.abs(one - other) < SAME_PX;
	const [mine, theirs] = [a, b].map((result) => (Array.isArray(result.blocks) ? result.blocks : []));
	/** True where the last block of a sheet goes on to the next one (A BLOCK THAT RUNS ON). */
	const runsOn = (blocks, page) => {
		const last = Number.isInteger(page.last) ? blocks[page.last] : null;
		return Boolean(last) && Number.isInteger(page.n) && last.sheet + (last.spans || 1) - 1 > page.n;
	};
	if (a.perSheet.length !== b.perSheet.length || !a.perSheet.every((page, at) => near(page.used, b.perSheet[at].used) || (runsOn(mine, page) && runsOn(theirs, b.perSheet[at])))) return false;
	/**
	 * How tall a block is without what its pieces use of the sheets it runs over: where a piece ends above the
	 * foot the block is told that much less tall and its sheet that much less used, and the two say one thing.
	 */
	const tall = (result, block) => {
		let h = block.h;
		for (let n = block.sheet; n < block.sheet + (block.spans || 1) - 1; n += 1) h -= result.perSheet[n - 1] ? result.perSheet[n - 1].used : 0;
		return h;
	};
	if (mine.length !== theirs.length || !mine.every((block, at) => block.sheet === theirs[at].sheet && near(block.y, theirs[at].y) && near(tall(a, block), tall(b, theirs[at])))) return false;
	const heads = (result) => (result.headings instanceof Map ? Array.from(result.headings.values()).join(',') : '');
	return heads(a) === heads(b);
}

function usedOf(result) {
	const sheets = result.perSheet.map((page) => Math.round(page.used)).join(',');
	const blocks = Array.isArray(result.blocks) ? result.blocks.map((block) => `${block.sheet}.${Math.round(block.y)}.${Math.round(block.h)}`).join(',') : '';
	return `${sheets}|${blocks}`;
}

/** The log's steps as they stand; none where the log cannot be read. */
const stepsOf = (ctx) => (typeof ctx.log.read === 'function' ? ctx.log.read().steps : []);

/** What a settle told of the kinds named in TELLING, in its order: `before`, how many steps the log held when it began. */
function toldSince(ctx, before) {
	return stepsOf(ctx).slice(before).filter((step) => TELLING.includes(step.name)).map(({ name, data }) => ({ name, data }));
}

/**
 * What the settle whose notes the page was just made from told of it (TELLING), in its order: [{ name, data }]. Asked
 * after a settle whose result says `again`: the notes it used are the newest then.
 */
export function toldBefore(ctx) {
	const newest = Array.from((ctx.cache.get(AGAIN) || new Map()).values()).pop();
	return newest ? newest.told : [];
}

/**
 * Keeps a settle's notes for the next settle of the same page, when it ended firm and can be made again;
 * `told` is what it told of the page (toldSince). Returns null, or why nothing was kept (for the log).
 */
function keepForAgain(ctx, kept, { key, base }, mark, result, told) {
	if (!result || !result.exact || !Array.isArray(result.perSheet) || !result.perSheet.length) return 'not measured';
	if (!result.converged) return 'not firm';
	const notes = ctx.ledger.since(mark);
	if (!notes) return `a change that cannot be made again: ${typeof ctx.ledger.unnoted === 'function' ? ctx.ledger.unnoted(mark) : '?'}`;
	const { rounds, converged, holes, turned, tightened, numbered, tops, kept: held, alone, heads, spaces } = result;
	kept.set(key, { notes, base, paint: paintOf(ctx), sheets: result.sheets, used: usedOf(result), wide: turnedOf(ctx), told, facts: { rounds, converged, holes, turned, tightened, numbered, tops, kept: held, alone, heads, ...(spaces ? { spaces } : {}) } });
	while (kept.size > AGAIN_KEPT) kept.delete(kept.keys().next().value);
	return null;
}

/**
 * Settles a page that was settled before from that settle's notes (see SETTLED AGAIN in the contract):
 * the result, or null with the page back at `mark` when it is not as it was.
 */
function settleAgain(ctx, deps, mark, before) {
	const { ledger } = ctx;
	// (The wide pieces it would tell of again are elements of the page: where one of them is gone, a table the
	// page has drawn anew since, the page is found out afresh, and the pieces are the ones that stand.)
	if (!piecesStand(before.wide)) return null;
	if (!ledger.redo(before.notes)) {
		ledger.rollback(mark);
		return null;
	}
	const state = { measures: 0, layouts: 0, failed: null, rounds: 0 };
	const measureOnce = measurer(ctx, deps, state);
	// (What the settle told of wide pieces, told again before anything is measured: turnWide, which alone tells
	// it, does not run, and the measures name the landscape sheets by the pieces. Told only afterwards, the
	// sheets of a page made again had no name, and the preview no way to turn them back.)
	const wide = turnedOf(ctx);
	turnedAgain(ctx, before.wide);
	let result = null;
	try {
		const repaint = laterPaint();
		const slots = slotsOf(ctx);
		const plan = resumePlan(planBreaks(ctx));
		const pages = {};
		let seen = null;
		const m = measureOnce('again', (api) => {
			seen = readBreaks(ctx, plan, api, false);
			readPages(ctx, slots, api, pages);
		});
		let same = Boolean(m) && m.sheets === before.sheets;
		if (same) {
			// (a round of the numbering on the page as it stands: it must find nothing to write)
			const size = ledger.size;
			writeBreaks(ctx, plan, seen, false, repaint);
			writeNumbers(ctx, slots, pages);
			// (Under another tone or ink the pictures of the cut rules want their colour, and nothing else:
			// each must be the picture that stands, stretch for stretch.)
			const repainted = before.paint !== paintOf(ctx);
			const recoloured = repainted && onlyColours(repaint);
			// (a box's frame is drawn in the site's colours, as a cut rule is: frame for frame the one that stands)
			const reframed = repainted && onlyBoxColours(repaint);
			// (a listing's frame is drawn in the stylesheet's own colours: its picture stands under any tone)
			same = ledger.size === size && (repaint.size === 0 || recoloured) && (repaint.boxes.size === 0 || reframed) && repaint.edges.size === 0 && repaint.frames.size === 0;
		}
		const final = same ? measureOnce('final') : null;
		if (final && Array.isArray(final.perSheet) && usedOf(final) === before.used) {
			// (the pictures are written last, as where a page is settled afresh)
			const shown = deps.show === true ? measureOnce.keep(paintedBoxes(repaint), () => repaintCuts(ctx, repaint)) : null;
			if (!shown) {
				measureOnce.done();
				repaintCuts(ctx, repaint);
			}
			noteSettled(ctx, mark);
			// (the reader's list is remembered for the session now that the page stands)
			turnedAgain(ctx, before.wide, true);
			result = { ...final, ...(shown ? { shown } : {}), ...before.facts, measures: state.measures, layouts: state.layouts, again: true };
		}
	} finally {
		measureOnce.done();
	}
	if (!result) {
		// (a layout kept for the preview goes first, as where a settle fails)
		unshow(ctx);
		ledger.rollback(mark);
		turnedBack(ctx, wide);
	}
	return result;
}

/**
 * Settles the edition and returns the measure with { rounds, converged, holes, ... } (see the
 * contract). Whatever throws inside is logged as `failed:settle`, the page goes back to where
 * the settle started, and the count is the estimate. `deps.measure` stands in for paginate.js's
 * measure in the tests; `deps.show: true` asks for the last layout to be kept (see the contract).
 */
export function settle(ctx, deps = {}) {
	const started = ctx.win.performance.now();
	const ms = () => Math.round((ctx.win.performance.now() - started) * 10) / 10;
	let mark = null;
	try {
		// (A layout the preview keeps up goes first: it holds the page's inline styles as they were when
		// it was made, and would put back what the roll-back below takes off.)
		unshow(ctx);
		mark = startFresh(ctx);
		const kept = deps.again !== false && canSettleAgain(ctx) ? keptOf(ctx) : null;
		const at = kept ? pageKey(ctx, mark) : null;
		let before = kept ? kept.get(at.key) : null;
		// (No settle of this very page: one of the same page under another tone or ink, the newest, unless it
		// was tried before and the page proved to be laid out otherwise under another paint.)
		let across = false;
		if (kept && !before) {
			const paint = paintOf(ctx);
			for (const one of kept.values()) if (one.base === at.base && one.paint !== paint && !one.bound) before = one;
			across = Boolean(before);
		}
		if (before) {
			if (!across) kept.delete(at.key);
			const again = settleAgain(ctx, deps, mark, before);
			if (again) {
				kept.set(at.key, before);
				ctx.log.step('again', ms(), { made: true, sheets: again.sheets, changes: before.notes.length, measures: again.measures, ...(before.paint === paintOf(ctx) ? {} : { painted: before.paint }) });
				return { ...again, ms: ms() };
			}
			if (across) before.bound = true;
			ctx.log.step('again', ms(), { made: false, why: across ? 'not laid out as under the other paint: settled afresh' : 'not as it was settled before: settled afresh' });
		}
		// (The logbook is kept by every settle whose ledger has one: lastsheet.js finds its way back by it.)
		const logbook = typeof ctx.ledger.logbook === 'function';
		const afresh = (how) => {
			if (logbook) ctx.ledger.logbook(true);
			try {
				return settleFrom(ctx, how, mark);
			} finally {
				if (logbook) ctx.ledger.logbook(false);
			}
		};
		let begun = stepsOf(ctx).length;
		// (whether a measure of this settle was read with a face of the page on its way: measurer > facesLook)
		const faces = { onWay: false };
		let result = afresh({ ...deps, faces });
		if (result.unsound) {
			// (A rule that reaches from a box the settle changed to a box far from it, and changes how that one
			// breaks or clips: never seen. A layout that stayed up through changes and does not say what one
			// made afresh says: seen where the browser kept a piece from its cache that a layout from nothing
			// makes otherwise. paginate.js cures the two kinds that were found (THE BREAK THE BROWSER KEEPS,
			// THE FLOOR THE BROWSER KEEPS); what still comes here is rare. A floor it was in nine page states of
			// 4,312, before a box that had not heard the mark was asked again where it stood elsewhere: none of
			// those since. And a listing's table box that ends 1.9 px higher at a sheet's foot on the layout that
			// stayed up, with no text moved: one public page state in small type on A4 with everything open came
			// here and was settled twice, until sameLayout let such a box be (A BLOCK THAT RUNS ON). What the
			// numbering told of a layout that stayed up, and that is not true of
			// the page made afresh: toldTrue. A numbering that did not end firm while columns stayed up. The page
			// is settled once more, every walk of its boxes whole, no layout staying up.)
			const why = { stood: 'stood-not-fresh', told: 'told-not-true', firm: 'not-firm-stood' }[result.unsound] || 'walk-not-whole';
			ctx.log.issue(why, 'warn', { sheets: result.sheets });
			unshow(ctx);
			mark = startFresh(ctx);
			begun = stepsOf(ctx).length;
			result = afresh({ ...deps, faces, walk: 'whole', stand: false });
		}
		if (!kept) return { ...result, ms: ms() };
		// (A settle that ends with a face of the page on its way went by the widths of the family that stands in for
		// it. Its notes make the same page again once the face is there, wherever every block ends on the px it
		// did: the check in settleAgain compares where the blocks stand, not what decided it. A public page on A4
		// stood at 95% of its spaces so, where a first count with the face needs 98.5%; a private one at 95% where
		// it needs none. And with the forms left out of the key, such notes served choices that had been settled
		// afresh before. So none are kept: the next count of the page is a first count.)
		// (Asked of every measure as it was read, measurer > facesLook, and once more here. Here alone it was asked
		// too late wherever the settle's layout is not kept for a preview: the layout's end has the browser make
		// its faces anew, and the list then shows none on its way. A set of faces that cannot be read names none,
		// here as in lifecycle.js: asked bare, what it threw had the finished settle thrown away as failed, the
		// page rolled back and the count an estimate.)
		let standIn = faces.onWay;
		try {
			standIn = standIn || (facesLoading(ctx.doc) || []).length > 0;
		} catch {
			// none that anyone can name
		}
		const why = standIn ? 'a face was on its way' : keepForAgain(ctx, kept, keyKept(ctx, at), mark, result, toldSince(ctx, begun));
		if (why) ctx.log.step('again-kept', 0, { kept: false, why });
		return { ...result, ms: ms() };
	} catch (error) {
		ctx.log.issue('failed:settle', 'error', { message: messageOf(error) });
		// (A layout already kept for the preview goes before the page is rolled back, as at the start.)
		try {
			unshow(ctx);
		} catch {
			// what could be taken away has been
		}
		if (mark !== null) {
			ctx.ledger.rollback(mark);
			noteSettled(ctx, mark);
		}
		return { ...unmeasured(ctx), rounds: 0, converged: false, holes: { ...NO_HOLES }, measures: 0, layouts: 0, turned: [], tightened: false, numbered: 0, tops: 0, kept: 0, alone: 0, heads: 0, ms: ms() };
	}
}

/** The estimate, or 0 where even the walk fails (logged). */
function estimateSafely(ctx) {
	try {
		return estimate(ctx);
	} catch (error) {
		ctx.log.issue('failed:estimate', 'error', { message: messageOf(error) });
		return 0;
	}
}

/** True for break-inside or break-after values that hold a block together or to the next. */
function avoids(value) {
	return value === 'avoid' || value === 'avoid-page';
}

/**
 * How many sheets the edition will take, roughly, where it cannot be measured: the blocks laid on
 * sheets the way the print lays them. A block that must stay whole (a short listing, a figure, a
 * table row, a formula) and does not fit in what is left of a sheet goes to the next one, a heading
 * goes with the block it must stay with (also where the sheet's edge falls in the space between the two;
 * not where the block fits a sheet only without it), a paragraph or a list's entry leaves and takes at
 * least two lines (the edition's orphans and widows, css/print/_type.scss), a block told to open a sheet
 * opens one (inside a box that stands on one sheet too: with each section on a new sheet, a short page
 * takes a sheet a section), and a table's heading row is said again on each sheet the table runs onto,
 * but not where the heading row itself went over with the first row. The room left empty is added to the
 * height. The sheet's height is the text area's for the paper and margins in force.
 */
export function estimate(ctx) {
	const { win, root: article } = ctx;
	if (!article) return 0;
	const style = win.getComputedStyle(article);
	const box = article.getBoundingClientRect();
	// the article may be drawn smaller than life: its drawn width over its laid-out width
	const scale = box.width / article.offsetWidth || 1;
	const sheet = textArea(ctx.options, readMargins(win, ctx.doc.documentElement)).h;
	const top = box.top / scale + Number.parseFloat(style.paddingTop);
	const bottom = box.bottom / scale - Number.parseFloat(style.paddingBottom);
	let moved = 0; // room left empty so far
	let keep = null; // where a heading starts that must stay with what follows it
	let keptHead = 0; // how tall that heading is where it is a table's own heading row: it goes along, and is not said again
	const FLOWS = /^(block|flow-root|list-item|table|table-row-group)$/;
	const HEADINGS = 'h1, h2, h3, h4, h5, h6';
	const sheetOf = (y) => Math.floor(y / sheet);
	const nextSheet = (y) => (sheetOf(y) + 1) * sheet;
	const atHead = (y) => y > 0 && Math.abs(y - Math.round(y / sheet) * sheet) < 0.5;
	// (a box is walked block by block where it holds blocks: one whose elements all stand in its lines, a link
	// or a word in bold, is text)
	const holdsBlocks = (el) => {
		for (let child = el.firstElementChild; child; child = child.nextElementSibling) {
			const { display } = win.getComputedStyle(child);
			if (display !== 'none' && !/^inline/.test(display)) return true;
		}
		return false;
	};
	const walk = (parent, repeat) => {
		for (let el = parent.firstElementChild; el; el = el.nextElementSibling) {
			const cs = win.getComputedStyle(el);
			if (cs.display === 'none' || cs.position === 'absolute' || cs.position === 'fixed' || cs.float !== 'none') continue;
			const r = el.getBoundingClientRect();
			if (!r.height) continue;
			if (cs.breakBefore === 'page') {
				// (a break that is told parts a heading from what follows it)
				keep = null;
				keptHead = 0;
				if ((r.top / scale - top + moved) % sheet > 1) moved += nextSheet(r.top / scale - top + moved) - (r.top / scale - top + moved);
			}
			let y0 = r.top / scale - top + moved;
			let y1 = r.bottom / scale - top + moved;
			const push = (px) => {
				moved += px;
				y0 += px;
				y1 += px;
			};
			// A heading left on the sheet before the block it must stay with (the edge fell in the space between
			// them) goes along: the foot of its sheet stays empty.
			if (keep !== null && sheetOf(keep) < sheetOf(y0)) {
				const foot = nextSheet(keep) - keep;
				keep += foot;
				push(foot);
			}
			// A table's row that starts right at a sheet's head stands under the heading row said again.
			if (repeat && atHead(y0) && !(parent.tagName === 'TABLE' && (el.tagName === 'THEAD' || el.tagName === 'CAPTION'))) push(repeat);
			// (a block that stays whole and fits a sheet by itself, not with its heading, leaves the heading behind)
			const start = keep !== null && !(avoids(cs.breakInside) && y1 - keep > sheet && y1 - y0 <= sheet) ? keep : y0;
			// (the heading row that goes over with its first row is itself the head of the next sheet)
			const again = start < y0 ? Math.max(0, repeat - keptHead) : repeat;
			const columns = cs.columnCount !== 'auto' && cs.columnCount !== '1';
			const isBox = () => FLOWS.test(cs.display) && !columns && !/^(P|PRE|SUMMARY)$/.test(el.tagName) && holdsBlocks(el);
			if (sheetOf(y0) !== sheetOf(y1 - 1)) {
				if (avoids(cs.breakInside) && y1 - start <= sheet) {
					moved += nextSheet(start) - start + again;
					keep = null;
					keptHead = 0;
					continue;
				}
				if (isBox()) {
					const head = el.tagName === 'TABLE' && el.tHead ? el.tHead.getBoundingClientRect().height / scale : 0;
					walk(el, repeat + head);
					keep = null;
					keptHead = 0;
					continue;
				}
				if (el.tagName === 'P' || el.tagName === 'LI') {
					const lead = Number.parseFloat(cs.lineHeight) || Number.parseFloat(cs.fontSize) * 1.5;
					const count = Math.max(1, Math.round((y1 - y0) / lead));
					let fit = Math.floor((nextSheet(y0) - y0) / lead);
					if (count - fit < 2) fit = count - 2;
					if (fit < 2) moved += nextSheet(start) - start + again;
					else moved += nextSheet(y0) - y0 - fit * lead + repeat;
					keep = null;
					keptHead = 0;
					continue;
				}
				moved += repeat; // it runs over the edge and is cut there
			} else if (typeof el.querySelector === 'function' && el.querySelector(HEADINGS) && isBox()) {
				// (A box that stands on one sheet and holds a heading is walked all the same: a heading may be told
				// to open a sheet, as every main section is with "each section on a new sheet".)
				walk(el, repeat);
				keep = null;
				keptHead = 0;
				continue;
			}
			keep = avoids(cs.breakAfter) ? start : null;
			keptHead = keep !== null && el.tagName === 'THEAD' ? y1 - y0 : 0;
		}
	};
	walk(article, 0);
	return Math.max(1, Math.ceil((bottom - top + moved - 1) / sheet));
}
