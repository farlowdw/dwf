/**
 * diagnostics/format.js: the text of a diagnostic report, written and read back by this one
 * module in the browser (report.js writes it) and in Node (scripts/print-report.mjs and the proof
 * command read it). Pure: no DOM, no clock; __tests__/format.test.mjs holds the two directions to
 * each other.
 *
 * THE FORMAT (SPEC section 7.2)
 *   Plain UTF-8. The first line is REPORT_FIRST_LINE: the format and its version. Every other
 *   line is `<tag><TAB><one JSON object>`, or a comment that starts with #. The tags, in the
 *   order they are written, are TAGS: env, page, options, note, flag*, issue*, step*, form*,
 *   sheet*, block*, style*, console*, end (* as many as there are). A top-level field whose
 *   value is null is left out, so a reader takes a missing field as null. The last line, end,
 *   says how many lines came before it: a file cut short has no end, or one that does not add up.
 *   A line with a tag the reader does not know is kept (`other`), a line it cannot read is kept
 *   too (`bad`): neither stops the reading.
 *
 * WHAT IS CAPPED (LIMITS)
 *   A block's text to `snippet` characters, every other text to `text`; every list to `list`
 *   items and every repeated tag to its own number; the whole file to `bytes`. Past that, block
 *   records far from what the report is about (a flag, an issue) go first, then lines from the
 *   end; the end line says what was left out (`cut`). Issues past their number are chosen by
 *   keepIssues(): the repeats of the most frequent code go first, and `cut.issueCodes` says how
 *   many lines of each code were left out. Steps past their number are chosen by keepSteps(): the
 *   kind with the most lines (a settle's measures, one line each) loses lines from its middle, so
 *   what a count says last (its spaces, its settle, the preview) is always there; `cut.stepNames`
 *   says how many lines of each kind were left out.
 *
 * NO TEXT
 *   formatReport(report, { text: false }) leaves out every word of the page: the block snippets,
 *   the page title, any field named in WORD_FIELDS, and tab labels among the options (their count
 *   stays). Ids are a page's words too (a site writes them from its headings): in an element's
 *   name (NAME_FIELDS), among the sections and turned options and as keys of the pages option,
 *   each id is written as idToken() writes it, the same token for the same id in every report.
 *   The page's address stays. The reader's note and the browser's messages are not the page's
 *   and stay. The env line says which kind of report it is (`pageText`).
 *
 * HOW TO CHANGE IT
 *   A new kind of line: one row in TAGS (its place in the order, whether it repeats, its cap).
 *   A new field needs nothing here. A field that holds words of the page: WORD_FIELDS. A change
 *   an older reader cannot follow (a field renamed or a meaning changed, never a field added)
 *   raises VERSION; parseReport keeps reading the old number.
 */

/** The format's version: the number in the first line. */
export const VERSION = 1;

/** The line every report opens with. */
export const REPORT_FIRST_LINE = `# print-edition-report ${VERSION}`;

/** The first line of any version of the format. */
const FIRST_LINE = /^# print-edition-report (\d+)\s*$/;

/**
 * The lines of a report, in their order: the tag, the key of the report object that holds it,
 * and for a tag that repeats the most lines it may have.
 */
export const TAGS = Object.freeze([
	{ tag: 'env', key: 'env' },
	{ tag: 'page', key: 'page' },
	{ tag: 'options', key: 'options' },
	{ tag: 'note', key: 'note' },
	{ tag: 'flag', key: 'flags', most: 50 },
	{ tag: 'issue', key: 'issues', most: 500 },
	{ tag: 'step', key: 'steps', most: 400 },
	{ tag: 'form', key: 'forms', most: 100 },
	{ tag: 'sheet', key: 'sheets', most: 2000 },
	{ tag: 'block', key: 'blocks', most: 5000 },
	{ tag: 'style', key: 'styles', most: 60 },
	{ tag: 'console', key: 'console', most: 60 },
	{ tag: 'end', key: 'end' },
]);

/** The caps: characters of a block's text and of any other text, items of a list, bytes of the file. */
export const LIMITS = Object.freeze({ snippet: 60, text: 300, list: 200, depth: 6, bytes: 512 * 1024 });

/** How many blocks on each side of a flagged or named block stay when the file must be cut. */
const NEAR = 3;

/** Fields that hold words of the page, left out of a report without text. */
export const WORD_FIELDS = Object.freeze(['text', 'title', 'label', 'labels', 'alt', 'caption', 'summary', 'snippet']);

/** Fields that hold an element's name (page.js), whose id a report without text writes as a token. */
export const NAME_FIELDS = Object.freeze(['el', 'name', 'next', 'chain']);

/** The records whose words are the reader's own or the browser's, kept in a report without text. */
const OWN_WORDS = new Set(['note', 'console']);

/** The id at the start of a name: '#window-frame' of '#window-frame/table[2]' (page.js, parseName). */
const NAME_ID = /^#([^/>]+)/;

/**
 * An id as a report without text writes it: a tilde and a short hash (FNV-1a), the same for the
 * same id, with no word of it. A name holding it is found on the page by hashing the page's ids.
 */
export function idToken(id) {
	let hash = 0x811c9dc5;
	for (const char of String(id)) hash = Math.imul(hash ^ char.codePointAt(0), 0x01000193) >>> 0;
	return `~${hash.toString(36)}`;
}

/** A name with its id as idToken() writes it, so '#window-frame/table[2]' gives '#~1ab2c3/table[2]'. */
function nameToken(name) {
	return typeof name === 'string' ? name.replace(NAME_ID, (_, id) => `#${idToken(id)}`) : name;
}

/** The options of a report without text: tab labels as their count, ids as tokens. */
function wordlessOptions(effective) {
	const out = { ...effective };
	if (Array.isArray(out.tabsOff)) out.tabsOff = out.tabsOff.length;
	if (Array.isArray(out.sections)) out.sections = out.sections.map(idToken);
	if (Array.isArray(out.turned)) out.turned = out.turned.map(nameToken);
	if (out.pages && typeof out.pages === 'object') out.pages = Object.fromEntries(Object.entries(out.pages).map(([id, sheet]) => [idToken(id), sheet]));
	return out;
}

const ELLIPSIS = '…';

/** A text cut to `most` characters. */
function clip(text, most) {
	return text.length > most ? `${text.slice(0, most - 1)}${ELLIPSIS}` : text;
}

/**
 * A value made safe for one JSON line: texts cut, numbers rounded to hundredths, lists cut, nodes,
 * functions and anything too deep left out. `words` false drops the fields in WORD_FIELDS.
 */
function plain(value, { most, words, depth }) {
	if (value === null || value === undefined) return null;
	if (typeof value === 'string') return clip(value, most);
	if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value * 100) / 100 : null;
	if (typeof value === 'boolean') return value;
	if (typeof value !== 'object' || depth >= LIMITS.depth || value.nodeType !== undefined) return null;
	const inner = { most: LIMITS.text, words, depth: depth + 1 };
	if (value instanceof Map) return plain(Object.fromEntries(value), { most, words, depth });
	if (Array.isArray(value) || value instanceof Set) {
		return Array.from(value).slice(0, LIMITS.list).map((item) => plain(item, inner));
	}
	const out = {};
	for (const [key, item] of Object.entries(value)) {
		if (!words && WORD_FIELDS.includes(key)) continue;
		const safe = plain(!words && NAME_FIELDS.includes(key) ? named(item) : item, inner);
		if (safe !== null) out[key] = safe;
	}
	return out;
}

/** A name, or a list of names, with their ids as tokens. */
function named(value) {
	return Array.isArray(value) ? value.map(nameToken) : nameToken(value);
}

/** One record as its JSON: a block's text to the snippet's length, words left out where asked. */
function recordJson(tag, record, words) {
	const keepWords = words || OWN_WORDS.has(tag);
	const given = tag === 'options' && !words && record && record.effective ? { ...record, effective: wordlessOptions(record.effective) } : record;
	const out = {};
	for (const [key, value] of Object.entries(given || {})) {
		if (!keepWords && WORD_FIELDS.includes(key)) continue;
		const most = tag === 'block' && key === 'text' ? LIMITS.snippet : LIMITS.text;
		const safe = plain(!keepWords && NAME_FIELDS.includes(key) ? named(value) : value, { most, words: keepWords, depth: 0 });
		if (safe !== null) out[key] = safe;
	}
	return JSON.stringify(out);
}

/** The block indexes a report is about: those flagged and those an issue names. */
function namedBlocks(report) {
	const named = new Set();
	for (const flag of report.flags || []) if (Number.isInteger(flag && flag.block)) named.add(flag.block);
	for (const issue of report.issues || []) for (const i of (issue && issue.blocks) || []) named.add(i);
	return named;
}

/** True for a block near one the report is about. */
function isNear(block, named) {
	if (!block || !Number.isInteger(block.i)) return false;
	for (let i = block.i - NEAR; i <= block.i + NEAR; i += 1) if (named.has(i)) return true;
	return false;
}

/**
 * The issues kept when there are more than `most`: what tells most stays. The repeats of the most
 * frequent code are cut first, one line at a time, so a flood of one code (508 lines cut from one
 * print, every true note among them) never buries a code that comes a few times; within a code,
 * its first line on each sheet stays before any second one. The lines kept keep their order
 * (report.js: the most severe first, then by sheet). Returns { kept, cut: { code: lines left out } }.
 */
export function keepIssues(issues, most) {
	if (issues.length <= most) return { kept: issues, cut: {} };
	const byCode = new Map();
	const onSheet = new Map();
	issues.forEach((issue, at) => {
		const code = String((issue && issue.code) || '');
		const key = `${code}\t${issue && issue.sheet}`;
		const nth = onSheet.get(key) || 0;
		onSheet.set(key, nth + 1);
		if (!byCode.has(code)) byCode.set(code, []);
		byCode.get(code).push({ at, nth });
	});
	// (how many lines of each code stay: the code with the most loses one, as often as there are lines
	// too many; of two with as many, the one written later, the less severe, loses it)
	const room = new Map(Array.from(byCode, ([code, list]) => [code, list.length]));
	for (let over = issues.length - Math.max(0, most); over > 0; over -= 1) {
		let top = null;
		for (const [code, n] of room) if (top === null || n >= room.get(top)) top = code;
		room.set(top, room.get(top) - 1);
	}
	const keep = new Set();
	const cut = {};
	for (const [code, list] of byCode) {
		const stays = room.get(code);
		if (stays < list.length) cut[code] = list.length - stays;
		list.slice().sort((a, b) => a.nth - b.nth || a.at - b.at).slice(0, stays).forEach((line) => keep.add(line.at));
	}
	return { kept: issues.filter((_, at) => keep.has(at)), cut };
}

/**
 * The steps kept when there are more than `most`. Most of a count's steps are its measures, one line each
 * ('measure#n'), and what tells most of the count comes last: what was asked of its last sheet and its spaces,
 * the settle with its sheets and its time, the preview. (Kept from the front, as every repeated line was, a
 * count of 226 steps on a public page lost those: the report ended on 'measure#154'.) So the kind with the most
 * lines loses one, as often as there are lines too many, and loses them from its MIDDLE: its first lines stay
 * and its last ones, as many of each. A kind is a step's name without its number. The lines kept keep their
 * order. Returns { kept, cut: { kind: lines left out } }.
 */
export function keepSteps(steps, most) {
	if (steps.length <= most) return { kept: steps, cut: {} };
	const byKind = new Map();
	steps.forEach((step, at) => {
		const kind = String((step && step.name) || '').replace(/#\d+$/, '');
		if (!byKind.has(kind)) byKind.set(kind, []);
		byKind.get(kind).push(at);
	});
	// (how many lines of each kind stay; of two with as many, the one that came first loses the line)
	const room = new Map(Array.from(byKind, ([kind, list]) => [kind, list.length]));
	for (let over = steps.length - Math.max(0, most); over > 0; over -= 1) {
		let top = null;
		for (const [kind, n] of room) if (top === null || n > room.get(top)) top = kind;
		room.set(top, room.get(top) - 1);
	}
	const keep = new Set();
	const cut = {};
	for (const [kind, list] of byKind) {
		const stays = room.get(kind);
		if (stays < list.length) cut[kind] = list.length - stays;
		const first = Math.ceil(stays / 2);
		for (const at of list.slice(0, first)) keep.add(at);
		for (const at of list.slice(list.length - (stays - first))) keep.add(at);
	}
	return { kept: steps.filter((_, at) => keep.has(at)), cut };
}

/** The lines of every record but the end, each with its tag. */
function recordLines(report, words, keepBlock) {
	const lines = [];
	const cut = {};
	for (const { tag, key, most } of TAGS) {
		if (tag === 'end') continue;
		const value = report[key];
		if (value === null || value === undefined) continue;
		const records = most ? (Array.isArray(value) ? value : [value]) : [value];
		let kept = tag === 'block' ? records.filter(keepBlock) : records;
		if (kept.length < records.length) cut[tag] = records.length - kept.length;
		if (most && kept.length > most) cut[tag] = (cut[tag] || 0) + kept.length - most;
		if (tag === 'issue' && most && kept.length > most) {
			const chosen = keepIssues(kept, most);
			kept = chosen.kept;
			cut.issueCodes = chosen.cut;
		}
		if (tag === 'step' && most && kept.length > most) {
			const chosen = keepSteps(kept, most);
			kept = chosen.kept;
			cut.stepNames = chosen.cut;
		}
		for (const record of most ? kept.slice(0, most) : kept) lines.push(`${tag}\t${recordJson(tag, record, words)}`);
	}
	return { lines, cut };
}

/** The size of a text in UTF-8 bytes. */
function bytesOf(text) {
	let bytes = 0;
	for (const char of text) {
		const code = char.codePointAt(0);
		bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
	}
	return bytes;
}

/**
 * The report as text. `report` holds the records by key (TAGS): env, page, options and note are
 * objects, the rest lists. `text` false writes no word of the page; `ms` is how long gathering
 * took, for the end line; `comments`, lines that start with #, go right under the first line.
 */
export function formatReport(report = {}, { text = true, ms = null, comments = [] } = {}) {
	const words = text !== false;
	const given = { ...report, env: { ...(report.env || {}), pageText: words } };
	const notes = comments.filter((line) => typeof line === 'string' && line.startsWith('#')).map((line) => clip(line.replace(/\s+/g, ' '), LIMITS.text));
	let { lines, cut } = recordLines(given, words, () => true);
	lines = [...notes, ...lines];
	const budget = LIMITS.bytes - 200;
	const size = (list) => list.reduce((total, line) => total + bytesOf(line) + 1, bytesOf(REPORT_FIRST_LINE) + 1);
	if (size(lines) > budget) {
		const named = namedBlocks(given);
		({ lines, cut } = recordLines(given, words, (block) => isNear(block, named)));
		lines = [...notes, ...lines];
	}
	let total = size(lines);
	let dropped = 0;
	while (total > budget && lines.length > 0) {
		total -= bytesOf(lines.pop()) + 1;
		dropped += 1;
	}
	if (dropped > 0) cut.lines = dropped;
	const end = { lines: lines.length + 1, ms, cut: Object.keys(cut).length > 0 ? cut : null };
	return `${[REPORT_FIRST_LINE, ...lines, `end\t${recordJson('end', end, true)}`].join('\n')}\n`;
}

/** An empty report as read back: every record absent, every list empty. */
function emptyReading() {
	const reading = { isReport: false, version: null, complete: false, lines: 0, comments: [], other: [], bad: [] };
	for (const { key, most } of TAGS) reading[key] = most ? [] : null;
	return reading;
}

/**
 * A report's text read back: { isReport, version, complete, lines, env, page, options, note,
 * flags, issues, steps, forms, sheets, blocks, styles, console, end, comments, other, bad }.
 * `complete` is true when the end line is there and counts the lines before it. Text that is no
 * report gives isReport false and nothing else.
 */
export function parseReport(text) {
	const reading = emptyReading();
	const lines = String(text === null || text === undefined ? '' : text).replace(/^﻿/, '').split(/\r?\n/);
	while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
	const first = FIRST_LINE.exec(lines[0] || '');
	if (!first) return reading;
	reading.isReport = true;
	reading.version = Number(first[1]);
	reading.lines = lines.length;
	const byTag = new Map(TAGS.map((entry) => [entry.tag, entry]));
	for (let n = 1; n < lines.length; n += 1) {
		const line = lines[n];
		if (line.startsWith('#')) {
			reading.comments.push(line);
			continue;
		}
		const tab = line.indexOf('\t');
		let value;
		try {
			value = tab > 0 ? JSON.parse(line.slice(tab + 1)) : undefined;
		} catch {
			value = undefined;
		}
		if (value === null || typeof value !== 'object' || Array.isArray(value)) {
			reading.bad.push({ line: n + 1, text: clip(line, LIMITS.text) });
			continue;
		}
		const tag = line.slice(0, tab);
		const entry = byTag.get(tag);
		if (!entry) reading.other.push({ tag, value });
		else if (entry.most) reading[entry.key].push(value);
		else reading[entry.key] = value;
		if (tag === 'end') reading.complete = value.lines === n;
	}
	return reading;
}

/** An address as a report holds it: its path, with no origin and no query; of a data address only its start. */
export function pathOf(address) {
	const text = String(address || '');
	if (text.startsWith('data:')) return text.slice(0, Math.min(text.indexOf(',') > 0 ? text.indexOf(',') : 30, 30));
	return text.replace(/^[a-z][\w+.-]*:\/\/[^/]*/i, '').replace(/[?#].*$/, '');
}

/** Two digits. */
function two(number) {
	return String(number).padStart(2, '0');
}

/**
 * The file name a report is saved under (SPEC 7.1): print-report-<page>-<yyyymmdd-hhmm>.txt,
 * where <page> is the page's address made of letters, digits and dashes, and the time is the
 * reader's own.
 */
export function reportFileName(permalink, date) {
	const page = String(permalink || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'home';
	const stamp = `${date.getFullYear()}${two(date.getMonth() + 1)}${two(date.getDate())}-${two(date.getHours())}${two(date.getMinutes())}`;
	return `print-report-${page}-${stamp}.txt`;
}
