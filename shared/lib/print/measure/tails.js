/**
 * measure/tails.js: the last lines of a listing that a sheet cuts. fit/code.js keeps six lines of text together
 * at a listing's end (data-pe-hold): a sheet that has room for all but one of them ends before the six, five
 * rows above its foot. With lines that wrap and blank lines between them it was ten rows, a sixth of the sheet,
 * and the rest of a marked block opened the next one. Where a sheet ends so, WHITE_ROWS rows or more above its
 * foot, one of the places the rule calls soft is opened (data-pe-hold="soft": three lines at the least go over,
 * two of them with words, and nothing the blank lines close is opened): the lines up to it come back under the
 * cut, and the listing goes on with the rest. __tests__/listing-tails.test.mjs covers it.
 *
 * WHAT IS READ. Of each listing that has a soft place: its tail (the lines that hold on to one another through
 * to a soft line, from the first of them) and the line before it. Where the tail opens a sheet and the line
 * before it ends the sheet before, the white is what is left of that sheet under the line, less what the boxes
 * around the listing draw at a foot they go on from (closedBelow: a card of the notes is closed on every sheet).
 * The soft lines of the tail that would stand in that white (their foot from the tail's top, and the space above
 * the tail's first line, which the head of a sheet had dropped) are the places that may open: the last of them
 * is taken, so that as many lines come back as find room.
 *
 * WHEN. After the holes are closed (a repair moves the cuts) and before the sheets are numbered (the cut rules and
 * the frames are then read where the cuts stay). One layout a listing: the look that confirms a place finds the
 * next one. A place the browser does not take (the lines did not come back, or the page is a sheet longer) is
 * closed again. Nothing is asked of a page without a soft place.
 *
 * THE CONTRACT
 *   releaseTails(ctx, measureOnce) -> { released, tried }
 *   - `measureOnce(why, read)` is settle.js's measure; null where a layout failed, and the step ends as it stands.
 *   - Every change goes through ctx.ledger: data-pe-hold off one line of a listing.
 *   - Where something was tried the log has the step 'tails': { released: [{ el, sheet, white, lines }], closed }
 *     (`sheet`: the one that ended early; `white`: px under its last line; `lines`: how many came back; `closed`:
 *     places that were opened in vain).
 *
 * HOW TO CHANGE IT
 *   What may open at all is fit/code.js's to say (cutPlan: ENDS_LEAST, TAIL_WORDS). Here: how much white is worth
 *   a layout (WHITE_ROWS), and how many listings one asking tries (TAILS_MOST).
 */

/** The mark of a line no cut may fall after, and the value of one that may open (fit/code.js > markListing). */
export const HOLD = 'data-pe-hold';
const SOFT = 'soft';
/** The value of one that is open in a listing taller than a sheet (fit/code.js > cutPlan; measure/boxes.js opens it). */
export const HEAD = 'head';
/** A line that is no line on paper (fit/directives.js, and the blank lines fit/code.js takes out). */
const HIDDEN = 'data-pe-hide';
/** A sheet that ends this many rows of code or more above its foot is worth a layout. */
export const WHITE_ROWS = 3;
/** Px a line may not come nearer to the foot than: what rounding moves a row by. */
const SLACK = 1;
/** Listings one asking tries at the most: each costs a layout. */
export const TAILS_MOST = 12;

/** An element's first and last box, or null where it has none. */
function boxes(el) {
	const rects = el.getClientRects();
	return rects.length > 0 ? [rects[0], rects[rects.length - 1]] : null;
}

/**
 * What the boxes around a listing draw at the foot of a sheet they go on from, in px: their padding and rule
 * below, where they have them on every piece (box-decoration-break: clone). Room the lines cannot have: without
 * it a place in a card is opened, the lines stay where they are, and two layouts are spent. Read inside a layout.
 */
function closedBelow(ctx, listing) {
	const px = (value) => Math.max(0, Number.parseFloat(value) || 0);
	let sum = 0;
	for (let up = listing.parentElement; up && up !== ctx.text; up = up.parentElement) {
		const cs = ctx.win.getComputedStyle(up);
		if (cs.boxDecorationBreak === 'clone' || cs.webkitBoxDecorationBreak === 'clone') sum += px(cs.paddingBottom) + px(cs.borderBottomWidth);
	}
	return sum;
}

/**
 * Inside a layout: the place of this listing that may open, { listing, line, next, col, white, lines }, or null.
 * `line` is the soft line the cut may fall after, `next` the line that then opens the next sheet, `col` the
 * sheet that ended early (from 0), `white` what is free under its last line, `lines` how many come back.
 */
function tailOf(ctx, api, listing, top) {
	const lines = Array.from(listing.querySelectorAll(ctx.sel.prism.line)).filter((line) => !line.hasAttribute(HIDDEN));
	let tried = -1; // the last line of a tail that was looked at
	for (let soft = 0; soft < lines.length - 1; soft += 1) {
		if (soft <= tried || lines[soft].getAttribute(HOLD) !== SOFT) continue;
		// The tail this soft line is part of: back over the lines that hold on to the next one.
		let head = soft;
		while (head > 0 && lines[head - 1].hasAttribute(HOLD)) head -= 1;
		let last = soft;
		while (last < lines.length - 1 && lines[last].hasAttribute(HOLD)) last += 1;
		tried = last;
		if (head === 0) continue; // held from the listing's first line on: no line ends a sheet before it
		const before = boxes(lines[head - 1]);
		const opens = boxes(lines[head]);
		if (!before || !opens) continue;
		const col = api.colOfX(before[1].left);
		if (api.colOfX(opens[0].left) !== col + 1) continue; // no sheet ends right before the tail
		const under = top + api.H - before[1].bottom;
		const style = ctx.win.getComputedStyle(lines[head]);
		const row = Number.parseFloat(style.lineHeight) || opens[0].height;
		// (the cheap look first: most cuts stand at their sheet's foot)
		if (!(row > 0) || under < WHITE_ROWS * row) continue;
		const white = under - closedBelow(ctx, listing);
		if (white < WHITE_ROWS * row) continue;
		const above = Number.parseFloat(style.marginTop) || 0;
		let open = -1;
		for (let at = head; at < last; at += 1) {
			const box = boxes(lines[at]);
			if (!box || api.colOfX(box[1].left) !== col + 1 || box[1].bottom - opens[0].top + above > white - SLACK) break;
			if (lines[at].getAttribute(HOLD) === SOFT) open = at;
		}
		if (open >= 0) return { listing, line: lines[open], next: lines[open + 1], col, white: Math.round(white), lines: open - head + 1 };
	}
	return null;
}

/** Inside a layout: the first listing, in the page's order, that has a place to open and was not tried yet. */
function lookAt(ctx, api, done) {
	const top = ctx.doc.body.getBoundingClientRect().top;
	const seen = new Set();
	for (const soft of ctx.text.querySelectorAll(`[${HOLD}="${SOFT}"]`)) {
		const listing = soft.closest(ctx.sel.docusaurus.codeBlock);
		if (!listing || seen.has(listing)) continue;
		seen.add(listing);
		if (done.has(listing)) continue;
		const tail = tailOf(ctx, api, listing, top);
		if (tail) return tail;
	}
	return null;
}

/** Opens the soft place of each listing whose last lines made a sheet end early (see the header). */
export function releaseTails(ctx, measureOnce) {
	const { ledger, text, log } = ctx;
	if (!text || !text.querySelector(`[${HOLD}="${SOFT}"]`)) return { released: 0, tried: 0 };
	const done = new Set();
	const told = [];
	let closed = 0;
	let found = null;
	let before = measureOnce('tails', (api) => {
		found = lookAt(ctx, api, done);
	});
	while (before && found && done.size < TAILS_MOST) {
		const tail = found;
		done.add(tail.listing);
		const mark = ledger.mark();
		ledger.attr(tail.line, HOLD, null);
		let stays = false;
		found = null;
		const sheets = before.sheets;
		const after = measureOnce('tails', (api) => {
			const back = boxes(tail.line);
			const over = boxes(tail.next);
			stays = api.sheets <= sheets && Boolean(back && over) && api.colOfX(back[1].left) === tail.col && api.colOfX(over[0].left) === tail.col + 1;
			if (stays) found = lookAt(ctx, api, done);
		});
		if (after && stays) {
			told.push({ el: log.el(tail.listing), sheet: tail.col + 1, white: tail.white, lines: tail.lines });
			before = after;
			continue;
		}
		ledger.rollback(mark);
		closed += 1;
		if (!after) break;
		before = measureOnce('tails', (api) => {
			found = lookAt(ctx, api, done);
		});
	}
	if (told.length > 0 || closed > 0) log.step('tails', 0, { released: told, closed });
	return { released: told.length, tried: done.size };
}
