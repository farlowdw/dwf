/**
 * measure/heads.js: the head of a table drawn in characters (a query's result set, as MySQL and psql
 * print it) said again where its listing goes on to the next sheet. A table in a `<table>` has its head
 * repeated by the browser; a result set in a listing is lines of text, and its continuation read as
 * rows without column names. And the rule over a `<table>` that opens a sheet, kept clear of the sheet's
 * edge. __tests__/heads-edges.test.mjs.
 *
 * TWO WAYS, BY WHAT THE LISTING HOLDS
 *   A listing that is ONE table (nearly every result set is a listing of its own) is given the browser's
 *   own repeat: when the edition is entered, its head lines are moved into a head group (TABLE_HEAD) and the
 *   listing is marked (TABLE_MARK); the stylesheet lays its code out as a table, whose head group Chrome
 *   says again on every sheet the table runs onto, in the count's columns and on paper alike. That costs
 *   the count nothing: no line is put in after the sheets were measured. (Copies put in by the rounds
 *   closed nothing the first time round: each copy moved the lines after it, holes opened again, and the
 *   count of a page of 43 sheets took four times as long.)
 *   A listing that holds a table among other lines (a query and its result in one block) cannot be a
 *   table as a whole. Where such a listing is cut inside the table's body, the rounds put copies of the
 *   head lines in before the line that opens the next sheet.
 *
 * THE CONTRACT
 *   tableHeads                    the piece for the first way (registry.js > FIT), where the count is exact
 *   The rounds' two calls, for the second way (breaks.js > readBreaks and writeBreaks):
 *     readHeads(ctx, plan, api)     inside a measure's layout: a Map from each line that opens a later
 *                                   sheet inside the body of such a table to that table's head lines; its
 *                                   `above` holds the tables whose own rule lies on their sheet's edge
 *     writeHeads(ctx, wanted, note) puts copies of the head lines in before each of those lines,
 *                                   takes away the copies that no longer open a sheet, or no longer print
 *                                   what their lines print (their words, their classes and marks), and marks
 *                                   the tables of `above`: how many groups were put in or taken away and
 *                                   tables marked (each moves what follows it)
 *   A copy is the line itself (cloneNode), with the class pe-code-head and aria-hidden, put in through
 *   the ledger: leaving the edition, and the next settle's start, take every copy away. The copies are
 *   found in the page, not kept in a list: a settle numbers the sheets more than once, each time with a
 *   plan of its own.
 *   The stylesheet (css/print/_heads.scss) ties each copy to the line after it, so the copies open
 *   the sheet with the line they stand before, and the break before them stays where it was.
 *
 * WHAT COUNTS AS A TABLE (tablesOf)
 *   MySQL's: a rule (+-----+-----+), a row (| a | b |) and a rule open it, and those three are its head.
 *   It goes on over rows, and lines that hold a bar, down to its closing rule: the last rule before a line
 *   that is nothing to a table, or a rule with another rule right under it (a second table that touches
 *   it). A line that holds a bar and follows the closing rule is no line of it; neither is one above the
 *   opening rule, so a query that holds a bar (`a || b`) right over its result leaves the table a table.
 *   psql's: a rule of its kind (-----+-----) with a line that holds a bar right over it, the names: those
 *   two are its head. It goes on over the lines that hold a bar, as far as the names of a next table.
 *   A line that opens a sheet has its table's head said again when it stands below the head. Where it is
 *   itself a rule with rows after it (a table ruled between all rows), the head's own closing rule is left
 *   out: the line is that rule. The closing rule of a table gets none (a head over no rows).
 *   A listing is one table when the table starts at its first line and at most TABLE_TRAIL lines follow it
 *   (the count of rows a client prints under a result).
 *   A line the edition leaves out (a directive: fit/directives.js) is no line here: it stands between two
 *   rows on the screen and draws nothing on paper.
 *   Not in a listing with line numbers (a copy would count as a line, a head group would take the first
 *   numbers out of their column). A copy is not made on a landscape sheet either.
 *
 * THE RULE OVER A TABLE THAT OPENS A SHEET
 *   Chrome prints a rule that lies on a sheet's edge at the foot of the sheet before as well. So a table has
 *   2pt of clear border over its rule and stands 2pt higher for it (css/print/_tables.scss: margin-top -2pt): at
 *   a sheet's head the browser drops the margin and keeps the border, and the rule stands clear of the edge.
 *   But it drops the margin only at a break the flow makes. Behind a break that is asked for (an author's, the
 *   one before or after a landscape sheet) the margin is kept, and so it is in a box that has its margins to
 *   itself (a landscape sheet's body, a cell of a grid), whatever brought the box to the sheet's head. There
 *   the table stood 2pt above the edge: half of its rule was printed at the foot of the sheet before, a thin
 *   black line as wide as the table, and half on its own sheet (on a page with every table turned, before seven
 *   landscape sheets of seven; on a landscape sheet too, where a table follows it).
 *   What stands above a table does not say it: the break may be asked by a box around it or before it, by a
 *   class, or by a rule for paper alone. The layout says it: such a table starts above the edge of the sheet it
 *   opens. The rounds, which read the sheets as they print, give it the mark data-pe-clear, and the stylesheet
 *   takes its margin away. The mark stays where a later round finds the table elsewhere (it stands 2pt lower
 *   there than it could): taken away again, two rounds could give it and take it by turns.
 *
 * A LIMIT
 *   The copies come to rest round by round (settle.js > SETTLE_PASSES). In a table ruled between ALL its
 *   rows a copy is two lines or three by turns, so each round puts about one more sheet right: such a
 *   table inside a mixed listing comes to rest up to about nine sheets, and past that a head can stand a
 *   line low. No listing of the sites is one (the longest result set in a mixed listing takes two sheets).
 *
 * HOW TO CHANGE IT
 *   A new kind of table is a new pattern in kindOf() and a case in headFor() and wholeTable(). The look
 *   and the break rules of both ways are in css/print/_heads.scss.
 */

import { MADE } from '../page.js';
import { MARKS } from './marks.js';
import { headsRepeat } from './paginate.js';

/** The class of a head line's copy. */
export const HEAD_CLASS = 'pe-code-head';

/** On a listing that is one table: its head lines stand in a head group the browser repeats (TABLE_HEAD). */
export const TABLE_MARK = 'data-pe-table';
export const TABLE_HEAD = 'pe-code-thead';

/** A listing shorter than this never breaks (fit/code.js > cutPlan holds six lines together at either end). */
const TABLE_LINES = 12;

/** How many lines may follow a table's closing rule in a listing that counts as one table (a count of rows). */
const TABLE_TRAIL = 2;

/** A rule of MySQL's kind, a row between bars, and a rule of psql's kind. */
const RULE_LINE = /^\s*\+(?:-+\+)+\s*$/;
const ROW_LINE = /^\s*\|.*\|\s*$/;
const PSQL_RULE = /^\s*-+(?:\+-+)+\s*$/;

/** A piece turned on a landscape sheet (measure/landscape.js). */
const TURNED = '.pe-land';

/** Px a table starts above its sheet's edge where its margin was kept: 2pt, 2.67 px. Less than this is the layout's rounding. */
const ABOVE_EDGE = 0.5;

/**
 * What tells a copy from its line, or prints nowhere: a copy's own marks (copyOf, and the ledger's on what it puts in),
 * an address, and the inline styles (the colours of the screen's theme, which change with the tone: on paper a word has
 * the colour of its kind, css/print/_code.scss).
 */
const NOT_SAID = Object.freeze(['id', 'aria-hidden', 'style', MADE]);

/** The mark on what the edition leaves out, and its value on a blank line of a listing (fit/code.js), which still parts two tables. */
const LEFT_OUT = 'data-pe-hide';
const BLANK = 'blank';

/** A listing's lines as the tables are read from them: without the copies, and without the lines left out. */
function tableLines(ctx, block) {
	return Array.from(block.querySelectorAll(ctx.sel.prism.line)).filter((line) => {
		if (line.classList.contains(HEAD_CLASS)) return false;
		const out = line.getAttribute(LEFT_OUT);
		return out === null || out === BLANK;
	});
}

/** What a line of a listing is to a table: 'rule', 'row', 'psql' (a rule of psql's kind), 'bar' (it holds a bar) or null. */
export function kindOf(text) {
	const line = text.replace(/\n+$/, '');
	if (RULE_LINE.test(line)) return 'rule';
	if (PSQL_RULE.test(line)) return 'psql';
	if (ROW_LINE.test(line)) return 'row';
	return line.includes('|') ? 'bar' : null;
}

/** True for a line that may be a table's row: a row between bars, or a line that holds a bar (a row with words after it, a cell with a line break). */
const rowLike = (kind) => kind === 'row' || kind === 'bar';

/**
 * The tables among a listing's lines (`kinds`: one kind a line, kindOf), in order: { first, head, last }
 * each, `head` being how many lines open it (three for MySQL's, two for psql's) and `last` its last line
 * (MySQL's closing rule; where the listing ends inside the table, its last row). See WHAT COUNTS AS A TABLE.
 */
export function tablesOf(kinds) {
	const found = [];
	for (let i = 0; i < kinds.length; i += 1) {
		if (kinds[i] === 'rule' && kinds[i + 1] === 'row' && kinds[i + 2] === 'rule') {
			let last = i + 2;
			let closed = false;
			for (let k = i + 3; k < kinds.length && kinds[k] && kinds[k] !== 'psql'; k += 1) {
				if (kinds[k] !== 'rule') continue;
				last = k;
				closed = true;
				if (kinds[k + 1] === 'rule') break; // (its closing rule: another table opens right under it)
			}
			// (a listing that ends inside the table: with no rule under its rows, the rows are its lines; under
			// its last rule, the whole rows that follow are, as in a table ruled between all its rows)
			while (closed ? kinds[last + 1] === 'row' : rowLike(kinds[last + 1])) last += 1;
			found.push({ first: i, head: 3, last });
			i = last;
		} else if (rowLike(kinds[i]) && kinds[i + 1] === 'psql') {
			let last = i + 1;
			// (as far as the next table's names: a line that holds a bar with a rule of psql's kind under it)
			while (rowLike(kinds[last + 1]) && kinds[last + 2] !== 'psql') last += 1;
			found.push({ first: i, head: 2, last });
			i = last;
		}
	}
	return found;
}

/**
 * The head lines to say again before line `at`, as indexes into `kinds` (one kind a line, kindOf), or null
 * when the line stands in no table's body. `tables`: tablesOf(kinds), for a caller that asks about many lines.
 */
export function headFor(kinds, at, tables = tablesOf(kinds)) {
	if (!kinds[at]) return null;
	const table = tables.find((one) => at >= one.first && at <= one.last);
	if (!table || at < table.first + table.head) return null;
	const { first } = table;
	if (table.head === 2) return [first, first + 1];
	if (kinds[at] !== 'rule') return [first, first + 1, first + 2];
	// (a rule: the table's closing one gets no head; one between rows is the head's own closing rule)
	return at < table.last ? [first, first + 1] : null;
}

/**
 * How many lines open a listing as the head of the one table it is, or 0: a table starts at its first line,
 * has at least one line under its head, and at most TABLE_TRAIL lines follow its last.
 */
export function wholeTable(kinds) {
	const table = tablesOf(kinds)[0];
	if (!table || table.first !== 0 || table.last < table.head) return 0;
	return kinds.length - (table.last + 1) <= TABLE_TRAIL ? table.head : 0;
}

/**
 * At enter: a listing that is one table gets its head lines into a head group, which the browser repeats
 * on every sheet the listing runs onto, as it does a table's (the stylesheet makes the listing's lines a
 * table of one cell for that). It costs the count nothing: no round, no copy.
 */
export const tableHeads = {
	id: 'tableheads',
	order: 12,

	apply(ctx) {
		const started = ctx.win.performance.now();
		const { sel, ledger } = ctx;
		let tables = 0;
		// (only where the count is exact, and this browser says a head again in the count's columns as it does
		// on paper: there the head's repeat is the same in the count and in print. A browser that does not is
		// asked once, and only on a page that holds such a listing: the question lays the page out.)
		if (ctx.caps.exactCount) {
			for (const block of Array.from(ctx.text.querySelectorAll(sel.docusaurus.codeBlock))) {
				if (block.querySelector(sel.docusaurus.codeLineNumber)) continue;
				const lines = tableLines(ctx, block);
				// (as fit/code.js counts them: a blank line taken out is no line of the twelve)
				if (lines.filter((line) => !line.hasAttribute(LEFT_OUT)).length < TABLE_LINES) continue;
				const head = wholeTable(lines.map((line) => kindOf(line.textContent)));
				if (!head) continue;
				if (!headsRepeat(ctx)) break;
				const group = ctx.doc.createElement('span');
				group.className = TABLE_HEAD;
				ledger.insert(group, lines[0].parentElement, lines[0]);
				for (let i = 0; i < head; i += 1) ledger.move(lines[i], group);
				ledger.attr(block, TABLE_MARK, '');
				tables += 1;
			}
		}
		ctx.log.step('fit:tableheads', ctx.win.performance.now() - started, { tables });
	},
};

/** A listing's own lines and what each is to a table, or null for a listing that holds no table (or is numbered, turned, or one table whose head the browser repeats). */
function readTable(ctx, block) {
	const { sel } = ctx;
	if (block.hasAttribute(TABLE_MARK) || block.closest(TURNED) || block.querySelector(sel.docusaurus.codeLineNumber)) return null;
	const lines = tableLines(ctx, block);
	const kinds = lines.map((line) => kindOf(line.textContent));
	const tables = tablesOf(kinds);
	return tables.length ? { lines, kinds, tables } : null;
}

/**
 * Inside a measure's layout: the tables that open a sheet and start above its edge, not marked yet (THE RULE OVER
 * A TABLE THAT OPENS A SHEET). The page's tables are looked for once a numbering, and each costs one read.
 */
function tablesAbove(ctx, plan, api) {
	if (!plan.grids) plan.grids = Array.from(ctx.text.querySelectorAll('table'));
	if (!plan.grids.length) return [];
	const { top } = ctx.doc.body.getBoundingClientRect();
	return plan.grids.filter((table) => {
		if (table.hasAttribute(MARKS.clear)) return false;
		const r = table.getClientRects()[0];
		return Boolean(r) && top - r.top > ABOVE_EDGE && api.colOfX(r.left) > 0;
	});
}

/**
 * Inside a measure's layout: the lines that open a later sheet in the body of a table, each with the
 * head lines to say again before it. `plan.listings` are the page's listings and `plan.tables` what was
 * read of each so far (both made by planBreaks for one numbering). A listing in one piece costs one read.
 * `above` on the Map: the tables to be marked (tablesAbove).
 */
export function readHeads(ctx, plan, api) {
	const wanted = new Map();
	wanted.above = tablesAbove(ctx, plan, api);
	for (const block of plan.listings) {
		if (block.getClientRects().length < 2) continue;
		let table = plan.tables.get(block);
		if (table === undefined) {
			table = readTable(ctx, block);
			plan.tables.set(block, table);
		}
		if (!table) continue;
		let column = null;
		table.lines.forEach((line, i) => {
			const r = line.getClientRects()[0];
			if (!r) return;
			const at = api.colOfX(r.left);
			if (column !== null && at > column) {
				const head = headFor(table.kinds, i, table.tables);
				if (head) wanted.set(line, head.map((k) => table.lines[k]));
			}
			column = at;
		});
	}
	return wanted;
}

/** A head line's copy: the line as it stands, marked, with no id in it. */
function copyOf(line) {
	const copy = line.cloneNode(true);
	copy.classList.add(HEAD_CLASS);
	copy.setAttribute('aria-hidden', 'true');
	copy.removeAttribute('id');
	for (const inner of Array.from(copy.querySelectorAll('[id]'))) inner.removeAttribute('id');
	return copy;
}

/** What a head line prints, or its copy, as text: every element of it in order, with its marks, its classes and its words. */
function printed(line) {
	return [line, ...Array.from(line.querySelectorAll('*'))].map((el) => {
		const marks = Array.from(el.attributes)
			.filter(({ name }) => name !== 'class' && !NOT_SAID.includes(name))
			.map(({ name, value }) => `${name}=${value}`);
		const kinds = Array.from(el.classList).filter((name) => name !== HEAD_CLASS);
		return [el.localName, ...marks.sort(), ...kinds.sort(), el.textContent].join(' ');
	}).join('\n');
}

/**
 * True for copies that say what the head lines say now, and as they say it. A page made again from an earlier
 * settle's notes (settle.js, SETTLED AGAIN) gets that settle's copies back, and they are the lines as they were
 * then: the notes are kept by how long the page's text is, not by what it says, so where the page had changed the
 * names of the columns in place by as many letters, the old names stood over the rows on the next sheet; and the
 * notes know nothing of a class, so a head line highlighted since was said again without its band. Asked here, of
 * the few lines that are copies, it costs nothing. (Notes kept by every word of the text would tell it too, for up
 * to 1.3 ms at every count of a long page, whether it has such a listing or not.)
 */
function saysAsNow(copies, head) {
	return copies.length === head.length && copies.every((copy, k) => printed(copy) === printed(head[k]));
}

/**
 * Makes the page's copies what `wanted` (readHeads) asks for: a group that stands before a line that no
 * longer opens a sheet goes, a line that opens one without a group gets its group, and a group that says
 * something else than its lines (saysAsNow) is made anew: a page made again is then not as its notes have it, and
 * is found out afresh. And marks the tables of `wanted.above`. `note(el, mark, why)` is the round's log. Returns how
 * many groups were put in or taken away and tables marked.
 */
export function writeHeads(ctx, wanted, note) {
	const { ledger, text: md } = ctx;
	// the groups that stand, by the line each stands before
	const stands = new Map();
	for (const copy of Array.from(md.querySelectorAll(`.${HEAD_CLASS}`))) {
		let line = copy.nextElementSibling;
		while (line && line.classList.contains(HEAD_CLASS)) line = line.nextElementSibling;
		if (!stands.has(line)) stands.set(line, []);
		stands.get(line).push(copy);
	}
	let changed = 0;
	for (const [line, copies] of stands) {
		if (line && wanted.has(line)) continue;
		const where = line || copies[0].parentElement;
		for (const copy of copies) ledger.remove(copy);
		note(where, `-${HEAD_CLASS}`, 'no sheet opens at this line of the listing any more');
		changed += 1;
	}
	for (const [line, head] of wanted) {
		const copies = stands.get(line) || [];
		if (copies.length && saysAsNow(copies, head)) continue;
		for (const copy of copies) ledger.remove(copy);
		for (const one of head) ledger.insert(copyOf(one), line.parentElement, line);
		note(line, HEAD_CLASS, 'a sheet opens here inside a table: its head is said again');
		changed += 1;
	}
	for (const table of wanted.above || []) {
		ledger.attr(table, MARKS.clear, '');
		note(table, MARKS.clear, 'it opens a sheet, and its rule lay on the edge');
		changed += 1;
	}
	return changed;
}

/** How many groups of copies stand in the page now. */
export function headCount(ctx) {
	let groups = 0;
	for (const copy of Array.from(ctx.text.querySelectorAll(`.${HEAD_CLASS}`))) {
		const before = copy.previousElementSibling;
		if (!before || !before.classList.contains(HEAD_CLASS)) groups += 1;
	}
	return groups;
}
