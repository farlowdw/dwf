/**
 * measure/above.js: what a look into a layout need not read.
 *
 * Two readers ask where the ink of a sheet ends: the look for holes (holes.js > lookAt: the lowest line of
 * every column) and the rules a sheet cuts (breaks.js > ruleEnds: the last line of every piece of a box).
 * Both read each text of what they were asked about, one range a text. On a long page that was most of a
 * count: a listing of 300 lines that a sheet cuts has 3000 texts, and every look read them all to learn
 * where two of its lines end (by profile, a page of 76 sheets with everything open: 1.0 s of 3.0 s in the
 * looks for holes, 0.5 s in the rules).
 *
 * A box that stands whole ABOVE what is already known to be drawn lower in its column has nothing to say:
 * what is in it ends no lower than the box does. So the readers go through a box's children last first, the
 * lowest lines of a column come first, and every box before them in that column is passed over for the price
 * of its own boxes. What they learn is what reading everything gave, as long as a box holds what is in it:
 *
 *   holdsItsInk(ctx)   which boxes are trusted to: the blocks of a page by their tag (a paragraph, a list and
 *                      its items, a table and its parts, a heading, a division), a listing's line and a
 *                      displayed formula. Never a box set in a line of words: a formula in a line is taller
 *                      than the box of the words around it. A block's own box holds the lines it sets.
 *   standsAbove(...)   the box is passed over only where each of its pieces stands in one column, ends EDGE
 *                      above the foot known there, and nothing sticks out of it: what hangs out under a box (a
 *                      part that floats, a part moved out of its place) or beside it shows in its scroll
 *                      sizes, and such a box is read as before.
 *
 * WHAT A BOX'S SIZES DO NOT SAY, and who says it instead. The scroll sizes tell what hangs out of a box below it
 * and at its far side, of the parts the box itself places. They say nothing of a part drawn before its near
 * side (words moved left by an offset, a note pulled into the margin: far enough, and it stands in the column
 * before), of a part placed from a box further out (a mark set by position at the foot of a card: the block it
 * is written in has no size for it), nor of what a drawing lets out of its own box. So a box that holds such a
 * part is not trusted at all:
 *
 *   inkLeaves(tag, cs) what the walk of a page's boxes notes of one box by its style (paginate.js > unclipLook
 *                      has every box's style in hand, and looks again only at what the ledger changed): 'out'
 *                      where the box is placed by position, moved or pulled to a side, or transformed; 'line'
 *                      where a block's tag is set in a line of words, which holds nothing taller than its words;
 *   looseOf(notes)     the boxes not to trust, from those notes: every box around one that is 'out', and a
 *                      'line' box itself. The layout hands the set to its readers (api.loose), who give it to
 *                      holdsItsInk(). The 'out' box itself keeps its trust: its own box says where it stands.
 *   drawingClips(...)  a drawing that clips what it draws is taken by its own box, and nothing in it is read
 *                      (drawingKeeps: the same of its style alone, displayed or not, for the walk's note);
 *                      one that does not is noted 'out' by the walk, and read.
 *   notDisplayed(...)  a box that is not displayed is passed over with everything in it, by the walk (which
 *                      notes nothing in it) and by the readers: nothing there is on paper.
 *
 * What is NOT noted, because a box's sizes do say it or it cannot matter: a part moved down (an offset, a float
 * that hangs under its paragraph: the scroll sizes grow), and a part moved up (it ends higher than it stood, and
 * the readers ask for the lowest line of a column). A move to a side is noted whichever side it is: which one is
 * the near side hangs on the direction of each box around the part (in a text written right to left it is the
 * right, and words moved right there stood in the next column unseen, on a made-up page). The rule goes by style
 * alone, since the walk is made before the columns are: a part with a margin below nothing at a side is noted
 * although it may stay inside the box around it (a heading's own hanging number does). That costs the reading
 * of that box and never an answer.
 *
 * (Found by an independent check on made-up pages, where the readers that pass over lost ink that reading
 * everything had found: a sheet was told emptier than it was, a rule ended above the last line beside it. No page
 * of the sites had such a part then.)
 *
 * A page that stays wider than its sheets (api.cut) is read whole, as it always was: there what sticks out
 * of one column draws in the next.
 *
 * Imports nothing of the measure: both readers stand on it.
 *
 * HOW TO CHANGE IT
 *   Which boxes are trusted to hold what is in them: BLOCKS and the spans named in holdsItsInk(). How far above
 *   the known foot a box must end to be passed over: EDGE. A new way for ink to leave its box must show in
 *   standsAbove() (the box's scroll sizes) or in inkLeaves() (the part's own style), or the box must come off
 *   the trusted ones. The proof that the readers still learn what reading everything gives is a sweep with both
 *   side by side: the lab keeps a patch for it; in a test, read a staged column whole and compare (holes.js >
 *   lookAt, breaks.js > ruleEnds).
 */

/** A box is passed over only where it ends this far (px) above the foot known in its column: the type of a line reaches a little under the line's own box. */
export const EDGE = 16;

/** The values of `overflow` with which a drawing shows nothing outside its own box. */
const CLIPS = /^(hidden|clip|scroll)$/;

/**
 * True where a drawing (an svg) shows nothing outside its own box: it clips what it draws, which is the
 * browser's rule for a drawing unless the page says otherwise. The readers take such a drawing by its box and
 * do not read what is in it: the browser tells of a shape as if nothing clipped it. (A formula's stretched
 * brace is a path 400 em wide, clipped to the formula's width. Its box was told three to four sheets to the
 * left of where it is drawn, and a rule's reader took it for the last line of its dropdown on that sheet:
 * the rule ran on for 124 px beside blank paper, on the public window-functions page.) A drawing that lets its
 * ink out (overflow: visible) is read as everything else is. A drawing that is not displayed shows nothing at
 * all, whatever it would let out.
 */
export function drawingClips(win, svg) {
	if (!win || typeof win.getComputedStyle !== 'function') return false;
	const cs = win.getComputedStyle(svg);
	return cs.display === 'none' || (CLIPS.test(cs.overflowX) && CLIPS.test(cs.overflowY));
}

/**
 * True where a drawing's own style keeps what it draws inside its box, displayed or not: what the walk notes a
 * drawing by (paginate.js > drawingLook). A drawing is no box that a walk passes over and asks again, so one that
 * is not displayed now and would let its ink out is noted all the same: a rule that reaches it from another box
 * can display it, and nothing tells the walk when. (Asked with its display, such a drawing had no note when it
 * came into sight, and the readers took it by its box: 47 of 1,800 walks of made-up pages. No drawing of the
 * sites is hidden so.)
 */
export function drawingKeeps(win, svg) {
	if (!win || typeof win.getComputedStyle !== 'function') return false;
	const cs = win.getComputedStyle(svg);
	return CLIPS.test(cs.overflowX) && CLIPS.test(cs.overflowY);
}

/**
 * True for a box that is not displayed (display: none). It has no box, and nothing in it has one, whatever the
 * styles of what is in it say: a reader passes it over with everything in it. Asked of a box that has no box
 * of its own; one that has none because it is `display: contents` is not this, and what is in it draws.
 * (The readers went through such a box text by text, each text a range that came back empty: the panels of a
 * set of tabs that are not shown, on a page of exercises with 546 such boxes, were most of every look for
 * holes once the set itself was no longer passed over whole.)
 */
export function notDisplayed(win, el) {
	if (!win || typeof win.getComputedStyle !== 'function') return false;
	return win.getComputedStyle(el).display === 'none';
}

/** The tags of the boxes that hold what is in them: the blocks a page is made of. */
const BLOCKS = new Set([
	'p', 'div', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'pre', 'blockquote', 'details', 'summary',
	'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption',
	'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'section', 'article', 'header', 'footer', 'aside', 'main', 'nav',
	'figure', 'figcaption', 'form', 'fieldset', 'address',
]);

/**
 * Says of an element whether its own box holds what is drawn in it: (el) => boolean. A block by its tag; of
 * the spans, a listing's line (its words are set in its own type) and a displayed formula. `loose`: the boxes
 * the page's own styles take that trust from (looseOf; null or nothing where there are none).
 */
export function holdsItsInk(ctx, loose = null) {
	const spans = `${ctx.sel.prism.line}, ${ctx.sel.katex.display}`;
	return (el) => {
		if (loose && loose.has(el)) return false;
		const tag = el.localName;
		if (BLOCKS.has(tag)) return true;
		return tag === 'span' && el.matches(spans);
	};
}

/** A style that is set to something: `none` and nothing are not. */
const set = (value) => Boolean(value) && value !== 'none';

/** A length below nothing ("-12px"). */
const below = (value) => typeof value === 'string' && value.charCodeAt(0) === 45;

/** An offset that moves a box: a length that is not nothing ("auto" and "0px" are none). */
const moves = (value) => {
	const px = Number.parseFloat(value);
	return px > 0 || px < 0;
};

/**
 * How a box's ink may leave the boxes that hold it, by its style (`cs`: its computed style; `tag`: its tag).
 * 'out': no box around it is trusted to hold it. It is placed from a box further out (absolutely, fixed, or
 * held in the window's view); moved to a side by an offset; transformed, by any of the four properties,
 * whichever way (which way is not asked: a turn swings ink to every side); or drawn out over a side by a
 * margin below nothing. 'line': a block's tag set in a line of words. null for every other box, which is
 * nearly every box of a page.
 */
export function inkLeaves(tag, cs) {
	const position = cs.position || 'static';
	if (position !== 'static') {
		if (position !== 'relative') return 'out';
		if (moves(cs.left) || moves(cs.right)) return 'out';
	}
	if (set(cs.transform) || set(cs.translate) || set(cs.rotate) || set(cs.scale)) return 'out';
	if (below(cs.marginLeft) || below(cs.marginRight)) return 'out';
	if (cs.display === 'inline' && BLOCKS.has(tag)) return 'line';
	return null;
}

/**
 * The boxes that are not trusted to hold what is in them, from what the walk noted (`notes`: [[box, 'out' |
 * 'line']]): every box around one that is 'out', up to the page's body, and a 'line' box itself. null where
 * there are none.
 */
export function looseOf(notes) {
	if (!notes || !notes.length) return null;
	const loose = new Set();
	const lines = [];
	for (const [box, how] of notes) {
		if (how === 'line') {
			lines.push(box);
			continue;
		}
		// (A box around it that is in the list already has every box around itself in it too: so far the list holds
		// only what a way up to the body put there. A 'line' box is in it by itself, with the boxes around it
		// trusted, so those come last: put in as they were met, one of them ended the way up of a part that stands
		// in it, and the readers passed that part's ink over. Seen on made-up pages only: a part moved out of a
		// block's tag that is set in a line.)
		for (let up = box.parentElement; up && !loose.has(up); up = up.parentElement) loose.add(up);
	}
	for (const box of lines) loose.add(box);
	return loose.size ? loose : null;
}

/**
 * True where nothing in `el` can be drawn as low as what is known already. `rects`: the element's own boxes
 * (getClientRects); `room(rect)`: how far under the rect's foot the foot known in its column stands, in px
 * (NaN where the rect does not stand in one column; Infinity for a column nobody asks about). A box with no
 * box of its own is never passed over: what is in it may draw all the same.
 */
export function standsAbove(el, rects, room) {
	if (!rects.length) return false;
	let least = Infinity;
	for (let at = 0; at < rects.length; at += 1) {
		const under = room(rects[at]);
		if (!(under >= EDGE)) return false;
		if (under < least) least = under;
	}
	// (what hangs out under the box, and what sticks out beside it, the box does not hold)
	const hang = el.scrollHeight - el.clientHeight;
	if (hang > 0 && !(least >= EDGE + hang)) return false;
	return !(el.scrollWidth - el.clientWidth > 1);
}
