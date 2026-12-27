/**
 * furniture/links.js: the edition's own furniture: the link addresses at the end. Paper has no
 * links, so when the reader asks for notes (options.links 'notes') each link that leaves the
 * site gets a note number (data-pe-ref, which the stylesheet writes after the link's words) and
 * its address is listed at the end under that number. The same address twice keeps its first
 * number. A link inside a section the reader left out, or inside the engine's own nodes, gets
 * none, and neither does a link the paper does not show (WHICH LINKS).
 *
 * THE TWO PIECES
 *   linkNumbers   (id 'linknumbers', order 32) gives the links their numbers. A number takes room in its
 *                 line, so it stands there before anything asks how wide or how high a line is: the widths of the
 *                 tables (fit/columns.js, 33) are fixed, and a number that came after them fell under its word.
 *                 Every row of links on /docs/references/mysql was two lines high, and the page had 20 sheets for 16.
 *   links         (the default export, order 50) lists the addresses. Which link has which number is read off
 *                 the page: it is decided once, by the first piece, so the list and the numbers cannot disagree.
 *
 * WHAT AN ADDRESS IS
 *   The page's own answer is not asked (`link.href`): a link in a drawing answers with an object, and its number
 *   would never be drawn. The attribute is read against the page's address (addressOf): only http and https leave the
 *   site, whatever their case, with or without a scheme of their own (`//host/...`). What is printed of an address
 *   (listed) is what a reader types: no "https://", which every browser adds, but "http://" where that is the
 *   address; no name and password; and not the slash that ends its path, which changes nothing. Two addresses that
 *   print alike are one line of the list and have one number: a reader could not tell them apart
 *   (/docs/backtracking linked a problem with and without its last slash, as 9 and 16).
 *   In the list each address is a link to the whole of it (a.pe-end-link): a reader of the PDF goes there with a
 *   click, also where the address stands under a key and is no longer one piece of text. The whole: a name and
 *   password that the words leave out are in the link, as they are in the author's own link in the text, which the
 *   PDF holds as well.
 *
 * WHICH LINKS
 *   A number stands for words a reader of the paper can find. A link in a tab that is not printed, in a dropdown that
 *   prints shut, or in anything else the print's rules or the page's own do not display has no words there: with a
 *   number of its own the list would hold addresses that nothing on the sheets leads to (on /docs/references/pg-exercises
 *   50 of 66, the links of the tabs not chosen). So each link is asked whether it is displayed (shown()), as the page
 *   stands with the edition on: the paper forms have run by then, and the reader's choices are on the root. The
 *   stylesheets alone say what is displayed; nothing here repeats their rules. All links are asked before the first
 *   number is written: a number changes its line, and the browser would work the styles out again for each link asked
 *   after it. A browser that cannot be asked numbers every link, as before.
 *   What is asked is the page as the screen's rules have it, which is how the edition is entered. A link that only a
 *   site's own `@media print` rule displays (an answer a reader hid, which that site prints all the same) is therefore
 *   on the sheet without a number.
 *   A link whose words are its address already (saysItself) gets no number either: the list would say it a second time.
 *
 * THE CONTRACT OF A PIECE OF FURNITURE (registry.js runs it)
 *   id            also the key in the site's `forms` setting and in the diagnostics
 *   order         furniture pieces run in ascending order, after the paper forms and the fitting rules
 *   apply(ctx)    sync, through ctx.ledger only; it never fetches or waits
 *   facts(ctx)    optional: what was done, for the diagnostics (kept as ctx.facts.steps[id])
 *   A throw is caught by the registry: every change the piece made is taken back and the issue
 *   `failed:<id>` is logged.
 *
 * WHAT MOVED IN HERE (the prototype)
 *   print-poc.js:951-965     the note number on each outside link (data-pe-ref) and their list
 *   Option: links. Word key: paperLinks.
 *
 * WHERE THE LIST BREAKS
 *   A long one as the list of works does (furniture/references.js): two entries at least under its head and
 *   on its last sheet. A short one is not held whole, and one entry may stay with its head: what goes over the
 *   edge with the closing lines is then little enough for the last-sheet step to bring it back
 *   (measure/lastsheet.js looks at a last sheet up to a quarter full: LAST_FILL). Held together, the four links
 *   of /docs/software-engineering/sql/query-execution-order made a sixth sheet of 232 px, 12 over that, and it
 *   stayed; the 173 px of three of them come back, and the page has five. Its last entry is never alone with
 *   the closing lines all the same.
 *
 * A LONG LIST
 *   A reference sheet may have a link in every row of its tables: 277 on /docs/references/mysql, whose list was
 *   seven sheets of one address a line, each beginning as the one before it. Such a list is set as an index is:
 *   - IN COLUMNS (from COLUMNS_FROM addresses on) where that takes rows away: as many as leave the fewest rows, each
 *     step worth COLUMNS_SAVE of them, and only while COLUMNS_FIT of the addresses still stand on one line and
 *     hardly one (COLUMNS_LONG) takes more than two: a column of addresses that each run over reads worse than a
 *     longer list. An address is counted in the characters a line
 *     of that many columns holds (holdsOf: the stylesheet's sizes, repeated at the constants below; its face is of
 *     one width).
 *   - WITH KEYS (from KEYS_FROM on): what many addresses begin with stands once, over the list, under a letter in a
 *     box, and each of those addresses is the letter and what follows. A beginning ends after a slash or before a
 *     place in a page ('#'); it is worth a key where KEY_COVERS addresses or more have it and it is KEY_LEAST
 *     characters or longer, the one that saves the most characters first, KEYS_MOST at most; an address stands under
 *     the longest key it begins with. Keys only where they take KEYS_SAVE of the list's rows away: a reader then
 *     reads two things for one address, and that is worth sheets, not lines.
 *   The numbers stay in the order of the text, so a note is found by its number as before. setting() decides all
 *   of it from the addresses alone, and is pure.
 *   An address that runs over breaks where a reader can tell it was broken, in one column as in several (addressLine).
 *
 * A LIST THAT MAY GIVE
 *   A list in one column reads best, and stays so wherever its sheets are printed anyway. Where the page ends a
 *   few lines into a new sheet, though, the list in two columns can be what brings them back, and it is the
 *   edition's own: no change to the page is smaller. So a list of MAY_FROM addresses or more says that it may stand
 *   in two columns (`may`, the list's data-pe-end-may) where MAY_FIT of them still stand on one line each, hardly
 *   one (MAY_LONG) takes more than two, and rows are saved at all; measure/lastsheet.js sets it so where that, and
 *   nothing milder, saves the last sheet. (/docs/dp ended with two of its 22 addresses and the closing lines on a
 *   37th sheet; half of them stand on one line in two columns, and the page has 36.)
 *
 * HOW TO CHANGE IT
 *   Which links get a note: noted(), and shown() for what the paper displays; what counts as an address and how
 *   it is printed: addressOf() and listed(). What a line of the list holds: apply() of the second piece. To change when
 *   one runs among the furniture: its `order` (the end matter runs in the order it prints; the numbers come before
 *   fit/columns.js, and after the pieces that say what is not printed). A site switches both off with
 *   `forms: { links: false }`. How a long list is set: the constants below; the look of columns and keys is the
 *   stylesheet's (css/print/_furniture.scss: data-pe-end-cols, .pe-end-keys, .pe-key). Which list may give for a
 *   last sheet: MAY_FROM, MAY_FIT, MAY_LONG (mayFor); when it does is measure/lastsheet.js's.
 */

import { readMargins, textArea } from '../measure/constants.js';
import { isOurs } from '../page.js';
import { endSection } from './references.js';
import { basePt, build, pageInfo } from './title.js';

/** The number of a link's note, on the link: the stylesheet writes it (css/print/_type.scss). */
const NUMBER = 'data-pe-ref';

/** A list of this many addresses or more may be set in columns... */
export const COLUMNS_FROM = 12;
/** ...up to this many... */
const COLUMNS_MOST = 3;
/** ...each step where it takes this share of the rows away... */
const COLUMNS_SAVE = 0.2;
/** ...and leaves this share of the addresses on one line each... */
const COLUMNS_FIT = 0.75;
/** ...and no more than this share on more than two (one address may always: a short list has one long address in it more often than not). */
const COLUMNS_LONG = 0.05;

/** A list in one column of this many addresses or more may stand in two to save the page's last sheet (A LIST THAT MAY GIVE)... */
export const MAY_FROM = 4;
/** ...where this share of them still stand on one line each... */
const MAY_FIT = 0.5;
/** ...and no more than this share take more than two (one address may always). */
const MAY_LONG = 0.2;

/** From this many addresses on, what many of them begin with may stand once, under a key. */
export const KEYS_FROM = 40;
/** A beginning is worth a key where this many addresses have it... */
const KEY_COVERS = 8;
/** ...and it is this many characters at least. */
const KEY_LEAST = 12;
/** No more keys than this: they are read as a small table, in the order of the alphabet. */
export const KEYS_MOST = 8;
/** The keys are used where they take this share of the list's rows away. */
const KEYS_SAVE = 0.3;
/** What a key takes in a line, in characters of the address: its letter in its box and the space after it. */
const KEY_ROOM = 3;
/** What a key's own line costs, in characters saved: about a row of the list. */
const KEY_LINE = 96;
/** Where a beginning may end: after a slash, or after the sign that leads to a place in a page. */
const KEY_ENDS = /[/#]/g;

/**
 * The stylesheet's sizes for a line of the list (css/print/_furniture.scss, .pe-end): the gap between two columns
 * and between a number and its address (pt), the number's column (em of the line), the line's type as a share of
 * the running text's and the address's as a share of the line's; and how wide a character of the address's face
 * is, as a share of its size (a face of one width: IBM Plex Mono's 0.6, as of nearly every such face).
 */
const SHEET = Object.freeze({ columnGap: 18, numberGap: 7, numberEm: 2, line: 0.86, url: 0.92, advance: 0.6 });

/** The letter of a key: A for the first. */
const letter = (at) => String.fromCharCode(65 + at);

/** How many rows a list takes in `columns` columns that hold `holds` characters a line, by its addresses' lengths. */
function rowsOf(lengths, columns, holds) {
	const most = Math.max(1, holds);
	return Math.ceil(lengths.reduce((sum, length) => sum + Math.max(1, Math.ceil(length / most)), 0) / columns);
}

/** The columns that leave a list of such lengths the fewest rows (see A LONG LIST): { columns, rows }. */
function columnsFor(lengths, holds) {
	let best = { columns: 1, rows: rowsOf(lengths, 1, holds(1)) };
	if (lengths.length < COLUMNS_FROM) return best;
	for (let columns = 2; columns <= COLUMNS_MOST; columns += 1) {
		const most = holds(columns);
		const rows = rowsOf(lengths, columns, most);
		if (rows > best.rows * (1 - COLUMNS_SAVE)) break;
		if (lengths.filter((length) => length <= most).length < lengths.length * COLUMNS_FIT) break;
		if (lengths.filter((length) => length > 2 * most).length > Math.max(1, lengths.length * COLUMNS_LONG)) break;
		best = { columns, rows };
	}
	return best;
}

/** The columns a list in one column may be set in to save a last sheet: 2, or 0 where it may not (see A LIST THAT MAY GIVE). */
function mayFor(lengths, holds) {
	if (lengths.length < MAY_FROM) return 0;
	const most = holds(2);
	if (rowsOf(lengths, 2, most) >= rowsOf(lengths, 1, holds(1))) return 0;
	if (lengths.filter((length) => length <= most).length < lengths.length * MAY_FIT) return 0;
	if (lengths.filter((length) => length > 2 * most).length > Math.max(1, lengths.length * MAY_LONG)) return 0;
	return 2;
}

/**
 * An address's words for a line of the list: they may break after a slash, and before a hyphen, a full stop, an
 * underline or the sign that leads to a place in a page, as a reader can tell such a break from the address's own
 * signs; never after a hyphen, which would read as a break mark (it is held to what follows it: .pe-nobr). (In one
 * column an address broke after a slash only, and a long last part wherever the line ended: "here-s-wha" and
 * "t-we-found" on /docs/noteworthy-books/bctci/highlights.)
 */
function addressLine(doc, words) {
	const pieces = [];
	// (a hyphen takes the sign behind it along whatever it is but a slash, which nothing parts it from: "a-_b" is "a" and "-_b", never "a-" and "_b")
	for (const piece of String(words).match(/\/|-+[^-/]?|[#_.]|[^/#_.-]+/g) || []) {
		if (piece === '/') pieces.push('/', doc.createElement('wbr'));
		else if (piece.startsWith('-')) pieces.push(pieces.length ? doc.createElement('wbr') : null, build(doc, 'span', { class: 'pe-nobr' }, [piece]));
		else if (piece.length === 1 && '#_.'.includes(piece)) pieces.push(pieces.length ? doc.createElement('wbr') : null, piece);
		else pieces.push(piece);
	}
	return build(doc, 'span', { class: 'pe-addr' }, pieces);
}

/** The beginnings worth a key, in the order of the alphabet (see A LONG LIST). */
function keysFor(addresses) {
	// every beginning an address has, with the addresses that have it
	const begins = new Map();
	addresses.forEach((words, at) => {
		for (const hit of words.matchAll(KEY_ENDS)) {
			const end = hit.index + 1;
			if (end < KEY_LEAST || end >= words.length) continue;
			const begin = words.slice(0, end);
			if (!begins.has(begin)) begins.set(begin, []);
			begins.get(begin).push(at);
		}
	});
	// (how long the key is that each address stands under so far)
	const under = addresses.map(() => 0);
	const chosen = [];
	while (chosen.length < KEYS_MOST) {
		let best = null;
		for (const [begin, having] of begins) {
			if (chosen.includes(begin)) continue;
			let covers = 0;
			let gain = -KEY_LINE;
			for (const at of having) {
				if (under[at] >= begin.length) continue;
				covers += 1;
				gain += begin.length - under[at] - (under[at] ? 0 : KEY_ROOM);
			}
			if (covers < KEY_COVERS || gain <= 0) continue;
			if (!best || gain > best.gain || (gain === best.gain && begin < best.begin)) best = { begin, having, gain };
		}
		if (!best) break;
		chosen.push(best.begin);
		for (const at of best.having) under[at] = Math.max(under[at], best.begin.length);
	}
	// (a key the longer ones have left with too few addresses goes again, and its addresses stand under a shorter one, or whole)
	for (;;) {
		const used = new Map(chosen.map((begin) => [begin, 0]));
		for (const words of addresses) {
			const key = keyOf(words, chosen);
			if (key) used.set(key, used.get(key) + 1);
		}
		const idle = chosen.find((begin) => used.get(begin) * (begin.length - KEY_ROOM) <= KEY_LINE);
		if (!idle) break;
		chosen.splice(chosen.indexOf(idle), 1);
	}
	return chosen.sort();
}

/** The longest of `keys` that `words` begins with and goes on after; null where there is none. */
function keyOf(words, keys) {
	let found = null;
	for (const key of keys) {
		if (words.length > key.length && words.startsWith(key) && (!found || key.length > found.length)) found = key;
	}
	return found;
}

/**
 * How a list of addresses is set (see A LONG LIST): { columns, keys: [beginning, ...], entries: [{ key, words }] },
 * `key` the index of the entry's key (-1 for an address that stands whole) and `words` what is printed after it.
 * A list that stands in one column without keys and may stand in two says so: `may: 2` (A LIST THAT MAY GIVE).
 * `addresses` are the addresses as they are printed, in the list's order; `holds(columns)` says how many characters
 * a line of a list in that many columns holds.
 */
export function setting(addresses, holds) {
	const whole = addresses.map((words) => ({ key: -1, words }));
	const lengths = addresses.map((words) => words.length);
	const plain = columnsFor(lengths, holds);
	const may = plain.columns === 1 ? mayFor(lengths, holds) : 0;
	const unkeyed = { columns: plain.columns, keys: [], entries: whole, ...(may ? { may } : {}) };
	if (addresses.length < KEYS_FROM) return unkeyed;
	const keys = keysFor(addresses);
	if (!keys.length) return unkeyed;
	const entries = addresses.map((words) => {
		const key = keyOf(words, keys);
		return key ? { key: keys.indexOf(key), words: words.slice(key.length) } : { key: -1, words };
	});
	const keyed = columnsFor(entries.map((entry) => entry.words.length + (entry.key < 0 ? 0 : KEY_ROOM)), holds);
	if (keyed.rows + keys.length > plain.rows * (1 - KEYS_SAVE)) return unkeyed;
	return { columns: keyed.columns, keys, entries };
}

/** How many characters of an address a line holds in a list of so many columns, on the paper and at the size in force. */
function holdsOf(ctx) {
	const across = textArea(ctx.options, readMargins(ctx.win, ctx.doc.documentElement)).w * 0.75;
	const line = basePt(ctx.options) * SHEET.line;
	return (columns) => Math.floor(((across - (columns - 1) * SHEET.columnGap) / columns - SHEET.numberEm * line - SHEET.numberGap) / (line * SHEET.url * SHEET.advance));
}

/** The address a link leads to, as a URL read against the page's own; null for one that is none on the web, or in a drawing (WHAT AN ADDRESS IS). */
export function addressOf(link, page) {
	try {
		if (typeof link.href !== 'string') return null;
		const url = new URL(String(link.getAttribute('href') || '').trim(), page);
		return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
	} catch {
		return null;
	}
}

/** An address as the list prints it (WHAT AN ADDRESS IS). */
export function listed(url) {
	const address = new URL(url);
	address.username = '';
	address.password = '';
	const words = address.href.replace(/^https:\/\//, '');
	return address.search || address.hash ? words : words.replace(/\/$/, '');
}

/** True for a link that gets a note: it is printed as the page's own (where it leads is asked by addressOf). */
function noted(link) {
	return !isOurs(link) && !link.closest('[data-pe-skip]');
}

/** True for a link that is displayed as the page stands (WHICH LINKS); a browser that cannot say counts as yes. */
function shown(link) {
	return typeof link.checkVisibility !== 'function' || link.checkVisibility({ visibilityProperty: true });
}

/** An address without what a reader leaves out when writing it: the scheme, and one slash at its end. */
const bare = (text) => String(text).trim().replace(/^https?:\/\//i, '').replace(/\/$/, '');

/** True for a link whose words are its address already (WHICH LINKS): `words` as the list would print it. */
export function saysItself(link, words) {
	return bare(link.textContent || '') === bare(words);
}

/** See THE TWO PIECES. */
export const linkNumbers = {
	id: 'linknumbers',
	order: 32,

	apply(ctx) {
		// (without the list a number would lead nowhere)
		if (ctx.options.links !== 'notes' || (ctx.config.forms || {}).links === false) return;
		const page = pageInfo(ctx).url;
		const host = new URL(page).host;
		const numbers = new Map();
		// (every link is asked before the first number is written: WHICH LINKS)
		const printed = [];
		for (const link of Array.from(ctx.text.querySelectorAll(ctx.sel.html.link))) {
			const url = noted(link) ? addressOf(link, page) : null;
			if (!url || url.host === host || !shown(link)) continue;
			const words = listed(url);
			if (!saysItself(link, words)) printed.push([link, words]);
		}
		for (const [link, words] of printed) {
			if (!numbers.has(words)) numbers.set(words, numbers.size + 1);
			ctx.ledger.attr(link, NUMBER, String(numbers.get(words)));
		}
	},
};

export default {
	id: 'links',
	order: 50,

	apply(ctx) {
		if (ctx.options.links !== 'notes') return;
		const { doc, ledger } = ctx;
		const page = pageInfo(ctx).url;
		// (in the order of the text, which is the order of the numbers; a number's address is its first link's)
		const addresses = new Map();
		for (const link of ctx.text.querySelectorAll(`[${NUMBER}]`)) {
			const url = addressOf(link, page);
			if (url && !addresses.has(link.getAttribute(NUMBER))) addresses.set(link.getAttribute(NUMBER), url.href);
		}
		if (!addresses.size) return;
		const numbers = Array.from(addresses.keys());
		const hrefs = Array.from(addresses.values());
		const set = setting(hrefs.map(listed), holdsOf(ctx));
		const mark = (key) => build(doc, 'b', { class: 'pe-key' }, [letter(key)]);
		const words = (text) => build(doc, 'i', { class: 'pe-url' }, [addressLine(doc, text)]);
		// (the address is a link to the whole of it, whatever part of it stands here)
		const items = set.entries.map((entry, at) => build(doc, 'li', null, [
			build(doc, 'b', null, [numbers[at]]),
			build(doc, 'span', { class: 'pe-end-words', ...(entry.key < 0 ? {} : { 'data-pe-keyed': '' }) }, [entry.key < 0 ? null : mark(entry.key), build(doc, 'a', { class: 'pe-end-link', href: hrefs[at] }, [words(entry.words)])]),
		]));
		// (the keys: one line each, the letter and the beginning it stands for)
		const lead = set.keys.length ? build(doc, 'div', { class: 'pe-end-keys' }, set.keys.map((begin, key) => build(doc, 'div', { class: 'pe-end-key' }, [mark(key), words(begin)]))) : null;
		ledger.insert(endSection(doc, ctx.t('paperLinks'), items, { whole: false, lead, columns: set.columns, may: set.may || 0 }), ctx.text);
	},

	facts(ctx) {
		const list = ctx.text.querySelector('.pe-end ol[data-pe-end-cols]');
		const keys = ctx.text.querySelectorAll('.pe-end-key').length;
		return { noted: ctx.text.querySelectorAll(`[${NUMBER}]`).length, ...(list ? { columns: Number(list.getAttribute('data-pe-end-cols')) } : {}), ...(keys ? { keys } : {}) };
	},
};
