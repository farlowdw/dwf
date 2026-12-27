/**
 * fit/columns.js: how a table shares the sheet's width among its columns, where the browser shares it badly, and how
 * wide it is beside the tables around it.
 * The browser gives every column the least it can be set in, and hands out the rest by how much wider each would
 * like to be; it does not count lines. Beside one long name of code a column of prose is left with 77px (a table
 * 984px high that takes 551 once the name may be cut), and beside a long column of prose the names in the first one
 * are cut at their hyphens, or a label of two words stands on two lines. Here the widths are chosen by what they
 * cost in lines, read off the page as it is set.
 * And it sets each table by itself, as wide as what that one holds: the 237 records of /docs/references/postgresql
 * (the syntax of a function, what it does, an example), one under the other, ended at 100 different places, one in
 * eight no more than 8px from the end of the last. Tables of one shape that follow each other share their widths here,
 * column by column, as in a well-made book, and a table that comes near the sheet's width is given all of it.
 * __tests__/columns.test.mjs.
 *
 * THE CONTRACT
 *   tableColumns   a piece for the registry (id 'columns', in FURNITURE, order 33): after fit/tables.js has set a
 *                  wide table's type and the links in its cells have their numbers (a section's: furniture/
 *                  numbering.js; a note's: furniture/links.js), and before measure/rows.js and measure/boxes.js read
 *                  heights. A table whose widths it sets gets data-pe-widths and, first in it, a <colgroup
 *                  class="pe-widths"> with each column's share (--pe-col), and --pe-table-width where it is to be
 *                  narrower than the sheet; a <wbr class="pe-joint"> stands where a name too wide for its column may be
 *                  cut. The stylesheet does the rest (css/print/_tables.scss), and leaves a landscape sheet to the
 *                  browser: the widths were not chosen for it.
 *   readCell(ctx, cell, set)   what a cell holds, as lines of runs
 *   fill(cell, room)           how many lines a cell takes in so many px, and what is cut
 *   chooseWidths({ rows, now, pads, low, gain })   the widths, from what the cells hold: a plain function
 *
 * WHICH TABLES
 *   Only a plain grid of running text: no cell over several columns or rows, no picture, listing or display formula, no
 *   width an author set. Of those:
 *   A family (familiesOf): tables with none of another shape between them, that have as many columns under the same
 *   heading row (or, as a record has none, a first label of the same name), the same type and the same place on the
 *   sheet. 524 of the 711 tables of the five sites stand in 23 such families, 474 of them in the ten of one reference
 *   page and its copy.
 *   A table that fills the sheet and could gain, told without looking into a cell: its rows are higher than their text
 *   would be on lines of the whole table's width, or a label in it may stand on two lines (couldGain). Of 705 tables on
 *   45 pages 203 fill their column, 199 are read cell by cell, and 30 get widths of their own: those take 768 lines
 *   for 874, 48 of their 62 broken labels stand on one line, and none is wider than its sheet.
 *   A table that nearly fills it (NEAR_FULL).
 *   A table to be filled in by hand (fit/tables.js marks it, data-pe-form).
 *
 * HOW THE WIDTHS ARE CHOSEN
 *   A table costs the lines of each row's tallest cell, and CUT_COST for a piece of code cut inside. Every column
 *   first gets what its lines need and no more, the rest goes to the one with the most text; then the one move of
 *   width between two columns that saves the most is made, again and again, until none saves anything. No column
 *   gets less than its longest word, and a short piece of code or a short formula is one (CODE_WHOLE, MATHS_WHOLE); only
 *   longer code may be cut, and that at its joints (a dot, a slash, an underscore) where it has any, and a word in a cell
 *   the edition lets break anywhere (fit/tables.js). The widths are kept only for a real gain (GAIN_LEAST, TRADE_LEAST),
 *   measured on the page, or where a label gets its one line and nothing is the higher for it.
 *   A family gets in each column what the widest of its tables asks for, and is as wide as that comes to. Where it comes
 *   to more than the sheet, the widths are those that one table of all their rows would get, and they are kept if that
 *   costs next to nothing (SHARE_MOST) against what each could have by itself: columns that stand still from table to
 *   table are worth a line in a hundred. No label is broken for them, nor a name in code cut: a table they would do that
 *   to stands by itself, and so does one whose long name would take more lines from the others than that. And a table
 *   they would pull apart leaves the family, with those like it (PULL_MOST).
 *   A table to be filled in is as wide as the sheet, and what its labels leave of that goes to the pen: an inch for each
 *   of its columns at the least, for which the labels take a line more where they must (forPen).
 *
 * WHAT IT COSTS
 *   Everything is read in the layout that is there, then everything is written, then one more layout tells the
 *   heights. With 242 tables 34ms the first time and 16 for every option after it, 12 of them that layout; with seven to
 *   26 of them 13 to 20, and 4. What was chosen is remembered for the page view (ctx.cache) under what the table
 *   looked like, so an option clicked that leaves the tables as they were costs the look and the layout.
 *
 * HOW TO CHANGE IT
 *   The limits are the constants below. What the browser breaks a line at: BREAK and readCell(). What makes two tables
 *   one of a kind: namesOf() and look(). Every table that was changed is logged as the step `fit:columns`, a family in
 *   one entry (tables: how many). A site switches this off with `forms: { columns: false }`.
 */

import { make } from '../forms/frame.js';
import { rangeOf } from '../measure/paginate.js';
import { isOurs } from '../page.js';
import { isKept, roomOf } from './tables.js';

/** The mark on a table whose columns were set here, and the class of what is put into it and into its code. */
export const WIDTHS_MARK = 'data-pe-widths';
const WIDTHS_CLASS = 'pe-widths';
const JOINT_CLASS = 'pe-joint';
/** The table's own width where it is less than the sheet's, for the stylesheet. */
const MEASURE = '--pe-table-width';
/** Set by fit/tables.js: on a cell that may break anywhere; on a table to be filled in by hand, the numbers of its columns for the pen. */
const BREAKS_MARK = 'data-pe-break';
const FORM_MARK = 'data-pe-form';

/** A link after which the stylesheet writes a number: its section's (furniture/numbering.js), its note's (furniture/links.js). */
const NUMBERED = '[data-pe-sec], [data-pe-ref]';

/** Where the widths chosen before are kept in ctx.cache: table -> (what it looked like -> what was chosen). */
const CHOSEN = 'columns:chosen';

/** A table fills its column when it is no more than this narrower, in px. */
const FULL_SLACK = 2;
/**
 * A table that takes this share of its column or more is given all of it. The lines of a text set flush left end
 * anywhere in the last tenth of the measure: a table whose rules end there reads as one that missed the edge.
 */
const NEAR_FULL = 0.9;

/**
 * The least a column for the pen gets, in px: an inch, or, where a sheet has not that for many of them, half of what each
 * column would have in even parts. And less than this none is given: the height of a row to write in, a square to tick.
 */
const PEN_LEAST = 96;
const PEN_TIGHT = 28;

/** Tables with more columns or cells than this are left alone: the time grows with both. */
const COLUMNS_MOST = 10;
const CELLS_MOST = 800;

/** What a table must not hold: what has a size of its own, what is fitted in another way, an author's widths. */
const NOT_PLAIN = [
	'img', 'picture', 'video', 'audio', 'canvas', 'iframe', 'object', 'embed', 'input', 'button', 'select', 'textarea',
	'pre', 'table', 'colgroup', 'col', '[width]',
].join(', ');

/**
 * The mean width of a letter of running text, spaces included, in em (0.45 to 0.47 on the sites): the low end, so
 * that no table that could gain is passed over.
 */
const LETTER_EM = 0.45;
/** And of a wide one (capitals, bold): what is no wider than its column by this measure stands on one line. */
const WIDE_EM = 0.62;
/** The width of a space in running text, in em; in code, set in one width, it is a letter's. */
const SPACE_EM = 0.25;

/** A piece of code longer than this many letters (of CODE_EM each) may be cut, where that gives others their room. */
const CODE_LEAST = 16;
const CODE_EM = 0.53;
/**
 * But not one of up to this many letters, spaces and all, nor a formula of up to this many signs: once the widths are set
 * fit/line-ends.js holds each of these on one line (its CODE_SHORT and MATHS_SHORT), and in a column made for a part of it
 * it stuck out and was divided after all. The test sees that the numbers are the same.
 */
export const CODE_WHOLE = 24;
export const MATHS_WHOLE = 20;

/**
 * What things cost, in lines. A cut inside a piece of code: anywhere (the reader cannot tell it from the end of a
 * word), and at a hyphen or another joint (he sees that it goes on, not whether the hyphen is the name's own). And a
 * further line in a cell that is not its row's tallest, which adds no height but reads worse: little in running text,
 * more in a label (one line of text, of no more than LABEL_MOST of the table's width).
 */
const CUT_COST = 2;
const JOINT_COST = 1;
const LINE_COST = 0.05;
const LABEL_COST = 0.3;
const LABEL_MOST = 0.25;

/**
 * Width is moved in steps of this many px, at most this many times; and where no such step saves anything, in small
 * ones: what lets a name stand whole and takes no line from the text beside it is often a matter of one px or two.
 */
const STEP = 4;
const SMALL_STEP = 1;
const MOVES_MOST = 40;

/**
 * What has to be gained, as a share of the table's height (in lines, and the cuts in its code): where no cell is the
 * worse for it, and where some take more lines so that others take fewer. (Of 51 tables with something to gain, those
 * with such a trade under 7% read no better for it; the next one, at 8.4%, clearly did.)
 */
const GAIN_LEAST = 0.03;
const TRADE_LEAST = 0.07;
/**
 * What tables may give for the widths they share, as a share of their height: a line in a hundred, against what each
 * could have by itself. And no more cells than this are read for it: the time grows with them (these take 15 to 35ms;
 * the largest family of the five sites has 532).
 */
const SHARE_MOST = 0.01;
const SHARED_MOST = 1200;
/**
 * And how much wider than a table's own words need it a column may get by them, as a share of the sheet's width: a list
 * of five short names and their prices, in one family with a list of long names pages after it, had each price half a
 * sheet from what it is the price of. (The most on the five sites is 169px of 663, a quarter.)
 */
const PULL_MOST = 1 / 3;

/**
 * Rounding in the sum of a line's runs, in px, and in a width that is written; the room a column keeps over what its
 * lines need, in px (the space a line was broken at is a guess); and how much of its room a line of several is reckoned
 * to hold, as a word's own width is only its share of its text: a cell that would fit with every line full to the last
 * px is one line longer.
 */
const SLACK = 0.1;
const HAIR = 0.05;
const SPARE = 1;
const FULL_LINE = 0.985;
/** Half a line: heights that differ by less are the same (a row of several kinds of type is not a whole number of lines). */
const HALF = 0.5;

/** What starts a line of its own in a cell, and what sets its text in. */
const BLOCK = /^(address|blockquote|dd|details|div|dl|dt|figure|h[1-6]|hr|li|ol|p|section|ul)$/;
const LIST = /^(ol|ul)$/;

/** A word: what stands between the white space a line may be broken at (a no-break space is none). */
const WORD = /[^ \t\n\r\f]+/g;
/**
 * Where the browser itself breaks a line inside a word (Chrome was asked, one pair of characters after the other):
 * after a hyphen, a dash, a "?" or an ellipsis, unless a closing mark follows; before a long dash; and between a
 * closing or a separating mark and an opening one.
 */
const BREAK = /[-\u2010\u2013\u2014?\u2026](?=[\p{L}\p{N}(<[{#%&*+=>@\\^_~-])|[^\p{L}\p{N}$(/<@[^_`{'"](?=[(<[{])|[^([{'"](?=\u2014)/gu;
/**
 * Where a name in code may be cut so that it can still be read: after a dot, a slash, an underscore and the like and
 * before a "<"; and in a part of it that is still longer than CODE_LEAST letters, before a capital.
 */
const JOINT = /(?:[._/\\>:=,;)\]}|&?+@]|[\p{L}\p{N}](?=<))(?=[\p{L}\p{N}<({["'$])/gu;
const HUMP = /[\p{Ll}\p{N}](?=\p{Lu})/gu;

/** No line is broken after an opening mark or before a closing one, also where something drawn stands beside it. */
const OPENS = /[([{<\u00ab\u201c\u2018"'/]$/;
const CLOSES = /^[)\]}>,.;:!?\u00bb\u201d\u2019"'/%]/;
/** What stands for something drawn (a formula, an icon) among the letters. */
const DRAWN = '\ufffc';

/** Where a text may be cut: the places right after each match of `pattern`, from its start. */
function placesOf(text, pattern) {
	return Array.from(text.matchAll(pattern), (match) => match.index + match[0].length);
}

/** True when a line may be broken between two texts that stand side by side. */
function partsAt(before, after) {
	const last = before.slice(-1);
	return placesOf(last + after.slice(0, 1), BREAK).includes(last.length);
}

/** The joints of a piece of code, none for one short enough to stand in any column. */
function jointsOf(text) {
	if (text.length <= CODE_LEAST) return [];
	const joints = placesOf(text, JOINT);
	const long = [...joints, text.length].flatMap((end, k) => {
		const from = k ? joints[k - 1] : 0;
		return end - from > CODE_LEAST ? placesOf(text.slice(from, end), HUMP).map((place) => from + place) : [];
	});
	return [...joints, ...long].sort((a, b) => a - b);
}

/** What a run of a long piece of code knows of its joints (readCell), or null: it starts at `from` in its text node. */
function piecesOf(node, from, text, letter) {
	const joints = jointsOf(text);
	if (joints.length === 0) return null;
	const parts = [...joints, text.length].map((end, k) => (end - (k ? joints[k - 1] : 0)) * letter);
	return { parts, node, at: joints.map((joint) => from + joint) };
}

/** True for a piece of code or a formula that is short enough to be held on one line, the formula with no line end of its own. */
function isWhole(ctx, piece) {
	const { katex } = ctx.sel;
	if (!piece.matches(katex.inline)) return piece.textContent.length <= CODE_WHOLE;
	const drawn = piece.querySelector(katex.html);
	return drawn !== null && drawn.textContent.replace(/[\s\u200b]/g, '').length <= MATHS_WHOLE && !drawn.querySelector(katex.newline);
}

/** Adds up a list of numbers. */
const sum = (list) => list.reduce((all, value) => all + value, 0);

/**
 * What a cell holds, as the browser sets it, read only: { lines, seen }. `lines` are the author's (a <br>, a
 * paragraph, a list item ends one), each { indent, runs, wide (what it takes where nothing breaks it, in px) };
 * `seen` is how many lines they take as they stand. No line is broken inside a run: { w (its width in px), gap (the
 * space before it), code (px of it that are code), goesOn (it goes on a piece of code begun before it), solid (px of
 * something drawn in it), and, for a long piece of code, parts (the widths between its joints) with node and at
 * (where the joints are); for a word of running text, node, from and to, and loose where it may be cut anywhere }. What
 * stays on one line with its spaces and all is one run too, with bond, a number: a line its author keeps whole (kept), a
 * short piece of code or a short formula (its parts: between those it is divided if it must be). `set` is { range, size,
 * leading, codePad }: a Range to measure with, the table's type size and leading, the space a piece of code has on each
 * side.
 *
 * Widths are read off the lines as they stand: a text node's boxes, added up, over its letters. A word's own
 * width is its share of that; the whole line's is exact but for the spaces it was broken at, which have no box.
 */
export function readCell(ctx, cell, { range, size, leading, codePad }) {
	const { katex } = ctx.sel;
	const { left } = cell.getBoundingClientRect();
	const loose = cell.hasAttribute(BREAKS_MARK);
	const lines = [];
	let line = null;
	let space = 0;
	let lead = 0;
	let tail = '';
	let piece = 0;
	let pieces = 0;
	let bond = 0;
	let bonds = 0;
	let kept = false;
	let seen = 0;
	let top = -Infinity;

	const close = () => {
		line = null;
		space = 0;
		tail = '';
		piece = 0;
	};
	/** A box of the text, or of something drawn: the next line when it stands lower than the last. */
	const seat = (box) => {
		if (box.top - top < leading / 2) return;
		top = box.top;
		seen += 1;
	};
	/**
	 * Puts a word, or a part of one, on the line: as a run of its own where the browser may break before it (`free`: it
	 * may), and not where both stand in one bond. What its author keeps on one line is cut nowhere, code or not.
	 */
	const put = (text, width, code, more, free = false) => {
		if (!line) {
			line = { indent: 0, runs: [] };
			lines.push(line);
		}
		const { runs } = line;
		const last = runs[runs.length - 1];
		const w = width + lead;
		const drawn = text === DRAWN;
		const held = bond > 0 && last !== undefined && last.bond === bond;
		const apart = !held && (free || !last || space > 0
			|| (drawn && !OPENS.test(tail)) || (tail === DRAWN && !CLOSES.test(text)) || partsAt(tail, text));
		const cut = code > 0 && !kept;
		if (apart) {
			runs.push({ w, gap: last ? space : 0, code: cut ? w : 0, goesOn: cut && code === piece && space === 0, solid: drawn ? w : 0, ...(kept ? { kept } : more) });
		} else {
			const wider = held ? space + w : w;
			if (held && !kept) Object.assign(last, { parts: [...(last.parts && !last.at ? last.parts : [last.w]), wider], at: null });
			else if (cut && more && more.parts) Object.assign(last, more);
			last.w += wider;
			if (cut) last.code += wider;
			if (drawn) last.solid = Math.max(last.solid, w);
		}
		if (bond) runs[runs.length - 1].bond = bond;
		lead = 0;
		space = 0;
		tail = drawn ? DRAWN : text.slice(-1);
		piece = code;
	};
	/** Makes the last run of the line wider, by what stands after its last letter. */
	const widen = (px) => {
		const last = line && line.runs[line.runs.length - 1];
		if (!last) return;
		last.w += px;
		if (piece && !kept) last.code += px;
	};
	const readText = (node, code, listed) => {
		const text = node.nodeValue;
		const words = Array.from(text.matchAll(WORD));
		if (words.length === 0) {
			if (line && text) space = SPACE_EM * size;
			return;
		}
		const last = words[words.length - 1];
		const end = last.index + last[0].length;
		range.setStart(node, words[0].index);
		range.setEnd(node, end);
		const boxes = Array.from(range.getClientRects()).filter((box) => box.width > 0);
		if (boxes.length === 0) return;
		boxes.forEach(seat);
		const width = sum(boxes.map((box) => box.width));
		const letters = sum(words.map(([word]) => word.length));
		const spaces = Math.max(0, words.length - boxes.length);
		const letter = code ? width / (letters + spaces) : (width - spaces * SPACE_EM * size) / letters;
		const gap = code ? letter : SPACE_EM * size;
		const opened = !line;
		const breaks = placesOf(text, BREAK);
		let next = 0;
		words.forEach(({ 0: word, index }, i) => {
			if (i > 0 || index > 0) space = line ? gap : 0;
			const stop = index + word.length;
			for (let from = index, to; from < stop; from = to) {
				while (breaks[next] <= from) next += 1;
				to = Math.min(stop, breaks[next] || stop);
				const part = text.slice(from, to);
				put(part, part.length * letter, code, code ? piecesOf(node, from, part, letter) : { node, from, to, loose }, from > index);
			}
		});
		if (opened && listed) line.indent = Math.max(0, boxes[0].left - left);
		space = end < text.length ? gap : 0;
	};
	/** Something drawn: a part of a formula, an icon. */
	const readDrawing = (drawing) => {
		const box = drawing.getBoundingClientRect();
		if (!(box.width > 0)) return;
		put(DRAWN, box.width, 0);
		seat({ top: box.top + (box.height - leading) / 2 });
	};
	/** The number of a link's section or of its note is drawn by the stylesheet after its last word, and stays with it. */
	const readMark = (link) => {
		if (!link.matches(NUMBERED)) return;
		const boxes = link.getClientRects();
		range.selectNodeContents(link);
		const text = range.getClientRects();
		if (!boxes.length || !text.length) return;
		const end = boxes[boxes.length - 1];
		const word = text[text.length - 1];
		widen(Math.max(0, end.top < word.bottom ? end.right - word.right : end.width));
	};
	/** Reads (`work`) a piece of code or a formula, in one bond where it is held. In a cell that may break anywhere none is. */
	const readPiece = (element, work) => {
		const whole = !bond && !loose && isWhole(ctx, element);
		if (whole) {
			bonds += 1;
			bond = bonds;
		}
		work();
		if (whole) bond = 0;
	};
	const walk = (parent, code, listed) => {
		const around = { bond, kept };
		kept = isKept(ctx, parent);
		if (kept && !around.kept) {
			bonds += 1;
			bond = bonds;
		} else if (around.kept && !kept) bond = 0;
		for (const node of parent.childNodes) {
			if (node.nodeType === 3) readText(node, code, listed);
			if (node.nodeType !== 1) continue;
			if (node.localName === 'br') {
				if (!line) {
					lines.push({ indent: 0, runs: [] });
					seen += 1;
				}
				close();
			} else if (node.localName === 'svg') {
				readDrawing(node);
			} else if (node.matches(katex.inline)) {
				readPiece(node, () => node.querySelectorAll(`${katex.html} > ${katex.base}`).forEach(readDrawing));
			} else if (BLOCK.test(node.localName)) {
				close();
				walk(node, code, listed || LIST.test(node.localName));
				close();
			} else if (node.localName === 'code') {
				pieces += 1;
				lead = codePad;
				readPiece(node, () => walk(node, pieces, listed));
				if (lead === 0) widen(codePad);
				lead = 0;
			} else if (node.localName === 'kbd') {
				readPiece(node, () => walk(node, code, listed));
			} else {
				walk(node, code, listed);
				if (node.localName === 'a') readMark(node);
			}
		}
		({ bond, kept } = around);
	};
	walk(cell, 0, false);
	for (const one of lines) one.wide = one.indent + sum(one.runs.map((run) => run.gap + run.w));
	return { lines, seen };
}

/**
 * How many lines a cell (as readCell() gives it) takes in `room` px, and what is cut in its code: { lines, cuts },
 * the cuts at their price. The runs are laid one after another as the browser lays them. What is no more than `slack`
 * px wider than the room fits in it.
 */
export function fill(cell, room, slack = SLACK) {
	let lines = 0;
	let cuts = 0;
	for (const line of cell.lines) {
		lines += 1;
		if (line.wide <= room + slack) continue;
		const most = Math.max(1, (room - line.indent) * FULL_LINE);
		let x = 0;
		line.runs.forEach((run, i) => {
			if (i > 0 && x + run.gap + run.w <= most) {
				x += run.gap + run.w;
				return;
			}
			if (i > 0) lines += 1;
			if (i > 0 && run.goesOn) cuts += JOINT_COST;
			x = run.w;
			if (run.w <= room - line.indent + slack || !(run.code > 0 || run.loose || run.parts)) return;
			// Cut at its joints or between its words, and where a part of it is still too wide, anywhere. (What of the run is
			// not in its parts, a bracket or the code's own padding, stands at its two ends.)
			const parts = run.parts || [run.w];
			const ends = (run.w - sum(parts)) / 2;
			x = 0;
			parts.forEach((part, k) => {
				const w = part + (k === 0 ? ends : 0) + (k === parts.length - 1 ? ends : 0);
				if (k > 0 && x + w <= most) {
					x += w;
					return;
				}
				if (k > 0) {
					lines += 1;
					cuts += JOINT_COST;
				}
				const more = Math.max(0, Math.ceil(w / most) - 1);
				lines += more;
				cuts += more * CUT_COST;
				x = w - more * most;
			});
		});
	}
	return { lines, cuts };
}

/**
 * The widths that give a table the fewest lines. rows: the heading and body rows, each a list of cells as readCell()
 * gives them, a cell of a heading row with head, and one that was read in a column of another width than now says with
 * at, that width; now: the columns' widths to begin with; pads: how much of a column's width is its cells' padding;
 * low: the least each may get; gain: what has to be saved, in lines (and cuts in code), for the search to be worth it
 * where every label stands on its one line. Returns { widths, lines: [before, after], cuts: [before, after], labels:
 * [before, after] (how many labels of the body are broken), worse (how many cells take more lines, or are cut more),
 * hurt (the rows, by number, that hold a label or a piece of code that is newly broken) }, or null when no widths could
 * save as much.
 */
export function chooseWidths({ rows, now, pads, low, gain = 0 }) {
	const whole = sum(now);
	const columns = now.map((_, i) => i);
	const isLabel = ({ lines }) => lines.length === 1 && lines[0].wide <= whole * LABEL_MOST;
	const prices = rows.map((row) => row.map((cell) => (isLabel(cell) ? LABEL_COST : LINE_COST)));
	const known = now.map(() => new Map());
	/**
	 * A cell in a column of some width: the lines it takes, and what is cut in it. As wide as it was read in or wider,
	 * it takes no more lines than it is seen to take, and a line reckoned too many is no cut either. In any other width
	 * than that, what is reckoned to fit must have a hair to spare, or the page breaks it after all.
	 */
	const setIn = (cell, i, width) => {
		const more = width - (cell.at || now[i]);
		const said = fill(cell, width - pads[i], Math.abs(more) < SLACK ? SLACK : -HAIR);
		const many = more > -SLACK ? Math.max(0, said.lines - cell.seen) : 0;
		return { lines: said.lines - many, cuts: Math.max(0, said.cuts - many * CUT_COST) };
	};
	/**
	 * A column at a width: each of its cells, their lines, and what is cut in them with the price of their further lines.
	 * Worked out once for each width; the widths tried are whole px apart, so the same ones come up again and again.
	 */
	const column = (i, width) => {
		const key = Math.round(width * 10);
		if (!known[i].has(key)) {
			const cells = rows.map((row) => setIn(row[i], i, width));
			const faults = sum(cells.map((cell, r) => cell.cuts + prices[r][i] * Math.max(0, cell.lines - 1)));
			known[i].set(key, { cells, lines: cells.map((cell) => cell.lines), faults });
		}
		return known[i].get(key);
	};
	/** The lines of each row, from the lines in each column. */
	const highest = (set) => rows.map((_, r) => set.reduce((most, lines) => Math.max(most, lines[r]), 1));
	const linesAt = (widths) => highest(columns.map((i) => column(i, widths[i]).lines));
	const cutsIn = (cells) => sum(cells.map((cell) => cell.cuts));
	const labels = columns.flatMap((i) => rows.map((row) => !row[i].head && isLabel(row[i])));
	const brokenIn = (cells) => cells.filter(({ lines }, k) => labels[k] && lines > 1).length;
	const stands = columns.map((i) => rows.map((row) => setIn(row[i], i, row[i].at || now[i])));
	const before = stands.flat();
	const has = sum(highest(stands.map((cells) => cells.map((cell) => cell.lines))));
	// The best there could be: every column with all the room the others can spare.
	const spare = whole - sum(low);
	if (has + cutsIn(before) - sum(linesAt(low.map((least) => least + spare))) < gain && !brokenIn(before)) return null;
	const cost = (widths) => sum(linesAt(widths)) + sum(columns.map((i) => column(i, widths[i]).faults));

	const text = columns.map((i) => sum(rows.map((row) => sum(row[i].lines.map((line) => line.wide)))));
	const taker = text.indexOf(Math.max(...text));
	/** The width at which nothing in a column is broken: more gains it nothing. */
	const full = columns.map((i) => pads[i] + Math.max(0, ...rows.flatMap((row) => row[i].lines.map((line) => line.wide))));
	/** The widths the cells of each column were read in: at those the page itself has said how many lines they take. */
	const read = columns.map((i) => Array.from(new Set(rows.map((row) => row[i].at || now[i]))).sort((a, b) => a - b));
	/** Every column no wider than its own lines need it, and the rest to the one with the most text. */
	const tighten = (widths) => {
		const next = widths.slice();
		for (const i of columns) {
			if (i === taker) continue;
			const own = column(i, next[i]);
			const holds = (width) => {
				const would = column(i, width);
				return would.faults <= own.faults + 1e-6 && would.lines.every((lines, r) => lines <= own.lines[r]);
			};
			let least = low[i];
			let most = next[i];
			while (most - least > 0.5) {
				const middle = (least + most) / 2;
				if (holds(middle)) most = middle;
				else least = middle;
			}
			// (what is reckoned gets a px or two to spare; what was read needs none, and the text beside it may need them)
			const spared = Math.ceil(most) + SPARE;
			const seen = read[i].find((width) => width > least - HAIR && width < spared && holds(width));
			most = Math.min(next[i], seen ? seen + HAIR : spared);
			next[taker] += next[i] - most;
			next[i] = most;
		}
		return next;
	};
	/**
	 * The one move of width from a column to another, in steps of so many px, that saves the most, or null. A move between
	 * two amounts saves no more than the larger gains the one column and the smaller costs the other (exact for lines,
	 * nearly so for cuts), so most of them are never tried: a seventh of the time, and the same widths for 109 tables of
	 * 110.
	 */
	const bestMove = (widths, step) => {
		let best = null;
		let least = cost(widths) - 1e-6;
		/** So many steps from a column, the last one what is left of its room. */
		const takenFrom = (i, steps) => Math.min(steps * step, widths[i] - low[i]);
		const between = (from, to, few, many) => {
			const moved = widths.slice();
			moved[from] -= takenFrom(from, few);
			moved[to] += takenFrom(from, many);
			const costs = cost(moved);
			if (costs >= least) return;
			if (few === many) {
				least = costs;
				best = moved;
				return;
			}
			const middle = Math.floor((few + many) / 2);
			between(from, to, few, middle);
			between(from, to, middle + 1, many);
		};
		for (const from of columns) {
			const most = Math.ceil((widths[from] - low[from]) / step - HAIR);
			for (const to of columns) if (most > 0 && to !== from && widths[to] < full[to]) between(from, to, 1, most);
		}
		return best;
	};

	let widths = tighten(now);
	for (let k = 0; k < MOVES_MOST; k += 1) {
		const next = bestMove(widths, STEP) || bestMove(widths, SMALL_STEP);
		if (!next) break;
		widths = tighten(next);
	}
	const after = columns.flatMap((i) => column(i, widths[i]).cells);
	const isHurt = (cell, k) => cell.cuts > before[k].cuts || (labels[k] && cell.lines > 1 && before[k].lines === 1);
	return {
		widths,
		lines: [has, sum(linesAt(widths))],
		cuts: [cutsIn(before), cutsIn(after)],
		labels: [brokenIn(before), brokenIn(after)],
		worse: after.filter((cell, k) => cell.lines > before[k].lines || cell.cuts > before[k].cuts).length,
		hurt: Array.from(new Set(after.flatMap((cell, k) => (isHurt(cell, k) ? [k % rows.length] : [])))),
	};
}

/** What is saved by a choice, in lines (and cuts in code). */
const savedBy = ({ lines, cuts }) => lines[0] - lines[1] + cuts[0] - cuts[1];

/**
 * What the page has to show for the widths that were chosen, in lines (and cuts in code) saved; null where they are not
 * worth it. A label that comes to stand on its one line is worth them by itself, if nothing is the higher for it: what
 * is asked for then is no line more. `tall` is the table's height in lines.
 */
function leastOf(chosen, tall) {
	const { cuts, labels, worse } = chosen;
	const saved = savedBy(chosen);
	const least = Math.max(HALF, (tall + cuts[0]) * (worse ? TRADE_LEAST : GAIN_LEAST));
	if (saved > least) return least;
	return saved >= 0 && labels[1] < labels[0] ? -HALF : null;
}

/** True for a cell that runs on over the next column or the next row. */
const spans = (cell) => cell.colSpan > 1 || cell.rowSpan > 1;

/** True for a row that is said again on every sheet its table goes on to. */
const isHead = (row) => row.parentElement.localName === 'thead';

/** An element's words, on one line. */
const wordsOf = (element) => element.textContent.replace(/\s+/g, ' ').trim();

/**
 * The names of a table's columns: its heading row's; of a table without one, whose rows are named by their first cell (a
 * record: its name, what it does, an example), the name of its first row. null for a table that names nothing.
 */
function namesOf([first]) {
	if (isHead(first)) return Array.from(first.cells, wordsOf);
	const [cell] = first.cells;
	const strong = cell.querySelector('b, strong');
	const name = wordsOf(cell);
	return name && (cell.localName === 'th' || (strong && wordsOf(strong) === name)) ? [name] : null;
}

/**
 * A table as it stands: { table, rows, now, room, width, height, size, leading, form, key, shape }; null for one that is
 * not shown, stands in another, or was made by the edition. The key says how it looks: the room, the type, the height, every
 * column's width, how much text there is, and how many numbers after links and how long. (The browser takes the widths from what every
 * cell holds: the same look, the same table.) The shape says what it is one of: tables of the same shape have the same
 * names over (or before) as many columns, in the same type, and stand in a column of the same width at the same place. A
 * form has none: it takes the sheet by itself. (`form`: its columns for the pen, by number; null for any other table.)
 */
function look(ctx, table, rooms) {
	const parent = table.parentElement;
	if (parent.closest('table') || isOurs(table)) return null;
	const { width, height, left } = table.getBoundingClientRect();
	const rows = width > 0 ? Array.from(table.rows).filter((row) => row.offsetHeight > 0) : [];
	if (!rows.length) return null;
	if (!rooms.has(parent)) rooms.set(parent, roomOf(ctx, parent));
	const room = rooms.get(parent);
	// (a table of a heading row and no other yet has the type its rows would have, or it would be of another shape; and a
	// row may have no cell of its own, where one over it runs on down into it)
	const style = ctx.win.getComputedStyle((rows[1] && rows[1].cells[0]) || table);
	const size = parseFloat(style.fontSize) || 12;
	const leading = parseFloat(style.lineHeight) || size * 1.4;
	// (each column's width is that of its cell in a row where every cell has a column to itself)
	const even = rows.find((row) => !Array.from(row.cells).some(spans)) || rows[0];
	const now = Array.from(even.cells, (cell) => cell.getBoundingClientRect().width);
	const numbers = Array.from(table.querySelectorAll(NUMBERED), (link) => (link.getAttribute('data-pe-sec') || link.getAttribute('data-pe-ref') || '').length);
	const text = [table.textContent.length, numbers.length, sum(numbers)];
	const told = (values) => values.map((value) => Math.round(value * 100) / 100).join(' ');
	const form = table.hasAttribute(FORM_MARK) ? table.getAttribute(FORM_MARK).split(' ').filter(Boolean).map(Number) : null;
	const one = { table, rows, now, room, width, height, size, leading, form, key: told([room, size, leading, height, ...now, ...text]) };
	const names = !form && isPlain(ctx, one) ? namesOf(rows) : null;
	return { ...one, shape: names && [told([room, left, size, leading]), now.length, ...names].join('\n') };
}

/** True for a table that holds running text only, and no width its author set. */
const holdsText = (ctx, table) => !table.querySelector(`${NOT_PLAIN}, ${ctx.sel.katex.display}`);

/** True for a plain grid of running text: every row the same cells, two at the least, each in one column and one row. */
function isPlain(ctx, { table, rows }) {
	const columns = rows[0].cells.length;
	if (columns < 2 || columns > COLUMNS_MOST || columns * rows.length > CELLS_MOST || !holdsText(ctx, table)) return false;
	return rows.every((row) => row.cells.length === columns && !Array.from(row.cells).some(spans));
}

/** True for a table that fills its column. */
const fills = ({ width, room }) => Math.abs(width - room) <= FULL_SLACK;

/**
 * True when a table could be lower with other widths, told without a look into its cells: a row is never lower
 * than its text is on lines of the whole table's width, whatever the columns. (A formula's text holds its source
 * too, so a table with formulas is always read.) And when one of its labels may stand on two lines: its letters, taken
 * for wide ones, have no room in its column.
 */
function couldGain(ctx, { table, rows, now, room, size, leading }) {
	if (table.querySelector(ctx.sel.katex.inline)) return true;
	const style = ctx.win.getComputedStyle(rows[1].cells[0]);
	const around = sum([style.paddingTop, style.paddingBottom, style.borderBottomWidth].map((px) => parseFloat(px) || 0));
	const lines = rows.map((row) => Math.max(1, Math.round((row.offsetHeight - around) / leading)));
	const least = rows.map((row, i) => {
		if (lines[i] === 1) return 1;
		const letters = row.textContent.replace(/\s+/g, ' ').length;
		return Math.min(lines[i], Math.max(1, Math.ceil((letters * LETTER_EM * size) / room)));
	});
	if (sum(lines) - sum(least) >= sum(lines) * GAIN_LEAST) return true;
	return rows.some((row, i) => lines[i] > 1 && !isHead(row) && Array.from(row.cells).some((cell, k) => {
		const letters = wordsOf(cell).length * size;
		return letters * LETTER_EM <= room * LABEL_MOST && letters * WIDE_EM > now[k];
	}));
}

/** What chooseWidths() needs of a table, read cell by cell, once for each look. */
function readTable(ctx, one) {
	if (one.read) return one.read;
	const { table, now, size, leading } = one;
	const { win } = ctx;
	// (a heading over several columns of a form says nothing of any one of them)
	const elements = one.rows.filter((row) => row.cells.length === now.length);
	// (the one Range of this enter, lent for this reading: paginate.js > rangeOf says why)
	const range = rangeOf(ctx);
	const code = table.querySelector('code');
	const set = { range, size, leading, codePad: code ? parseFloat(win.getComputedStyle(code).paddingLeft) || 0 : 0 };
	const rows = elements.map((row) => {
		const head = isHead(row);
		return Array.from(row.cells, (cell, i) => ({ ...readCell(ctx, cell, set), at: now[i], head }));
	});
	const pads = Array.from((elements[1] || elements[0]).cells, (cell) => {
		const style = win.getComputedStyle(cell);
		return (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
	});
	// The least a column may get: its widest drawing, its longest word (measured by itself, as its share of its
	// line is a guess), its longest piece that is held on one line, and CODE_LEAST letters of a longer piece of code or of
	// a word that may be cut anywhere. And `soft`, the least where the held pieces are divided like the longer ones:
	// chooseShared() finds with it which tables have one that is too long for the widths of the others.
	const least = CODE_LEAST * CODE_EM * size;
	const divided = ({ w, code: letters, solid, parts }) => {
		if (solid) return solid;
		return letters ? w - Math.max(0, letters - least) : Math.max(...(parts || [w]));
	};
	const needs = (run, longest) => {
		if (run.bond) return run.w;
		if (run.solid || run.code) return divided(run);
		if (run.loose) return Math.min(run.w, least);
		if (run.w < longest * 0.8) return 0;
		range.setStart(run.node, run.from);
		range.setEnd(run.node, run.to);
		return Math.max(run.w, range.getBoundingClientRect().width);
	};
	const low = [];
	const soft = [];
	now.forEach((width, i) => {
		const lines = rows.flatMap((row) => row[i].lines);
		let longest = 0;
		for (const { runs } of lines) for (const run of runs) if (!run.code && !run.solid && !run.loose) longest = Math.max(longest, run.w);
		let most = 0;
		let softest = 0;
		for (const { indent, runs } of lines) {
			for (const run of runs) {
				const own = needs(run, longest);
				most = Math.max(most, indent + own);
				softest = Math.max(softest, indent + (run.bond && !run.kept ? divided(run) : own));
			}
		}
		low.push(Math.min(width, most + pads[i] + SPARE));
		soft.push(Math.min(width, softest + pads[i] + SPARE));
	});
	/** Each column with nothing in it broken. */
	const full = now.map((_, i) => pads[i] + Math.max(0, ...rows.flatMap((row) => row[i].lines.map((line) => line.wide))));
	one.read = { rows, pads, low, soft, full };
	return one.read;
}

/** The joints of every piece of code that is wider than its column: text node -> places in it. */
function jointsAt(rows, widths, pads) {
	const joints = new Map();
	for (const row of rows) {
		row.forEach((cell, i) => {
			for (const { indent, runs } of cell.lines) {
				for (const { w, node, at } of runs) {
					if (at && w > widths[i] - pads[i] - indent) joints.set(node, [...(joints.get(node) || []), ...at]);
				}
			}
		});
	}
	return joints;
}

/** What is written for tables of these widths: each column's share, in %, the table's own width where it is not its column's, and where its code may be cut (a list for each table). */
function written(tables, widths, room) {
	const whole = sum(widths);
	const joints = tables.map(({ read }) => (read ? jointsAt(read.rows, widths, read.pads) : new Map()));
	return { widths, shares: widths.map((width) => (width / whole) * 100), measure: whole < room - FULL_SLACK ? Math.ceil(whole) : null, joints };
}

/** True for a cell whose text is set flush left. */
const isLeft = (ctx, cell) => /^(start|left|justify|-webkit-auto|)$/.test(ctx.win.getComputedStyle(cell).textAlign || '');

/**
 * Widths that leave every cell on the lines its author gave it, made up to the whole column where they come near it.
 * What is over goes to the last column that is set flush left: its rules grow longer, and nothing on the sheet
 * moves apart. (Shared among all of them it put a figure further from what it belongs to.)
 */
function madeUp(ctx, { rows, room }, needs) {
	const whole = sum(needs);
	if (whole < room * NEAR_FULL) return needs;
	const taker = Array.from(rows[rows.length - 1].cells, (cell) => isLeft(ctx, cell)).lastIndexOf(true);
	return needs.map((width, i) => width + (taker < 0 ? (room - whole) / needs.length : 0) + (i === taker ? room - whole : 0));
}

/** The widths the browser would give one table of all these rows: each column its least, and more by how much it asks for. */
function sharedOut(low, full, room) {
	const asks = low.map((least, i) => Math.max(0, full[i] - least));
	const over = room - sum(low);
	return low.map((least, i) => least + over * (sum(asks) > 0 ? asks[i] / sum(asks) : 1 / low.length));
}

/**
 * The widths of a table to be filled in by hand: its labels keep theirs, and the columns for the pen (all, where it is
 * whole rows that are to be written on) get equal parts of the rest of the sheet, or each its heading and an equal part
 * of what is over. As wide as what is printed in it, a column to write in was 38px wide beside half a sheet of nothing
 * (/docs/noteworthy-books/bctci/highlights).
 *   Where the labels leave less than PEN_LEAST, as long questions do that fill the sheet by themselves, the pen gets that
 * and the labels share the rest and take the lines it costs. A column that stands before the labels is for a tick and
 * keeps its own width: given the rest of the sheet it pushed the tasks to the other edge, 460px from the box to tick.
 *   Any number of columns: one ("Notes", over empty rows) is as wide as the sheet, and thirty-one (a month) share what the
 * labels leave, each as wide as its heading at the least. Null where nothing is to be given to the pen, or nothing is left.
 */
function forPen(ctx, one) {
	const { table, rows, now, room, form } = one;
	const across = (row) => sum(Array.from(row.cells, (cell) => cell.colSpan || 1));
	if (!holdsText(ctx, table) || !rows.every((row) => across(row) === now.length)) return null;
	const columns = now.map((_, i) => i);
	const label = form.length ? columns.findIndex((i) => !form.includes(i)) : -1;
	const pen = columns.filter((i) => i > label && (label < 0 || form.includes(i)));
	if (!pen.length) return null;
	const needs = now.map((px) => px + SPARE);
	const over = room - sum(needs);
	const each = (over + sum(pen.map((i) => needs[i]))) / pen.length;
	const least = Math.min(PEN_LEAST, room / (2 * columns.length));
	if (each >= least) {
		if (over <= 0) return null;
		const even = pen.every((i) => needs[i] <= each);
		return needs.map((width, i) => {
			if (!pen.includes(i)) return width;
			return even ? each : width + over / pen.length;
		});
	}
	if (label < 0 || columns.length * rows.length > CELLS_MOST) return null;
	const { low, full } = readTable(ctx, one);
	const others = columns.filter((i) => !pen.includes(i));
	const free = room - sum(others.map((i) => low[i]));
	const asked = sum(pen.map((i) => Math.max(least, low[i])));
	const given = asked <= free ? least : free / pen.length;
	if (asked > free && given < Math.max(PEN_TIGHT, ...pen.map((i) => low[i]))) return null;
	const widths = now.map((_, i) => (pen.includes(i) ? Math.max(given, low[i]) : 0));
	const shares = sharedOut(others.map((i) => low[i]), others.map((i) => full[i]), room - sum(widths));
	others.forEach((i, k) => {
		widths[i] = shares[k];
	});
	return widths;
}

/** What is chosen for a table by itself, or null: { widths, shares, measure, joints, lines, cuts, least }. */
function chooseAlone(ctx, one) {
	const { rows, now, room, width, height, leading, form } = one;
	if (rows.length < 2 || width > room + FULL_SLACK) return null;
	const filledIn = form && forPen(ctx, one);
	// (a label that gave its width to the pen may take lines for it, any other row keeps its height)
	if (filledIn) return { ...written([one], filledIn, room), least: filledIn.some((px, i) => px < now[i]) ? -Infinity : -HALF };
	if (!isPlain(ctx, one)) return null;
	if (!fills(one)) {
		if (width < room * NEAR_FULL) return null;
		const spare = Math.min(SPARE, (room - width) / now.length);
		return { ...written([one], madeUp(ctx, one, now.map((px) => px + spare)), room), least: -HALF };
	}
	if (!couldGain(ctx, one)) return null;
	const { rows: cells, pads, low } = readTable(ctx, one);
	const tall = height / leading;
	const chosen = chooseWidths({ rows: cells, now, pads, low, gain: tall * GAIN_LEAST });
	const least = chosen && leastOf(chosen, tall);
	if (least === null) return null;
	return { ...chosen, ...written([one], chosen.widths, room), least };
}

/**
 * True for a table that these widths would pull apart (PULL_MOST): what stands beside a column far wider than its words is
 * far from them. In the last column that is white at the sheet's edge, unless its text is not set flush left. And a
 * table in which no row is written yet has nothing that is read across.
 */
function isPulled(ctx, one, widths) {
	const { rows, now, room } = one;
	if (rows.every(isHead)) return false;
	const needs = fills(one) ? readTable(ctx, one).full : now;
	const last = widths.length - 1;
	return widths.some((px, i) => px - needs[i] > room * PULL_MOST && (i < last || !isLeft(ctx, rows[rows.length - 1].cells[last])));
}

/**
 * The widths a family of tables shares, with `out`, the tables of it, by number, that stand by themselves, and `pulled`,
 * those of the others that it pulls apart; null where they would cost more than they are worth (SHARE_MOST) against what
 * is chosen for each `alone`. Each column as wide as the widest of the tables asks for, if that is no wider than the
 * sheet; else the widths that one table of all their rows would get. A table with a label or a name in code that those
 * would break is not set by them, the others are: of the ten tables on /docs/software-engineering/sql/window-functions
 * one has a name half as long again as any other.
 *   Only a table that fills the sheet is read cell by cell. One that does not has every cell on the lines its author
 * gave it, and asks for the widths it has; it is read as well where those cannot be given to all.
 *   So there may be two ways to share: all of them with a column for the longest name of any, or all but the one that has
 * it. The better one is taken, by the lines each saves and by how many tables stand in one set of columns. (At the large
 * size a name of 23 letters on /docs/references/mysql cost its neighbours four lines, and the page a sheet.)
 */
function chooseShared(ctx, whole, alone) {
	const [{ room, leading }] = whole;
	const most = (list) => list[0].map((_, i) => Math.max(...list.map((widths) => widths[i])));
	/** The widths for the rows of `read`, none under what the tables `asking` have, or null. `least`: low or soft (readTable). */
	const judge = (read, asking, needs, least) => {
		if (!read.length || sum(read.map(({ rows }) => rows.length)) * needs.length > SHARED_MOST) return null;
		const all = read.map((one) => readTable(ctx, one));
		const low = most([...all.map((one) => one[least]), ...asking.map((one) => one.now)]);
		if (sum(low) > room) return null;
		const pads = most(all.map((one) => one.pads));
		return chooseWidths({ rows: all.flatMap((one) => one.rows), now: sharedOut(low, needs, room), pads, low, gain: -Infinity });
	};
	const isNarrower = (widths, than) => widths.some((px, i) => px < than[i] - HAIR);
	/** What these tables save by the widths each has by itself, in lines. */
	const savedAlone = (tables) => sum(whole.map((one, k) => (tables.includes(one) && alone[k] && alone[k].lines ? savedBy(alone[k]) : 0)));
	let best = null;
	let family = whole;
	while (family.length > 1) {
		const wide = family.filter(fills);
		const narrow = family.filter((one) => !fills(one));
		const needs = most([...wide.map((one) => readTable(ctx, one).full), ...narrow.map((one) => one.now)]);
		const kept = needs.map((width) => width + SPARE);
		const out = whole.flatMap((one, k) => (family.includes(one) ? [] : [k]));
		const apart = savedAlone(family);
		const worth = (sum(family.map((one) => one.height)) / leading) * SHARE_MOST;
		/** Notes widths for this family that save so many lines, if none noted yet are better. */
		const note = (saved, choice) => {
			const value = saved + worth + savedAlone(whole) - apart;
			if (!best || value > best.value) best = { value, choice: { ...choice, out } };
		};
		if (sum(kept) <= room) {
			note(apart, { ...written(family, madeUp(ctx, family[0], kept), room), least: -HALF });
			break;
		}
		const least = apart - worth;
		let hurt = new Set();
		/** True where widths judged by these rows do for every table of the family. */
		const isDone = (read, asking, which) => {
			const chosen = judge(read, asking, needs, which);
			if (!chosen) return false;
			const owners = read.flatMap((one) => one.rows.map(() => one));
			const odd = new Set([...chosen.hurt.map((row) => owners[row]), ...read.filter((one) => isNarrower(chosen.widths, one.read.low))]);
			if (odd.size) hurt = odd;
			const saved = savedBy(chosen);
			if (odd.size || saved < least) return false;
			// (the page has to show for them what makes them worth it: what the tables would have saved one by one)
			note(saved, { ...chosen, ...written(family, chosen.widths, room), least: Math.max(Math.min(0, saved), least) - HALF });
			return true;
		};
		const isHeld = ({ read }) => isNarrower(read.soft, read.low);
		const ways = narrow.length ? [[wide, narrow], [family, []]] : [[wide, []]];
		ways.some(([read, asking]) => isDone(read, asking, 'low') || (read.some((one) => one.read && isHeld(one)) && isDone(read, asking, 'soft')));
		if (!hurt.size) break;
		family = family.filter((one) => !hurt.has(one));
	}
	if (!best) return null;
	const { choice } = best;
	return { ...choice, pulled: whole.flatMap((one, k) => (!choice.out.includes(k) && isPulled(ctx, one, choice.widths) ? [k] : [])) };
}

/** Lets a text node be broken at these places: a <wbr> at each, which adds nothing to what is copied. */
function putJoints(ctx, node, places) {
	const { doc, ledger } = ctx;
	const text = node.nodeValue;
	const parent = node.parentNode;
	if (!parent || text.length <= places[places.length - 1]) return; // (the page changed since the places were read)
	const next = node.nextSibling;
	ledger.text(node, text.slice(0, places[0]));
	places.forEach((place, i) => {
		ledger.insert(make(doc, 'wbr', JOINT_CLASS), parent, next);
		ledger.insert(doc.createTextNode(text.slice(place, places[i + 1])), parent, next);
	});
}

/** Writes what was chosen for a table into the page: the `k`th of those it was chosen for. */
function setColumns(ctx, table, { shares, measure, joints }, k) {
	const { doc, ledger } = ctx;
	const columns = shares.map((share) => {
		const column = make(doc, 'col');
		column.style.setProperty('--pe-col', `${share.toFixed(4)}%`);
		return column;
	});
	const first = Array.from(table.children).find((child) => child.localName !== 'caption') || null;
	ledger.insert(make(doc, 'colgroup', WIDTHS_CLASS, columns), table, first);
	ledger.attr(table, WIDTHS_MARK, String(shares.length));
	if (measure !== null) ledger.style(table, MEASURE, `${measure}px`);
	for (const [node, places] of joints[k]) putJoints(ctx, node, places);
}

/** The widths chosen earlier in this page view. */
function chosenBefore(ctx) {
	if (!ctx.cache.has(CHOSEN)) ctx.cache.set(CHOSEN, new WeakMap());
	return ctx.cache.get(CHOSEN);
}

/** The tables of the page in families: those of one shape that follow each other, with none of another shape between. */
function familiesOf(seen) {
	const families = [];
	seen.forEach((one, k) => {
		if (k && one.shape && one.shape === seen[k - 1].shape) families[families.length - 1].push(one);
		else families.push([one]);
	});
	return families;
}

/** See the contract. */
export const tableColumns = {
	id: 'columns',
	order: 33,

	apply(ctx) {
		const tables = Array.from(ctx.text.querySelectorAll('table'));
		if (!tables.length) return;
		const { performance } = ctx.win;
		const started = performance.now();
		const before = chosenBefore(ctx);
		const rooms = new Map();
		// (A table that cannot be read costs itself its widths, or its family theirs, not all the others of the page: until the
		// widths are written nothing is changed, so there is nothing to take back. The failure is logged as the piece's.)
		const apart = (work) => ctx.safe('columns', work, null);
		const seen = tables.map((table) => apart(() => look(ctx, table, rooms))).filter(Boolean);
		if (!seen.length) return;
		let judged = 0;
		let failed = 0;
		/** What is known of tables that look like this: worked out once (`work`), and as the page has borne it out since. */
		const known = (family, work) => {
			const [{ table }] = family;
			if (!before.has(table)) before.set(table, new Map());
			const all = before.get(table);
			const key = family.map((one) => one.key).join('\n');
			if (!all.has(key)) {
				all.set(key, apart(work));
				judged += 1;
			}
			return { family, chosen: all.get(key), forget: () => all.set(key, null) };
		};
		const alone = (one) => known([one], () => chooseAlone(ctx, one));
		const together = (family) => {
			const singly = family.map(alone);
			if (family.length === 1) return singly;
			const shared = known(family, () => chooseShared(ctx, family, singly.map(({ chosen }) => chosen)));
			if (!shared.chosen || shared.chosen.pulled.length === family.length) return singly;
			const { out, pulled } = shared.chosen;
			const without = (numbers) => family.filter((_, k) => !numbers.includes(k));
			// (what it pulls apart is a family of its own, and the widths are reckoned again for both)
			if (pulled.length) return [without(pulled), family.filter((_, k) => pulled.includes(k))].flatMap(together);
			return [{ ...shared, family: without(out) }, ...singly.filter((_, k) => out.includes(k))];
		};
		let sets = familiesOf(seen).flatMap(together);
		// A choice holds only if the page says so: every height is read in the one layout the next pieces need as well.
		// Where tables are no better for it, or something sticks out, all is taken back and written again without it, and
		// tables that cannot share are set one by one.
		const holds = ({ family, chosen }) => {
			const saved = sum(family.map(({ table, height }) => height - table.getBoundingClientRect().height)) / family[0].leading;
			const cut = chosen.cuts ? chosen.cuts[0] - chosen.cuts[1] : 0;
			return saved + cut > chosen.least && !family.some(({ table }) => table.scrollWidth > table.clientWidth + 1);
		};
		for (;;) {
			const back = ctx.ledger.mark();
			for (const { family, chosen } of sets) if (chosen) family.forEach(({ table }, k) => setColumns(ctx, table, chosen, k));
			const bad = new Set(sets.filter((one) => one.chosen && !holds(one)));
			if (!bad.size) break;
			failed += bad.size;
			ctx.ledger.rollback(back);
			for (const one of bad) one.forget();
			sets = sets.flatMap((one) => {
				if (!bad.has(one)) return [one];
				return one.family.length > 1 ? one.family.map(alone) : [{ ...one, chosen: null }];
			});
		}
		const told = sets.filter(({ chosen }) => chosen).map(({ family, chosen: { widths, measure, lines, cuts } }) => ({
			el: ctx.log.el(family[0].table),
			...(family.length > 1 ? { tables: family.length } : { from: family[0].now.map(Math.round) }),
			to: widths.map(Math.round), ...(measure ? { measure } : {}), lines, cuts,
		}));
		const ms = performance.now() - started;
		ctx.log.step('fit:columns', ms, { looked: seen.length, judged, failed, tables: told });
	},

	facts(ctx) {
		return { set: ctx.text.querySelectorAll(`[${WIDTHS_MARK}]`).length };
	},
};
