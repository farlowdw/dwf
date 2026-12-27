/**
 * print-css-order.test.mjs: which of two rules of the print stylesheet stands later, as it is written and as a site's
 * BUILD makes it. Where two rules of one weight give a property of one element two values, the later one wins. A
 * development server gives the browser the rules in the order they are written; the two minimizers of a build put equal
 * declarations into one rule, which stands where one of them stood. So a rule that wins by its place alone wins on a
 * development server and in every test that reads the partials, and may lose on the built site. Three did: the row of tags
 * at a card's foot stood at its left end, the hairline over a list's label was drawn at the head of a sheet, and a heading
 * inside a box that is kept whole began a sheet of its own.
 *
 * WHAT IS PROVEN
 *   The stylesheet goes through the site's own three steps (printCss.mjs, siteTools), and every two declarations of one
 *   property, one weight and one importance that give it two values are held against each other, as written and as built.
 *   Where they have changed places, no element may be able to match both selectors. What can be read from the two
 *   selectors is (apart): another tag, a pseudo-element or none, two values of an attribute, what the other's :not() lets
 *   go, two things of which an element is one only (THINGS), a piece the engine makes against an element of the page
 *   (THEIRS). A pair of which no word says so stands in NEVER with its reason.
 *   What one element CAN be stands in OWED: such a rule still wins by its place alone, and loses in a build. The list
 *   is empty, and the last test says so. The nine that stood in it are found again once their cures are taken off
 *   (UNDONE): that the first test finds nothing is no blindness of its.
 *   The rules that lost, and those that were as light though they stood right, win by their weight now, as written and as
 *   built, over every rule that one element can match as well (CURED); and the first three as they were, with no more than
 *   what stood around them, are found.
 *
 * HOW TO CHANGE IT
 *   After a change of the stylesheet the first test names two selectors: the one that is to win gets an id more,
 *   :not(#pe-a), which every element matches (_boxes.scss has examples), or names its own mark twice where an id would
 *   make it the equal of rules that have one (_dropdowns-tabs.scss); or the other one lets its element go,
 *   :not(:where([mark])), which changes no weight (_boxes.scss, the floor). Another place for the rule is no cure: the
 *   next change may move it again. The rule and the one it beats go into CURED then: the first test sees a pair only once a
 *   build has turned it round. Only where no element is both: what the element is goes into THINGS or THEIRS, or the pair
 *   into NEVER with its reason. A rule of OWED that was given more weight comes out of the list.
 *   A property that stands for several and is not in FOUR, TWO or WHOLE: the second test names it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { siteTools, weight } from './printCss.mjs';
import { cutAt, partsOf, selectorsOf } from './styleBlocks.mjs';

const { missing, written, packed, parse, built } = siteTools();
const NOT_IN_A_SITE = `no CSS tools are found beside a site's Docusaurus: ${missing.join(', ')}`;

// ---------------------------------------------------------------- a stylesheet as single declarations

const SIDES = ['top', 'right', 'bottom', 'left'];
const sided = (before, after = '') => SIDES.map((side) => `${before}${side}${after}`);
const lineAt = (side) => ['width', 'style', 'color'].map((part) => `border-${side}-${part}`);

/** The properties that take a value for each of four sides or corners. */
const FOUR = {
	margin: sided('margin-'), padding: sided('padding-'), inset: SIDES,
	'border-width': sided('border-', '-width'), 'border-style': sided('border-', '-style'), 'border-color': sided('border-', '-color'),
	'border-radius': ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius'],
};

/** Those that take one value or two. */
const TWO = {
	'margin-block': ['margin-top', 'margin-bottom'], 'padding-block': ['padding-top', 'padding-bottom'],
	gap: ['row-gap', 'column-gap'], overflow: ['overflow-x', 'overflow-y'], 'place-items': ['align-items', 'justify-items'],
};

/** Those whose value is not taken apart here: each property they stand for has the whole of it. */
const WHOLE = {
	border: SIDES.flatMap(lineAt), 'border-block': ['top', 'bottom'].flatMap(lineAt), ...Object.fromEntries(SIDES.map((side) => [`border-${side}`, lineAt(side)])),
	background: ['color', 'image', 'position', 'size', 'repeat', 'clip', 'origin', 'attachment'].map((part) => `background-${part}`),
	font: ['font-style', 'font-weight', 'font-size', 'line-height', 'font-family', 'font-kerning', 'font-feature-settings', 'font-variant-ligatures', 'font-variant-numeric'],
	flex: ['flex-grow', 'flex-shrink', 'flex-basis'], outline: ['outline-width', 'outline-style', 'outline-color'],
	'text-wrap': ['text-wrap-mode', 'text-wrap-style'], 'white-space': ['white-space-collapse', 'text-wrap-mode'],
	'list-style': ['list-style-type', 'list-style-position', 'list-style-image'],
	'text-decoration': ['text-decoration-line', 'text-decoration-style', 'text-decoration-color', 'text-decoration-thickness'],
	'margin-inline-start': ['margin-left'], 'page-break-inside': ['break-inside'], 'page-break-before': ['break-before'], 'page-break-after': ['break-after'],
};

/** Properties that stand for none, though another's name begins as theirs does (`content` and `content-visibility`). */
const NO_PARTS = new Set(['clip', 'content', 'stroke', 'transform']);

/** A declaration as the single properties it sets: [[name, value]]. (A browser's own name for a property is the property.) */
function singles(property, value) {
	const name = property.replace(/^-webkit-/, '');
	const words = cutAt(value, (char) => /\s/.test(char));
	if (FOUR[name] && !words.includes('/')) {
		const [top, right = top, bottom = top, left = right] = words;
		return FOUR[name].map((one, at) => [one, [top, right, bottom, left][at]]);
	}
	if (TWO[name]) return TWO[name].map((one, at) => [one, words[at] ?? words[0]]);
	if (name === 'columns') return words.flatMap((word) => ['column-width', 'column-count'].filter((one) => word === 'auto' || (one === 'column-count') === /^\d+$/.test(word)).map((one) => [one, word]));
	return (WHOLE[name] || [name]).map((one) => [one, WHOLE[name] ? `${value} (${name})` : value]);
}

/** Where the bracket that opens at `from` is closed again; signs in quotes count for nothing. */
function closedAt(text, from) {
	let depth = 0;
	let quote = '';
	for (let at = from; at < text.length; at += 1) {
		const char = text[at];
		if (quote) quote = char === quote ? '' : quote;
		else if (char === '"' || char === '\'') quote = char;
		else if ('(['.includes(char)) depth += 1;
		else if (')]'.includes(char)) depth -= 1;
		if (depth === 0) return at;
	}
	return text.length;
}

/** A selector in one way of writing, however a tool wrote it: no quotes in an attribute's brackets, the selectors a pseudo-class holds in one order, two colons before a pseudo-element, no `*` before a class. */
function oneWay(selector) {
	let out = '';
	for (let at = 0; at < selector.length; at += 1) {
		const char = selector[at];
		if (char !== '[' && char !== '(') {
			out += char;
			continue;
		}
		const end = closedAt(selector, at);
		const inside = selector.slice(at + 1, end);
		out += char === '[' ? `[${inside.replace(/['"]/g, '').replace(/\s+/g, ' ')}]` : `(${selectorsOf(inside).map(oneWay).sort().join(',')})`;
		at = end;
	}
	return out.replace(/\s*([>+~])\s*/g, '$1').replace(/\s+/g, ' ').replace(/(^|[^:]):(before|after|first-line|first-letter)\b/g, '$1::$2')
		.replace(/(^|[\s>+~(])\*(?=[.:[#])/g, '$1').trim();
}

/** The @-rules a rule stands in, from the outside in, as one text. */
function around(rule) {
	const heads = [];
	for (let up = rule.parent; up && up.type !== 'root'; up = up.parent) heads.unshift(`@${up.name} ${up.params}`.toLowerCase().replace(/\s*([:(),])\s*/g, '$1').replace(/\s+/g, ' '));
	return heads.join(' ');
}

/** What a stylesheet says in the end, by @-rules, selector and single property: { where, selector, name, value, insists, place }, `place` the number of the rule that says it. */
function sayings(css) {
	const last = new Map();
	let place = 0;
	parse(css).walkRules((rule) => {
		const where = around(rule);
		if (where.includes('@keyframes')) return;
		place += 1;
		for (const selector of rule.selectors.map(oneWay)) {
			rule.each((node) => {
				if (node.type !== 'decl') return;
				for (const [name, value] of singles(node.prop, node.value.trim().replace(/\s+/g, ' '))) {
					const key = `${where} { ${selector} { ${name}`;
					const had = last.get(key);
					if (!(had && had.insists && !node.important)) last.set(key, { where, selector, name, value, insists: Boolean(node.important), place });
				}
			});
		}
	});
	return last;
}

// ---------------------------------------------------------------- two selectors, one element

/** The simple selectors of one part of a selector: `p.a:not(.b)` as `p`, `.a`, `:not(.b)`. */
function simplesOf(part) {
	const out = [];
	for (let at = 0; at < part.length;) {
		let end = at + 1;
		if (part[at] === '[') end = closedAt(part, at) + 1;
		else {
			if (part[at] === ':' && part[end] === ':') end += 1;
			while (end < part.length && !'.#[:('.includes(part[end])) end += 1;
			if (part[end] === '(') end = closedAt(part, end) + 1;
		}
		out.push(part.slice(at, end));
		at = end;
	}
	return out;
}

const TAG = /^[a-z][\w-]*$/i;

/** What a part of a selector says of its element for certain: its tags (one of them), its pseudo-element, what it has, what it has not, and the values and words of its attributes. */
function factsOf(part) {
	const facts = { tags: null, element: '', has: new Set(), hasNot: new Set(), values: new Map(), words: new Map() };
	const learn = (simple) => {
		const [, kind, inside] = /^:(is|where|not)\(([^]*)\)$/.exec(simple) || [];
		const [, name, sign, value] = /^\[([\w-]+)(?:([~^$*|]?=)([^\]]*))?\]$/.exec(simple) || [];
		if (TAG.test(simple)) facts.tags = [simple];
		else if (simple.startsWith('::')) facts.element = simple;
		else if (kind === 'not') {
			// (:where() says what :is() says, and weighs nothing)
			const [, list = inside] = /^:(?:is|where)\(([^]*)\)$/.exec(inside) || [];
			for (const one of selectorsOf(list)) {
				const [, twice] = /^:not\(([^]*)\)$/.exec(one) || [];
				if (twice && selectorsOf(twice).length === 1) simplesOf(twice).forEach(learn);
				else facts.hasNot.add(one);
			}
		} else if (kind) {
			const list = selectorsOf(inside);
			if (list.length === 1 && partsOf(list[0]).length === 1) simplesOf(list[0]).forEach(learn);
			else if (list.every((one) => TAG.test(one)) && !facts.tags) facts.tags = list;
		} else {
			facts.has.add(simple);
			if (!name) return;
			facts.has.add(`[${name}]`);
			if (sign === '=') facts.values.set(name, value);
			if (sign === '~=') facts.words.set(name, [...(facts.words.get(name) || []), value]);
		}
	};
	simplesOf(part).forEach(learn);
	return facts;
}

/** What an element is, by a class, a mark or a tag that says so: it is one of these things, and none of the others. */
const THINGS = {
	'a banner over the text': ['.theme-unlisted-banner', '.theme-draft-banner'],
	'a part of the page\'s frame, which holds the text': ['.main-wrapper', '[data-pe-path]', '[class*=docsWrapper]', '[class*=docRoot]', '[class*=docItemCol]', '[class*=docItemContainer]'],
	'a row of a grid': ['.row'],
	'a picture': ['img'],
	'a rule across the page': ['hr'],
	'a listing': ['.theme-code-block'],
	'the cell a listing stands in, in a row of them': ['[data-pe-codecell]'],
	'a line of a listing': ['.token-line', '.ps-line'],
	'a formula': ['.katex', '.katex-display'],
	'a note box (its blocks stand in a box inside it)': ['.theme-admonition'],
	'a panel of a set of tabs': ['[role=tabpanel]'],
	'the box a closed dropdown has to itself': ['[data-pe-folded-row]'],
	'the mark of a book\'s page': ['.page-mark'],
};

/** Marks that the engine sets on elements of the page, never on a piece it made (a thing above is one of the page's as well). */
const THEIRS = ['[data-pe-folded-bare]', '[data-pe-folded-in]', '[data-pe-folded-part]', '[data-pe-stub]', '[data-pe-cards]'];

/** The pieces the engine makes with more than one class of its own; every other has one (a test below reads them from the engine). */
const TOGETHER = [
	['.pe-card', '.pe-video'], ['.pe-nopic', '.pe-nopic-line'],
	['.pe-tab', '.pe-tab-on', '.pe-tab-bare'], ['.pe-preview-box', '.pe-preview-number'],
];

/** The one class of the engine's that it gives an element of the page: a line of a listing that is said again at a sheet's head. */
const ON_THEIRS = '.pe-code-head';

/** Why no element can be what both of these say; '' where one can. */
function clash(a, b) {
	if (a.element !== b.element) return 'a pseudo-element and none, or two';
	if (a.tags && b.tags && !a.tags.some((tag) => b.tags.includes(tag))) return 'two tags';
	for (const [one, other] of [[a, b], [b, a]]) {
		for (const [name, value] of one.values) {
			if (other.values.has(name) && other.values.get(name) !== value) return `two values of ${name}`;
			if ((other.words.get(name) || []).some((word) => !value.split(' ').includes(word))) return `a value of ${name} without the word`;
		}
		if ([...one.has, ...(one.tags && one.tags.length === 1 ? one.tags : [])].some((simple) => other.hasNot.has(simple))) return 'what the other lets go';
	}
	const [what, whose] = [a, b].map((facts) => {
		const all = [...facts.has, ...(facts.tags || [])];
		const things = Object.keys(THINGS).filter((thing) => THINGS[thing].some((simple) => all.includes(simple)));
		const ours = all.filter((simple) => simple.startsWith('.pe-') && simple !== ON_THEIRS);
		return { things, ours, theirs: things.length > 0 || all.some((simple) => THEIRS.includes(simple)) };
	});
	if (what.things.length && whose.things.length && !what.things.some((thing) => whose.things.includes(thing))) return `${what.things[0]}, and ${whose.things[0]}`;
	if ((what.ours.length && whose.theirs) || (whose.ours.length && what.theirs)) return 'a piece the engine makes, and an element of the page';
	const classes = [...new Set([...what.ours, ...whose.ours])];
	if (what.ours.length && whose.ours.length && classes.length > 1 && !TOGETHER.some((set) => classes.every((name) => set.includes(name)))) return 'two pieces the engine makes';
	return '';
}

/** Why no element can match both selectors, as far as their words say; '' where one may. */
function apart(one, other) {
	const [a, b] = [partsOf(one), partsOf(other)];
	const own = clash(factsOf(a.at(-1)), factsOf(b.at(-1)));
	if (own) return own;
	return a[0].startsWith('html') && b[0].startsWith('html') ? clash(factsOf(a[0]), factsOf(b[0])) : '';
}

const TEXT = 'html[data-pe] .theme-doc-markdown';

/** Pairs that no element matches both of, or that may stand either way, for a reason their words do not say: [the one that is to win, the other, why]. */
const NEVER = [
	['html[data-pe] header[data-pe-head]>:not(h1)', 'html[data-pe] .theme-code-block pre code', 'what stands right in the head of the page stands in no listing'],
	[`${TEXT}>[data-pe-closes]`, `${TEXT} [data-pe-in-item]`, 'a block that stands right in the text stands in no item of a list'],
	['html[data-pe] .tabs-container [role=tabpanel]>:last-child:not(:where(.pe-tabs-strip))', 'html[data-pe] .tabs-container [role=tabpanel][data-pe-tab-end]', 'a panel stands in the box of its set of tabs, never right in another panel'],
	['html[data-pe] .pe-nopic-line .pe-nobr', 'html[data-pe] [data-pe-break] [data-pe-nobr]', 'in a cell that may be cut anywhere, the last resort of a table, the sign of a small picture may stand on one line and its name on the next'],
];

/**
 * Pairs that one element can match, whose winner loses in a build: [the one that is to win, the other, where]. None
 * today. (Nine stood here once, none met by a page of the sites this was built for: an open control of a site's own
 * component, a closed part that is such a control or stands in one, a text that ends in a list in columns or in
 * listings side by side, a listing in a cell with bare words under it, the last block of a boxed item in a box. Each
 * winner names its mark twice now, or the other rule lets its element go.)
 */
const OWED = [];

const listed = (list, { wins, loses }) => list.some(([winner, other]) => winner === wins.selector && other === loses.selector);

// ---------------------------------------------------------------- the pairs that change places

/** A selector without the ids that only add weight, which every element matches. */
const unweighted = (selector) => selector.replace(/:not\(#pe-[ab]\)/g, '');

/** Every two declarations of one property, one weight and one importance with two values: [{ loses, wins }], by their places in `was`. */
function rivals(was) {
	const groups = new Map();
	for (const one of was.values()) {
		const group = `${one.insists} ${weight(one.selector)}`;
		if (!groups.has(group)) groups.set(group, new Map());
		const names = groups.get(group);
		names.set(one.name, [...(names.get(one.name) || []), one]);
	}
	const pairs = [];
	for (const names of groups.values()) {
		for (const [name, same] of names) {
			// (`all` sets every property)
			const others = name === 'all' ? [] : names.get('all') || [];
			same.forEach((one, at) => {
				for (const other of [...same.slice(at + 1), ...others]) {
					if (one.name === other.name && one.value === other.value) continue;
					pairs.push(one.place < other.place ? { loses: one, wins: other } : { loses: other, wins: one });
				}
			});
		}
	}
	return pairs;
}

const keyOf = ({ where, selector, name }) => `${where} { ${selector} { ${name}`;

/** Those of them that stand the other way round in `is`, but where the winner says the same once more with more weight. */
function turned(was, is) {
	const said = (one) => `${keyOf({ ...one, selector: unweighted(one.selector) })}: ${one.value} ${one.insists}`;
	const heaviest = new Map();
	for (const one of was.values()) heaviest.set(said(one), Math.max(heaviest.get(said(one)) || 0, weight(one.selector)));
	return rivals(was).filter(({ wins, loses }) => {
		const [now, then] = [is.get(keyOf(wins)), is.get(keyOf(loses))];
		return now && then && now.place < then.place && heaviest.get(said(wins)) === weight(wins.selector);
	});
}

/** The pairs of selectors among them that one element may match, a line each. */
function told(pairs) {
	const lines = new Map();
	for (const { wins, loses } of pairs) {
		if (apart(wins.selector, loses.selector)) continue;
		const line = `${wins.selector}  has to win over  ${loses.selector}`;
		lines.set(line, [...(lines.get(line) || []), `${wins.name}: ${wins.value}, not ${loses.value}`]);
	}
	return Array.from(lines, ([line, what]) => `${line}  (${what.join('; ')})`);
}

let sheets = null;

/** The stylesheet as it is written and as a site's build makes it. */
async function bothSheets() {
	sheets = sheets || { was: sayings(written), is: sayings(await built(packed)) };
	return sheets;
}

test('no rule that wins by its place alone over one that an element can match as well stands before it in a built site', async (t) => {
	if (missing.length > 0) return void t.skip(NOT_IN_A_SITE);
	const { was, is } = await bothSheets();
	const pairs = turned(was, is);
	assert.ok(pairs.length > 0, 'the two minimizers do move rules: where nothing has changed places, this proves nothing');
	assert.deepEqual(told(pairs.filter((pair) => !listed(NEVER, pair) && !listed(OWED, pair))), [], 'give the one that has to win an id more, :not(#pe-a): see HOW TO CHANGE IT');
});

test('each pair of NEVER and of OWED is of two rules that the stylesheet has, of one weight', (t) => {
	if (missing.length > 0) return void t.skip(NOT_IN_A_SITE);
	const selectors = new Set(Array.from(sayings(written).values(), ({ selector }) => selector));
	const gone = [...NEVER, ...OWED].filter(([wins, loses]) => !selectors.has(wins) || !selectors.has(loses) || weight(wins) !== weight(loses));
	assert.deepEqual(gone.map(([wins, loses]) => `${wins}  over  ${loses}`), [], 'the row comes out of its list: the rule was given more weight, or is no more');
});

test('the steps are read whole: each property a selector was given is found in the built stylesheet, and each that stands for several is taken apart', async (t) => {
	if (missing.length > 0) return void t.skip(NOT_IN_A_SITE);
	const { was, is } = await bothSheets();
	assert.ok(was.size > 4000, `${was.size} declarations`);
	assert.deepEqual(Array.from(was.keys()).filter((key) => !is.has(key)), []);
	const names = [...new Set(Array.from(was.values(), ({ name }) => name))].filter((name) => !name.startsWith('--') && !NO_PARTS.has(name));
	assert.deepEqual(names.filter((name) => names.some((other) => other.startsWith(`${name}-`))), [], 'a property that has parts of its own: a row in FOUR, TWO or WHOLE');
});

const SECTIONS = 'html[data-pe][data-pe-breaks=section] .theme-doc-markdown';
const IN_WHOLE = '[data-pe-whole] h2:not(#pe-a):not(:is(:first-child,[data-pe-cols]>*,[data-pe-foremost],[data-pe-site-columns]>*,colgroup+*))';
/** The same, but for one that stands right under a heading with nothing under it: those close up (_boxes.scss). */
const IN_WHOLE_OPEN = '[data-pe-whole] h2:not(#pe-a):not(:where([data-pe-after=bare])):not(:is(:first-child,[data-pe-cols]>*,[data-pe-foremost],[data-pe-site-columns]>*,colgroup+*))';
const IN_CONTENTS = `${TEXT} .pe-toc [data-pe-folded-bare][data-pe-folded-bare]`;

/** A rule for the words of a listing (the ink saver has weights for them): none of the elements below is one. */
const WORD = /\.token(?![\w-])[^ >+~]*$/;

/**
 * The rules that lost in a build, or that won there by their place alone, as they are now: [what they do, the selector, the
 * property, its value as written and as built, the rules it lost to or could, and those that are to win over it. Null there:
 * only the rules it lost to are asked, for many another gives the property to things of other kinds, a panel, a card, a box,
 * and no word of the selectors says that a thing is of one kind only].
 */
const CURED = [
	['the row of tags at a card\'s foot stands at its right end', `${TEXT} [data-pe-box-list=end]:not(#pe-a):not(#pe-b)`, 'margin-left', ['auto', 'auto'], [`${TEXT} [data-pe-box-list]:not(#pe-a)`]],
	['a label that begins a sheet has no line over it', 'html[data-pe] .pe-end[data-pe-edge]:not(#pe-a)>.pe-end-title::before', 'border-top-color', ['transparent', '#0000'], ['html[data-pe] .pe-end+.pe-end>.pe-end-title::before']],
	['a main heading in a box that is kept whole begins no sheet', `${TEXT} ${IN_WHOLE}`, 'break-before', ['avoid', 'avoid'], [`${SECTIONS} h2:not([data-pe-after=bare])`]],
	['and has its room over it', `${SECTIONS} ${IN_WHOLE_OPEN}`, 'margin-top', ['var(--pe-h2-above)', 'var(--pe-h2-above)'], [`${SECTIONS} h2:not([data-pe-after=bare])`]],
	['a control of a site\'s own that stands in a line is a step bolder than the text', `${TEXT} [data-pe-folded-bare=line][data-pe-folded-bare]`, 'font-weight', ['var(--pe-medium)', 'var(--pe-medium)'], [`${TEXT} [data-pe-folded-bare]`], [IN_CONTENTS]],
	['one that has opened its part has the weight of an open dropdown', `${TEXT} [data-pe-folded-bare=open][data-pe-folded-bare]`, 'font-weight', ['600', '600'], [`${TEXT} [data-pe-folded-bare]`, 'html[data-pe] .theme-admonition :where(div):not(:not([class*=admonitionHeading]))'], [IN_CONTENTS]],
	['one that is an entry of the contents has the weight of that line', IN_CONTENTS, 'font-weight', ['inherit', 'inherit'], ['line', 'open'].map((state) => `${TEXT} [data-pe-folded-bare=${state}][data-pe-folded-bare]`)],
	['a closed part is not printed, be it such a control itself or in the one that names it', `${TEXT} [data-pe-folded-part=shut][data-pe-folded-part]`, 'display', ['none', 'none'], [`${TEXT} [data-pe-folded-bare]`, `${TEXT} [data-pe-folded-in]`], null],
	['a list in columns that ends the text, and listings side by side, have no space under them', `${TEXT}>:is([data-pe-codegrid],[data-pe-cols])[data-pe-closes]`, 'margin-bottom', ['0', '0'], [`${TEXT} [data-pe-cols]`, `${TEXT} [data-pe-codegrid]`], null],
	['bare words stand under a listing in a cell with the space of a block', `${TEXT} table pre[data-pe-words~=under][data-pe-words]`, 'margin-bottom', ['var(--pe-gap)', 'var(--pe-gap)'], [`${TEXT} td>pre:last-child`], null],
	['and under one with a frame', `${TEXT} table .theme-code-block[data-pe-words~=under][data-pe-words]`, 'margin-bottom', ['var(--pe-gap)', 'var(--pe-gap)'], [`${TEXT} td>.theme-code-block:last-child`], null],
];

/** True where of two declarations of one importance the first one wins. */
const winsOver = (one, other) => weight(one.selector) > weight(other.selector) || (weight(one.selector) === weight(other.selector) && one.place > other.place);

test('each rule that lost in a build, or won there by its place alone, wins by its weight, over every rule that one element can match as well', async (t) => {
	if (missing.length > 0) return void t.skip(NOT_IN_A_SITE);
	const { was, is } = await bothSheets();
	for (const [what, selector, name, values, lost, over = []] of CURED) {
		for (const [at, [sheet, all]] of [['as written', was], ['as built', is]].entries()) {
			const own = all.get(keyOf({ where: '', selector, name }));
			assert.equal(own?.value, values[at], `${what}: ${sheet}`);
			const others = Array.from(all.values()).filter((one) => one.name === name && one.insists === own.insists && one.value !== own.value && !WORD.test(one.selector) && !apart(selector, one.selector));
			for (const rule of lost) assert.ok(others.some((one) => one.selector === rule) && weight(selector) > weight(rule), `${what}: ${sheet}, by its weight, over ${rule}`);
			if (!over) continue;
			assert.deepEqual(others.filter((one) => !winsOver(own, one)).map((one) => one.selector).filter((rule) => !over.includes(rule)), [], `${what}: ${sheet}`);
			for (const rule of over) assert.ok(weight(rule) > weight(selector) && all.has(keyOf({ where: '', selector: rule, name })), `${what}: ${sheet}, but not over ${rule}`);
		}
	}
});

test('the last block of a boxed item in a box keeps the item\'s floor under it: the rule for what stands in the box lets it go, for nothing', async (t) => {
	// ("A block can be both: the last block of a list's last item, where that item is a box inside the box. […] The two weigh
	//  the same, and which one stood later differed between a built site and the sheet as written", _boxes.scss)
	const [floor, between, was] = ['[data-pe-box-end]:not(#pe-a)', '[data-pe-box-inner]:not(#pe-a):not(:where([data-pe-box-end]))', '[data-pe-box-inner]:not(#pe-a)'].map((mark) => `${TEXT} ${mark}`);
	assert.deepEqual([apart(floor, between), apart(floor, was)], ['what the other lets go', ''], 'and as it was one element could match both');
	assert.equal(weight(between), weight(was), 'by a word that weighs nothing: what it won over it wins over still');
	assert.equal(weight(between), weight(floor));
	if (missing.length > 0) return void t.skip(NOT_IN_A_SITE);
	const { was: written, is: built } = await bothSheets();
	for (const sheet of [written, built]) assert.deepEqual([floor, between].map((selector) => sheet.get(keyOf({ where: '', selector, name: 'margin-bottom' }))?.value), ['var(--pe-floor)', '0']);
});

/** The three as they were, among no more rules than it took to lose them (one before the other says what the winner says, and the two are put together there): [the sheet, with an id for the winner or none; the id; what is told]. */
const LOST = [
	[(id) => `
		${TEXT} [data-pe-stands~='right'] { margin-left: auto !important; }
		${TEXT} [data-pe-box-list]:not(#pe-a) { margin: 0 !important; padding: 0 !important; }
		${TEXT} [data-pe-box-list='end']:not(#pe-a)${id} { margin-left: auto !important; }`, ':not(#pe-b)', 'margin-left: auto, not 0'],
	[(id) => `
		${TEXT} h2[data-pe-top] { border-top-color: transparent; }
		html[data-pe] .pe-end + .pe-end > .pe-end-title::before { border-top: 1pt solid red; }
		html[data-pe] .pe-end[data-pe-edge]${id} > .pe-end-title::before { border-top-color: transparent; }`, ':not(#pe-a)', 'border-top-color: transparent, not 1pt solid red (border-top)'],
	[(id) => `
		${TEXT} [data-pe-bare][data-pe-after='bare']:not([data-pe-before='bare']) { break-before: avoid; }
		html[data-pe][data-pe-breaks='section'] .theme-doc-markdown h2:not([data-pe-after='bare']) { break-before: page; margin-top: 0 !important; }
		${TEXT} [data-pe-whole] h2${id}:not(:is(:first-child, [data-pe-foremost])) { break-before: avoid; }`, ':not(#pe-a)', 'break-before: avoid, not page'],
];

test('the check finds each of the three as it was, and nothing once the rule that has to win weighs more', async (t) => {
	if (missing.length > 0) return void t.skip(NOT_IN_A_SITE);
	const found = async (css) => told(turned(sayings(css), sayings(await built(css))));
	for (const [sheet, id, what] of LOST) {
		const lines = await found(sheet(''));
		assert.equal(lines.length, 1, sheet(''));
		assert.ok(lines[0].endsWith(`(${what})`), lines[0]);
		assert.deepEqual(await found(sheet(id)), [], sheet(id));
		// (with the light rule left where it is and said once more with the id, as the stylesheet does for the heading)
		assert.deepEqual(await found(`${sheet('')}\n${sheet(id).split('\n').at(-1)}`), [], sheet(id));
	}
	// (`all` sets every property: a rule that takes another's place in front of it takes all of it)
	const [was, is] = ['a.x { color: red; } a.y { all: unset; }', 'a.y { all: unset; } a.x { color: red; }'].map(sayings);
	assert.deepEqual(told(turned(was, is)), ['a.y  has to win over  a.x  (all: unset, not red)']);
	assert.deepEqual(told(turned(was, was)), []);
	// (and so does one selector in and out of an @-rule, which weighs nothing)
	const [inside, outside] = ['.a { color: red; } @media print { .a { color: blue; } }', '@media print { .a { color: blue; } } .a { color: red; }'].map(sayings);
	assert.deepEqual(told(turned(inside, outside)), ['.a  has to win over  .a  (color: blue, not red)']);
});

test('two selectors are told apart by what their words say of the element, and by nothing else', () => {
	const never = [
		['p.a', 'h2.a', /two tags/], [':is(h2, h3) > .a', ':where(div) > .a', null], [':is(h2, h3)', ':where(p)', /two tags/], ['p', 'p::before', /pseudo-element/], ['p:after', 'p::before', /pseudo-element/],
		["[a='1']", "[a='2']", /two values of a/], ["html[a='1'] p", "html[a='2'] p", /two values of a/], ["[a~='x']", "[a='y z']", /without the word/], ['.a', '.b:not(.a)', /lets go/], ['p', '.b:not(p)', /lets go/],
		['.a.b', ':not(:is(.a, p))', /lets go/], ['[a]', ':not([a])', /lets go/], ['[a]', '.b:not(:where([a]))', /lets go/], ['.a.b', ':not(:where(.a, p))', /lets go/], ["[a='1']", ':not([a])', /lets go/], ['.pe-x', '.pe-y', /two pieces/], ['.pe-x', '.katex', /an element of the page/], ['.pe-x', '[data-pe-stub]', /an element of the page/],
		['.theme-code-block', '.row', /a listing/], ['div:not(:not([class*=docRoot]))', '.theme-draft-banner', /frame/], ['.x img', '.x hr', /two tags/], ['hr', '.x > .row', /a rule across the page/],
	];
	const may = [
		['p.a', '.b'], ['p.a > .b', 'h2.a > .b'], [':is(p, .a)', 'h2'], [':is(h2, h3)', 'h3.a'], ['p::before', 'p:before'], ["[a='1']", '[a]'], ["[a~='x']", "[a~='y']"], ["[a~='y']", "[a='y z']"], ["html[a='1'] p", "html[b='1'] p"], ["p[a='1'] b", "p[a='2'] b"],
		['.a', ':not(.a .b)'], ['.a', ':not(.a.b)'], ['.a', ':not(.b)'], ['.pe-tab', '.pe-tab-on'], ['.pe-card', '.pe-video.pe-card'], ['.pe-x', '.pe-x.b'], ['.pe-x', '.b'], ['.pe-code-head', '.token-line'], ['[data-pe-stub]', '.theme-admonition'], ['.pe-x .katex', '.pe-y .katex'],
	];
	for (const [one, other, why] of never) {
		for (const [a, b] of [[one, other], [other, one]]) {
			if (why) assert.match(apart(oneWay(a), oneWay(b)), why, `${a} and ${b}`);
			else assert.equal(apart(oneWay(a), oneWay(b)), '', `${a} and ${b}`);
		}
	}
	for (const [one, other] of may) for (const [a, b] of [[one, other], [other, one]]) assert.equal(apart(oneWay(a), oneWay(b)), '', `${a} and ${b}`);
});

test('a piece the engine makes has one class of the engine\'s, but for those of TOGETHER', () => {
	const folder = new URL('../', import.meta.url);
	const texts = readdirSync(folder, { recursive: true }).filter((name) => name.endsWith('.js') && !name.includes('__tests__')).map((name) => readFileSync(new URL(name, folder), 'utf8'));
	assert.ok(texts.length > 50, `${texts.length} files`);
	// (given as the piece is made: two in one text)
	const made = texts.flatMap((text) => Array.from(text.matchAll(/(['"`])([\w-]+(?: [\w-]+)+)\1/g), ([, , names]) => names.split(' ').filter((name) => name.startsWith('pe-')).map((name) => `.${name}`))).filter((names) => names.length > 1);
	assert.deepEqual(made.filter((names) => !TOGETHER.some((set) => names.every((name) => set.includes(name)))), []);
	assert.ok(made.length > 0);
	// (given later: a tab's name twice, a head line's copy, a margin box with a number in it; and what the ledger is told, which is a line's kind)
	const added = texts.flatMap((text) => Array.from(text.matchAll(/classList\.add\(([^)]*)\)/g), ([, names]) => names));
	assert.deepEqual(added.sort(), ['...added', '...removed', 'BARE', 'HEAD_CLASS', 'MARKED', 'PARTS.number'], 'a class more for something the engine made: a row in TOGETHER');
});

/** What the nine that stood in OWED were given, taken off again: [the words that do it, as Sass writes them for either way of building, what stood there, the pairs that change places then]. */
const UNDONE = [
	[/\[data-pe-folded-bare=open\]\[data-pe-folded-bare\]/g, '[data-pe-folded-bare=open]', [[`${TEXT} [data-pe-folded-bare=open]`, `${TEXT} [data-pe-folded-bare]`], [`${TEXT} [data-pe-folded-bare=open]`, 'html[data-pe] .theme-admonition :where(div):not(:not([class*=admonitionHeading]))']]],
	[/\[data-pe-folded-part=shut\]\[data-pe-folded-part\]/g, '[data-pe-folded-part=shut]', [[`${TEXT} [data-pe-folded-part=shut]`, `${TEXT} [data-pe-folded-bare]`], [`${TEXT} [data-pe-folded-part=shut]`, `${TEXT} [data-pe-folded-in]`]]],
	[/html\[data-pe\] \.theme-doc-markdown ?> ?:is\(\[data-pe-cols\], ?\[data-pe-codegrid\]\)\[data-pe-closes\] ?\{[^{}]*\}/g, '', [[`${TEXT}>[data-pe-closes]`, `${TEXT} [data-pe-cols]`], [`${TEXT}>[data-pe-closes]`, `${TEXT} [data-pe-codegrid]`]]],
	[/ pre\[data-pe-words~=under\]\[data-pe-words\]/g, ' pre[data-pe-words~=under]', [[`${TEXT} table pre[data-pe-words~=under]`, `${TEXT} td>pre:last-child`]]],
	[/ \.theme-code-block\[data-pe-words~=under\]\[data-pe-words\]/g, ' .theme-code-block[data-pe-words~=under]', [[`${TEXT} table .theme-code-block[data-pe-words~=under]`, `${TEXT} td>.theme-code-block:last-child`]]],
	[/:not\(:where\(\[data-pe-box-end\]\)\)/g, '', [[`${TEXT} [data-pe-box-inner]:not(#pe-a)`, `${TEXT} [data-pe-box-end]:not(#pe-a)`]]],
];

test('and each of the nine that stood in OWED is found again in the whole stylesheet, and nothing else, once what cured them is taken off', async (t) => {
	if (missing.length > 0) return void t.skip(NOT_IN_A_SITE);
	const [light, packedLight] = [written, packed].map((sheet) => UNDONE.reduce((text, [now, then]) => {
		assert.equal(Array.from(text.matchAll(now)).length, 1, `once in the stylesheet: ${now}`);
		return text.replace(now, then);
	}, sheet));
	const pairs = turned(sayings(light), sayings(await built(packedLight))).filter((pair) => !listed(NEVER, pair));
	assert.deepEqual(told(pairs).map((line) => line.replace(/ {2}\(.*$/, '')).sort(), UNDONE.flatMap(([, , losing]) => losing.map(([wins, loses]) => `${wins}  has to win over  ${loses}`)).sort());
});

test('no pair is owed: a rule that has to win over one that an element can match as well does so in a built site too', () => {
	assert.deepEqual(OWED, [], 'while a row stands there this test is marked `todo`, with what a reader sees of it on a built site');
});
