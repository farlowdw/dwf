/**
 * qr/address.js: the code that leads to an address, as the edition prints it: its level of error correction, its
 * size on paper, and whether the site's mark sits in its middle. Every code of the edition is asked for here (the
 * title block's in furniture/title.js, the cards' in forms/frame.js), so that one rule holds for all of them. encode.js
 * makes the modules, draw.js the picture, mark.js the mark. It builds a detached element and touches no page. Tests:
 * ../__tests__/qr-address.test.mjs and, for the numbers, ../__tests__/qr-sizes.test.mjs.
 *
 *   codeTo(ctx, address, place, label) -> { svg, inches, level, version, marked, why }, or null: the reader switched
 *                                         the codes off, or the place has no room for one that reads
 *   planOf(ctx, address, place)        -> the same without the picture (for a form's facts)
 *     place   what the code stands in: { least, most, plain, room, beside, above }, its lengths in inches.
 *               least    the side of the box the page keeps for a code, at the least
 *               most     the widest code it takes
 *               plain    the levels of a code without the mark, the one that forgives most first
 *               room     the clear paper over the box and under it, that much each, which a code may be drawn over
 *                        (THE ROOM OF A CODE); left out, a code is as large as its box
 *               beside   the same at the right of the box; left out, the code ends with its box there
 *               above    clear paper over all that, for a code that needs more; left out, there is none
 *     inches  the side of the code's box, for the stylesheet
 *     why     for a code that is plain on a site with a mark: the reason, for the diagnostics; else null.
 *
 * THE RULE
 *   1. No module is printed narrower than MODULE_IN. Read back from real PDFs after a phone camera's moderate damage,
 *      codes read from 2.85 pixels a module at 150 dots per inch, and half of the smaller ones did not, whatever
 *      their level. So a code's printed size follows its version, and that follows the length of the address
 *      (inchesFor). It is reckoned on the dark sheet's plate, whose quiet zone is the wider one.
 *   2. With the mark a code stands at a level that reads with its middle covered (MARKED_LEVELS): H, or Q where H
 *      would need a larger box. Q holds about a third more than H in the same modules, so for a long address its code
 *      is a version or two lower and its card as much shorter. In a box of one size H is the better one on paper that
 *      is worn or stained: with a spot over an eighth of the code H was read 94 times in 100 and Q 60 times. Q, whose
 *      modules are wider there, is the better one in a coarse picture only (qr-sizes.test.mjs has the counts). The mark
 *      costs either of them half of what it can correct at the most (encode.js, MARK_BUDGET), so what is left is more
 *      than a plain code at level L has.
 *   3. An address too long for that is printed without the mark, at a level of its place's. One too long for that as
 *      well has no code: its address stands beside it in words.
 *
 * THE ROOM OF A CODE
 *   A card must not grow with its code: on a page of thirty cards, a tenth of an inch each was two sheets more, and
 *   moved what stood at the foot of every sheet after it. A code needs clear modules around it, and a card has them
 *   already, in its own padding. So the page keeps a box of `least` for the code, the code is drawn over that box's
 *   edges into the clear room around it, and the box itself grows only for a code that the room cannot hold.
 *   What a code with the mark fills is the square at the end of its card: the box with `room` over and under it.
 *     on the white sheet   the code and CLEAR_ON_PAPER modules around it take the whole square, up to the card's
 *                          border. That is a pale hairline, which no reader took for ink, with more white beyond it.
 *     on the dark sheet    the plate, which brings four clear modules, takes the square but for RIM_IN of the card on
 *                          every side.
 *   Where a place has clear paper over that square too (above: at the right of the line that says how many of a grid's
 *   rows are printed), a code too large for the square stands on the square's foot and rises out of it, before the box
 *   grows.
 *   The modules are as wide as the square allows, and the narrowest, those of the dark sheet, never under MODULE_IN.
 *   The box is the same in both tones: a change of tone must move nothing on the page (the count takes the layout of
 *   the other tone over: measure/settle.js, PAINT_ONLY). A plain code that its box holds stays as large as that box.
 *
 * HOW TO CHANGE IT
 *   A new number here is proven by reading back real PDFs. How large a
 *   card's code may be, and the room it has: CODE_PLACE in forms/frame.js and the places after it, which follow the
 *   paddings in the stylesheet (_paper-forms.scss); the title block's: furniture/title.js. The size of the box is
 *   written into the picture, for the page is measured before any style rule applies, and each place's rule in the
 *   stylesheet follows it (_paper-forms.scss, _furniture.scss). To print every marked code at level H: MARKED_LEVELS
 *   without its 'Q'. (Of 71 cards on nine pages of the main site 56 then need a box larger than 0.86in, up to 1.09in,
 *   where 14 do now, up to 0.94in; and an address of more than 119 bytes has no code with the mark.)
 */

import { QUIET_ON_PAPER, QUIET_ON_PLATE, drawElement } from './draw.js';
import { encode, versionFor } from './encode.js';
import { markOf } from './mark.js';

/** The least width of a module on paper, in inches: 2.85 pixels at 150 dots per inch (see THE RULE). */
export const MODULE_IN = 2.85 / 150;

/** What a dark card shows of itself around the plate of a code that fills its end, in inches: 1.7pt. */
const RIM_IN = 1.7 / 72;

/**
 * The clear modules between a code and the border of a card on the white sheet, where the code fills the card's end. (With
 * four the modules are narrower: at 150 dots per inch, after a phone camera's moderate damage, an older reader missed 54
 * codes of 960, with three 11 and with two 9; the system's own reader missed 1 to 5 whatever their number.)
 */
const CLEAR_ON_PAPER = 3;

/** The levels a code with the mark may stand at, the one that forgives most first. */
export const MARKED_LEVELS = Object.freeze(['H', 'Q']);

/** Where the modules of the page view's codes are kept: by level and address (a choice in the options step draws every code again). */
const MATRICES_KEY = 'qr:matrices';

/** The modules across a code of a version. */
const modulesOf = (version) => 4 * version + 17;

/**
 * The printed size a version needs, in inches, to the next hundredth: its modules and the plate's quiet zone, each
 * MODULE_IN wide. `over` is what of that is drawn over the edges of the code's box, both sides together: the box needs
 * that much less.
 */
export function inchesFor(version, over = 0) {
	return Math.ceil(((modulesOf(version) + 2 * QUIET_ON_PLATE) * MODULE_IN - over) * 100 - 1e-6) / 100;
}

/** What the code to an address will be in a place, or null when it has room for none (see THE RULE). */
export function planOf(ctx, address, { least, most, plain, room = 0, above = 0 }) {
	const over = room > 0 ? 2 * (room - RIM_IN) + above : 0;
	const smallest = (levels) => levels.reduce((best, level) => {
		const version = versionFor(address, level);
		if (version === null || inchesFor(version) > most) return best;
		const inches = Math.max(least, inchesFor(version, over));
		return best === null || inches < best.inches ? { level, version, inches } : best;
	}, null);
	const mark = markOf(ctx) !== null;
	const marked = mark ? smallest(MARKED_LEVELS) : null;
	if (marked) return { ...marked, marked: true, why: null };
	const bare = smallest(plain);
	return bare && { ...bare, marked: false, why: mark ? `the address is too long for the mark (${new TextEncoder().encode(address).length} bytes)` : null };
}

/** How a planned code is drawn over the edges of its box (draw.js, `over`), or null when it fills the box (see THE ROOM OF A CODE). */
function overOf({ version, inches, marked }, { least, room = 0, beside = 0 }, dark) {
	if (room === 0 || (!marked && inchesFor(version) <= least)) return null;
	const modules = modulesOf(version);
	// The square at the card's end; or a larger one on the same foot, for a code that has clear paper over it (planOf() reckoned with it).
	const own = inches + 2 * room;
	const square = Math.max(own, (modules + 2 * QUIET_ON_PLATE) * MODULE_IN + 2 * RIM_IN);
	const up = (square - own) / 2;
	const wide = dark ? square - 2 * RIM_IN : (square * (modules + 2 * QUIET_ON_PAPER)) / (modules + 2 * CLEAR_ON_PAPER);
	// The middle of the square, whose right side is the card's edge; or, with no room there, the code ends with its box.
	const right = beside > 0 ? beside - room - up : (inches - wide) / 2;
	return { across: wide / inches, right: right / inches, up: up / inches };
}

/** The modules of the code to an address at a level, made once per page view. */
function matrixOf(ctx, address, level) {
	if (!ctx.cache.has(MATRICES_KEY)) ctx.cache.set(MATRICES_KEY, new Map());
	const made = ctx.cache.get(MATRICES_KEY);
	const key = `${level} ${address}`;
	if (!made.has(key)) made.set(key, encode(address, level));
	return made.get(key);
}

/** The code to an address, drawn for a place in this edition's tone, or null (see the header). */
export function codeTo(ctx, address, place, label) {
	const plan = ctx.options.qr === 'off' ? null : planOf(ctx, address, place);
	if (!plan) return null;
	const dark = ctx.options.tone === 'dark';
	const svg = drawElement(ctx.doc, {
		matrix: matrixOf(ctx, address, plan.level),
		size: `${plan.inches}in`,
		over: overOf(plan, place, dark),
		plate: dark,
		mark: plan.marked ? { href: markOf(ctx) } : null,
		label,
	});
	const tally = ctx.facts.codes || { codes: 0, marked: 0 };
	ctx.facts.codes = { codes: tally.codes + 1, marked: tally.marked + (plan.marked ? 1 : 0) };
	return { svg, ...plan };
}
