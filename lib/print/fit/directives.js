/**
 * fit/directives.js: marked lines of code that the site's code blocks did not read. The sites
 * colour lines of a listing with directives, each a comment alone on its line: `highlight-next-line`,
 * or `highlight-start` and `highlight-end` around a run of lines, and the same for five more kinds
 * (ctx.sel.hooks.wiring.magicComments). Docusaurus takes such a line out of the code and gives the
 * lines it points at the class of the kind. It knows the comments of each language by a table of its own,
 * though, and that table leaves some out: an sql block's `#`. A directive written in one of those stays in
 * the listing as text and marks nothing: a grey line of machine words, twenty-six of them on one page,
 * and no sign of the lines they meant.
 *
 * On paper such a directive does what it says: its line is left out (data-pe-hide="directive") and the
 * lines it points at get the kind's class, so the stylesheet draws them as any marked line
 * (css/print/_code.scss). In a numbered listing the numbers run on as if the line were not there, as they
 * do where Docusaurus reads one. The page itself is not repaired: the screen still shows the
 * directives as text, and the issue `unread-directives` says so, with counts, to who reads the report.
 *
 * WHICH LINES ARE MARKED  What Docusaurus's own reading would mark, its odd cases included (theme-common >
 *   lib/utils/codeBlockUtils.js > parseCodeLinesFromContent), so that a listing prints the same before and after
 *   its author mends the comments: an end without a start marks from the first line, or from the last
 *   start of its kind; a start without an end marks nothing; a second start of a kind moves the first; an end right
 *   after its start marks the line on either side; kinds may overlap, and a line may carry more than one.
 *   __tests__/directives.test.mjs runs Docusaurus's own function beside this one.
 *
 * WHERE NOT  In a language that is not in UNREAD: above all in Markdown, where a directive is an example of how
 *   to write one and is meant to be read.
 *
 * ORDER  Before fit/code.js, which counts a listing's lines, measures them and says where it may break.
 *
 * HOW TO CHANGE IT
 *   A comment Docusaurus passes over in another language: a line in UNREAD, only where the marker does start a
 *   comment of that language. A new kind of marked line: shared/wiring/index.cjs, and its copy in selectors.js
 *   (a test holds the two equal). A site switches this rule off with `forms: { directives: false }`: its
 *   directives then print as the text they are on the screen.
 */

import { isOurs } from '../page.js';

/**
 * The comment markers of a language that Docusaurus does not look for in it: each is a comment to the
 * end of the line. MySQL's `#` in sql, where Docusaurus reads `--` and slash-star comments only.
 */
export const UNREAD = Object.freeze({ sql: Object.freeze(['#']) });

/** What the directives' lines are marked with. */
const LEFT_OUT = 'directive';

/** Text as part of a pattern, each character standing for itself. */
function literally(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Every directive's text, with the class it gives and what it does: { className, role: 'line' | 'start' | 'end' }. */
function rolesOf(kinds) {
	const roles = new Map();
	for (const { className, line, block } of kinds) {
		roles.set(line, { className, role: 'line' });
		roles.set(block.start, { className, role: 'start' });
		roles.set(block.end, { className, role: 'end' });
	}
	return roles;
}

/** The whole numbers from one to another, both counted in, in either direction (Docusaurus writes a range and has it read so). */
function fromTo(from, to) {
	const step = from <= to ? 1 : -1;
	const all = [];
	for (let n = from; n !== to + step; n += step) all.push(n);
	return all;
}

/**
 * The directives in the lines of a listing, read as Docusaurus reads them: { out, marks }, `out` the places of the
 * directives' own lines and `marks` a Map from a line's place to the classes it gets; or null when no line is one.
 * `texts` are the lines' texts, `kinds` the site's kinds of marked line (each { className, line, block: { start,
 * end } }) and `markers` what starts a comment here.
 */
export function readDirectives(texts, kinds, markers) {
	const roles = rolesOf(kinds);
	const directive = new RegExp(`^\\s*(?:${markers.map(literally).join('|')})\\s*(${Array.from(roles.keys(), literally).join('|')})\\s*$`);
	const out = [];
	// (Lines are counted as Docusaurus counts them: without the directives, from 0. kept[n] is the place of line n.)
	const kept = [];
	const opened = new Map();
	const numbers = new Map(kinds.map(({ className }) => [className, []]));
	texts.forEach((text, at) => {
		const found = directive.exec(text);
		if (!found) {
			kept.push(at);
			return;
		}
		out.push(at);
		const { className, role } = roles.get(found[1]);
		if (role === 'line') numbers.get(className).push(kept.length);
		else if (role === 'start') opened.set(className, kept.length);
		else numbers.get(className).push(...fromTo(opened.get(className) || 0, kept.length - 1));
	});
	if (out.length === 0) return null;
	const marks = new Map();
	for (const [className, lines] of numbers) {
		for (const n of lines) {
			if (kept[n] === undefined) continue;
			const names = marks.get(kept[n]) || [];
			if (!names.includes(className)) names.push(className);
			marks.set(kept[n], names);
		}
	}
	return { out, marks };
}

/** The page's own listings in a language of UNREAD that hold such a directive: [{ block, language, lines, found }]. */
function listingsWithDirectives(ctx) {
	const { docusaurus, prism, hooks } = ctx.sel;
	const named = new RegExp(`${hooks.docusaurus.codeLanguagePrefix}([\\w-]+)`);
	const all = [];
	for (const block of ctx.text.querySelectorAll(docusaurus.codeBlock)) {
		const language = ((named.exec(block.className) || [])[1] || '').toLowerCase();
		if (!Object.hasOwn(UNREAD, language) || isOurs(block)) continue;
		const lines = Array.from(block.querySelectorAll(prism.line));
		const found = readDirectives(lines.map((line) => line.textContent), hooks.wiring.magicComments, UNREAD[language]);
		if (found) all.push({ block, language, lines, found });
	}
	return all;
}

/** Tells who reads the report that a page writes directives its language's reader passes over: one issue a language, counts only. */
function tell(ctx, listings) {
	for (const language of Object.keys(UNREAD)) {
		const of = listings.filter((one) => one.language === language);
		if (of.length === 0) continue;
		const lines = of.reduce((sum, { found }) => sum + found.out.length, 0);
		ctx.log.issue('unread-directives', 'info', { language, lines, listings: of.length });
	}
}

export default {
	id: 'directives',
	order: 5,

	apply(ctx) {
		const started = ctx.win.performance.now();
		const listings = listingsWithDirectives(ctx);
		for (const { lines, found } of listings) {
			for (const at of found.out) ctx.ledger.attr(lines[at], 'data-pe-hide', LEFT_OUT);
			for (const [at, names] of found.marks) ctx.ledger.cls(lines[at], names);
		}
		tell(ctx, listings);
		const entries = listings.map(({ block, found }) => ({ el: ctx.log.el(block), directives: found.out.length, marked: found.marks.size }));
		ctx.log.step('fit:directives', ctx.win.performance.now() - started, { listings: entries });
	},
};
