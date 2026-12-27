/**
 * cascade.mjs: what the print stylesheet says of an element of a made-up page, for the tests of the spaces between
 * blocks. The partials of shared/css/print are read in the order print-edition.scss loads them, and of all rules that
 * match the element the one wins that wins in a browser (!important, then weight, then place). So a test builds the
 * markup a page has and asks for the space it gets, and holds however the rule is written, and also when a rule in
 * another partial takes the space over.
 *
 * WHAT IT GIVES
 *   said(element, property, how)   the winning value as it is written, its tokens filled in; null where no rule speaks
 *   spaceOf(element, side, how)    a margin in pt: side 'top' or 'bottom'; 0 where no rule speaks
 *   apart(above, below, how)       pt from the one block to the next, as margins collapse: the largest that meet there
 *                                  plus the least below zero, those of first and last children that run out through a
 *                                  box with no padding and no rule among them, and those of a block between the two that
 *                                  has no size at all
 *   how   { size, density, face } as the options name them (the face: the site's own where none is named, as
 *         t3-paper.mjs > tokensOf has it), and { media: 'screen' } for the page as it stands at enter
 *   An element's own style attribute counts as it does in a browser: a test writes the site's space there.
 *
 * WHAT IT LEAVES OUT
 *   The browser's own stylesheet and the site's (what no print rule says counts as nothing: a margin of 0), inheritance,
 *   and lengths in em, which throw. A feature query is true but for the two names below: the browser is Chrome.
 *   Proven against the pinned Chrome by the lab's pages, as far as rhythm.test.mjs lists them.
 *
 * HOW TO CHANGE IT
 *   A selector it cannot read throws: add the pseudo-class to PSEUDO. A property that is written short (`margin: 0 0 9pt`)
 *   and asked for by its long name: a line in longhands().
 */

import { readFileSync } from 'node:fs';
import { tokensOf } from './t3-paper.mjs';

const CSS = new URL('../../../css/', import.meta.url);

/** What a feature query names that Chrome does not have: Firefox's own look, and Safari's own type. */
const NOT_HERE = [/-moz-appearance\s*:/, /font\s*:\s*-apple-system-body/];

// ---------------------------------------------------------------- the stylesheet as rules

/** Text cut at a sign that stands outside brackets and quotes. */
function cutAt(text, sign) {
	const out = [];
	let depth = 0;
	let quote = '';
	let from = 0;
	for (let at = 0; at < text.length; at += 1) {
		const char = text[at];
		if (quote) quote = char === quote ? '' : quote;
		else if (char === '"' || char === "'") quote = char;
		else if ('(['.includes(char)) depth += 1;
		else if (')]'.includes(char)) depth -= 1;
		else if (char === sign && depth === 0) {
			out.push(text.slice(from, at));
			from = at + 1;
		}
	}
	return [...out, text.slice(from)].map((one) => one.trim()).filter(Boolean);
}

/** True when a media or a feature query of the stylesheet holds in Chrome, on paper or (`screen`) before it prints. */
function holds(query, media) {
	const [, kind, text] = /^@(media|supports)\s+([^]*)$/.exec(query.trim()) || [];
	if (kind === 'media') return text.trim() === media;
	if (kind !== 'supports') return false;
	const parts = [];
	const plain = text.replace(/\((?!\s*(?:\(|not\b))[^()]*(?:\([^()]*\)[^()]*)*\)/g, (one) => String(parts.push(!NOT_HERE.some((name) => name.test(one))) - 1));
	const test = plain.replace(/\d+/g, (at) => String(parts[at])).replace(/\bnot\b/g, '!').replace(/\band\b/g, '&&').replace(/\bor\b/g, '||');
	if (!/^(?:true|false|[!&|()\s])+$/.test(test)) throw new Error(`cascade.mjs cannot read the query: ${query}`);
	return Function(`return ${test}`)();
}

/** The rules of a text of SCSS, nested ones written out: [{ selectors, queries, declarations: [[name, value, important]] }]. */
function rulesIn(text, parents = [''], queries = []) {
	const out = [];
	let own = null;
	let from = 0;
	let depth = 0;
	let quote = '';
	let open = -1;
	const declare = (line) => {
		const [, name, value] = /^([\w-]+)\s*:\s*([^]*)$/.exec(line.trim()) || [];
		if (!name || parents[0] === '') return;
		if (!own) {
			own = { selectors: parents, queries, declarations: [] };
			out.push(own);
		}
		own.declarations.push([name, value.replace(/\s*!important$/, '').trim(), /!important$/.test(value)]);
	};
	for (let at = 0; at < text.length; at += 1) {
		const char = text[at];
		if (quote) quote = char === quote ? '' : quote;
		else if (char === '"' || char === "'") quote = char;
		else if (char === ';' && depth === 0) {
			declare(text.slice(from, at));
			from = at + 1;
		} else if (char === '{') {
			if (depth === 0) open = at;
			depth += 1;
		} else if (char === '}') {
			depth -= 1;
			if (depth > 0) continue;
			const head = text.slice(from, open).trim();
			const body = text.slice(open + 1, at);
			from = at + 1;
			own = null;
			if (/^@(media|supports)/.test(head)) out.push(...rulesIn(body, parents, [...queries, head]));
			else if (!head.startsWith('@')) {
				const heads = cutAt(head, ',');
				const selectors = parents.flatMap((parent) => heads.map((one) => (one.includes('&') ? one.replace(/&/g, parent) : `${parent} ${one}`.trim())));
				out.push(...rulesIn(body, selectors, queries));
			}
		}
	}
	return out;
}

let read = null;

/** Every rule of the edition, in the order the browser reads them. */
function rules() {
	if (read) return read;
	const order = Array.from(readFileSync(new URL('print-edition.scss', CSS), 'utf8').matchAll(/^@use 'print\/([\w-]+)';/gm), ([, name]) => name);
	read = order.flatMap((name) => {
		const text = readFileSync(new URL(`print/_${name}.scss`, CSS), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
		return rulesIn(text).map((rule) => ({ ...rule, file: name }));
	});
	return read;
}

// ---------------------------------------------------------------- selectors

/** The elements beside an element. */
const beside = (el) => (el.parentElement ? el.parentElement.children : [el]);

const PSEUDO = {
	is: (el, inside) => listOf(inside).some((one) => matches(el, one)),
	where: (el, inside) => listOf(inside).some((one) => matches(el, one)),
	not: (el, inside) => !listOf(inside).some((one) => matches(el, one)),
	has: (el, inside) => listOf(inside).some((one) => holdsOne(el, one)),
	'first-child': (el) => beside(el)[0] === el,
	'last-child': (el) => beside(el).at(-1) === el,
	'only-child': (el) => beside(el).length === 1,
	'only-of-type': (el) => beside(el).filter((one) => one.localName === el.localName).length === 1,
	'nth-child': (el, inside) => beside(el).indexOf(el) + 1 === Number(inside),
	'nth-last-child': (el, inside) => beside(el).length - beside(el).indexOf(el) === Number(inside),
	checked: (el) => el.hasAttribute('checked'),
	empty: (el) => el.childNodes.length === 0,
	root: (el) => el === el.ownerDocument.documentElement,
};

/** What a reader does with a page on a screen: none of it on paper. */
const NEVER = new Set(['hover', 'focus', 'focus-visible', 'focus-within', 'active', 'disabled', 'target', 'visited']);

const lists = new Map();

/** A selector list as chains: [{ parts: [{ joint, tests: [{ kind, ... }] }], weight, pseudo }]. */
function listOf(text) {
	if (!lists.has(text)) lists.set(text, cutAt(text, ',').map(chainOf));
	return lists.get(text);
}

/** One selector as a chain, and what it weighs. */
function chainOf(text) {
	const parts = [];
	const weight = [0, 0, 0];
	let joint = '';
	let pseudo = '';
	let rest = text.trim();
	const take = (pattern) => {
		const match = pattern.exec(rest);
		if (match) rest = rest.slice(match[0].length);
		return match;
	};
	let tests = [];
	const close = () => {
		if (tests.length) parts.push({ joint, tests });
		tests = [];
	};
	while (rest) {
		let match;
		if ((match = take(/^\s*([>+~])\s*/)) || (match = take(/^\s+/))) {
			close();
			joint = match[1] || ' ';
		} else if (take(/^\*/)) tests.push({ kind: 'any' });
		else if ((match = take(/^#([\w-]+)/))) {
			weight[0] += 1;
			tests.push({ kind: 'id', name: match[1] });
		} else if ((match = take(/^\.([\w-]+)/))) {
			weight[1] += 1;
			tests.push({ kind: 'class', name: match[1] });
		} else if ((match = take(/^\[\s*([\w-]+)\s*(?:([~^$*|]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+))\s*i?)?\s*\]/))) {
			weight[1] += 1;
			tests.push({ kind: 'attribute', name: match[1], sign: match[2] || '', value: match[3] ?? match[4] ?? match[5] });
		} else if ((match = take(/^::([\w-]+)(?:\([^)]*\))?/))) {
			weight[2] += 1;
			pseudo = match[1];
		} else if ((match = take(/^:([\w-]+)/))) {
			let inside = '';
			if (rest.startsWith('(')) {
				let depth = 0;
				let at = 0;
				for (; at < rest.length; at += 1) {
					if (rest[at] === '(') depth += 1;
					else if (rest[at] === ')') depth -= 1;
					if (depth === 0) break;
				}
				inside = rest.slice(1, at);
				rest = rest.slice(at + 1);
			}
			if (/^(before|after|first-line|first-letter)$/.test(match[1])) pseudo = match[1];
			else {
				tests.push({ kind: 'pseudo', name: match[1], inside });
				if (/^(is|not|has)$/.test(match[1])) {
					const heaviest = listOf(inside).map((one) => one.weight).sort((a, b) => weigh(b, a))[0] || [0, 0, 0];
					heaviest.forEach((n, at) => { weight[at] += n; });
				} else if (match[1] !== 'where') weight[1] += 1;
			}
		} else if ((match = take(/^[a-zA-Z][\w-]*/))) {
			weight[2] += 1;
			tests.push({ kind: 'tag', name: match[0] });
		} else throw new Error(`cascade.mjs cannot read the selector: ${text}`);
	}
	close();
	return { parts, weight, pseudo };
}

/** Which of two weights is the heavier one: above 0 for the first. */
const weigh = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

function passes(el, test) {
	if (test.kind === 'any') return true;
	if (test.kind === 'tag') return el.localName === test.name;
	if (test.kind === 'id') return el.id === test.name;
	if (test.kind === 'class') return el.classList.contains(test.name);
	if (test.kind === 'attribute') {
		const has = el.getAttribute(test.name);
		if (has === null) return false;
		if (!test.sign) return true;
		if (test.sign === '=') return has === test.value;
		if (test.sign === '^=') return has.startsWith(test.value);
		if (test.sign === '$=') return has.endsWith(test.value);
		if (test.sign === '*=') return has.includes(test.value);
		if (test.sign === '~=') return has.split(/\s+/).includes(test.value);
		return has === test.value || has.startsWith(`${test.value}-`);
	}
	if (NEVER.has(test.name)) return false;
	if (!PSEUDO[test.name]) throw new Error(`cascade.mjs does not know :${test.name}`);
	return PSEUDO[test.name](el, test.inside);
}

/** True when an element is what a chain ends in; `until` is what a chain that starts with a joint starts from (:has). */
function matches(el, chain, until = null, at = chain.parts.length - 1) {
	const { joint, tests } = chain.parts[at];
	if (!tests.every((test) => passes(el, test))) return false;
	if (at === 0 && (!joint || !until)) return true;
	const on = (other) => (at === 0 ? other === until : matches(other, chain, until, at - 1));
	if (joint === '>') return Boolean(el.parentElement) && on(el.parentElement);
	if (joint === '+') return Boolean(el.previousElementSibling) && on(el.previousElementSibling);
	if (joint === '~') {
		for (let other = el.previousElementSibling; other; other = other.previousElementSibling) if (on(other)) return true;
		return false;
	}
	for (let other = el.parentElement; other; other = other.parentElement) if (on(other)) return true;
	return false;
}

/** True when `el` holds, or is followed by, what a relative selector asks for (:has). */
function holdsOne(el, chain) {
	const [{ joint }] = chain.parts;
	const from = joint ? chain : { ...chain, parts: [{ ...chain.parts[0], joint: ' ' }, ...chain.parts.slice(1)] };
	const asked = [];
	const inside = (parent) => { for (const kid of parent.children) { asked.push(kid); inside(kid); } };
	inside(el);
	if (joint === '+' || joint === '~') for (let next = el.nextElementSibling; next; next = next.nextElementSibling) { asked.push(next); inside(next); }
	return asked.some((one) => matches(one, from, el));
}

// ---------------------------------------------------------------- values

/** What a short property says by the long names asked for here: [[name, value]]. */
function longhands(name, value) {
	const parts = cutAt(value, ' ');
	const four = ([top, right = top, bottom = top]) => ({ top, bottom });
	if (name === 'margin' || name === 'padding') {
		const { top, bottom } = four(parts);
		return [[`${name}-top`, top], [`${name}-bottom`, bottom]];
	}
	const border = /^border(-top|-bottom|-block)?$/.exec(name);
	if (border) {
		const width = parts.find((one) => /^-?[\d.]|^(?:calc|var)\(/.test(one)) || '0';
		return (border[1] && border[1] !== '-block' ? [border[1]] : ['-top', '-bottom']).map((side) => [`border${side}-width`, width]);
	}
	return [[name, value]];
}

/**
 * A value with its tokens filled in: the edition's own (`tokens`), then what a rule says of the name for the
 * element or one it stands in (`local`: a listing's frame names its own width so), then the value's own fallback.
 */
function filled(value, tokens, local = () => null) {
	let text = value;
	for (let turn = 0; turn < 20 && text.includes('var('); turn += 1) {
		text = text.replace(/var\(\s*(--[\w-]+)\s*(?:,([^()]*(?:\([^()]*\)[^()]*)*))?\)/g, (_, name, other) => {
			if (tokens.has(name)) return tokens.get(name);
			const near = local(name);
			if (near !== null) return near;
			if (other === undefined) throw new Error(`cascade.mjs has no token ${name}`);
			return other.trim() || '0';
		});
	}
	return text;
}

/** A length in pt: a number with its unit, or calc() of some. */
export function points(text) {
	if (!text || text === '0' || text === 'auto') return 0;
	const sum = text.replace(/calc/g, '').replace(/(-?\d*\.?\d+)(pt|px|in|em|%)?/g, (_, number, unit) => {
		if (unit === 'em' || unit === '%') throw new Error(`cascade.mjs reckons no ${unit}: ${text}`);
		return String(Number(number) * ({ px: 0.75, in: 72 }[unit] ?? 1));
	});
	if (!/^[\d.+\-*/()\s]+$/.test(sum)) throw new Error(`cascade.mjs cannot reckon: ${text}`);
	return Function(`return ${sum}`)();
}

/** The winning value of a property for an element or one of its two made parts (`how.part`: 'before', 'after'), or null. */
export function said(element, property, how = {}) {
	const { size = 'm', density = 'regular', face = 'site', media = 'print', part = '' } = how;
	let best = null;
	// (the style attribute: after every rule, and stronger than any selector)
	const own = part ? [] : rulesIn(`${element.getAttribute('style') || ''};`, ['style']).map((rule) => ({ ...rule, selectors: null }));
	[...rules(), ...own].forEach(({ selectors, queries, declarations }, place) => {
		const speaks = declarations.flatMap(([name, value, important]) => longhands(name, value).map(([long, is]) => [long, is, important])).filter(([name]) => name === property);
		if (!speaks.length || !queries.every((query) => holds(query, media))) return;
		const weights = selectors ? selectors.flatMap(listOf).filter((chain) => chain.pseudo === part && matches(element, chain)).map((chain) => chain.weight).sort((a, b) => weigh(b, a)) : [[Infinity, 0, 0]];
		if (!weights.length) return;
		const [, value, important] = speaks.at(-1);
		const one = { value, important, weight: weights[0], place };
		if (!best || Number(one.important) - Number(best.important) > 0 || (one.important === best.important && weigh(one.weight, best.weight) >= 0)) best = one;
	});
	if (best === null) return null;
	// (a name the edition's tokens do not have may be said by a rule for the element itself or for one it stands in: it is inherited)
	const local = (name) => {
		for (let one = element; one && typeof one.getAttribute === 'function'; one = one.parentElement) {
			const near = said(one, name, { ...how, part: one === element ? part : '' }) ?? (one === element && part ? said(one, name, { ...how, part: '' }) : null);
			if (near !== null) return near;
		}
		return null;
	};
	return filled(best.value, tokensOf({ size, density, face }), local);
}

/** A margin of an element in pt: side 'top' or 'bottom'. */
export const spaceOf = (element, side, how) => points(said(element, `margin-${side}`, how));

/** True when nothing closes a box on one side: no padding there and no rule. */
const isOpen = (element, side, how) => points(said(element, `padding-${side}`, how)) === 0 && points(said(element, `border-${side}-width`, how)) === 0;

/** Every margin that meets the edge of a block on one side: its own, and those of the first or last blocks in it that run out through it. */
function meeting(element, side, how) {
	const own = [spaceOf(element, side, how)];
	const kids = Array.from(element.childNodes).filter((node) => node.nodeType === 1 || /\S/.test(node.nodeValue || ''));
	const kid = side === 'top' ? kids[0] : kids.at(-1);
	const isBlock = kid && kid.nodeType === 1 && /^(p|div|ul|ol|li|table|blockquote|details|figure|h[1-6]|hr|dl|dd|dt|section)$/.test(kid.localName);
	return isBlock && isOpen(element, side, how) ? [...own, ...meeting(kid, side, how)] : own;
}

/** True for a block with no size: nothing in it, no height, no rule and no padding. */
const isNothing = (element, how) => element.childNodes.length === 0 && element.localName === 'hr' && said(element, 'height', how) === '0' && isOpen(element, 'top', how) && isOpen(element, 'bottom', how);

/** The space between two blocks of one parent, in pt (see the header). What stands between them may only be a block of no size. */
export function apart(above, below, how) {
	const all = [...meeting(above, 'bottom', how)];
	for (let at = above.nextElementSibling; at !== below; at = at.nextElementSibling) {
		if (!at || !isNothing(at, how)) throw new Error('cascade.mjs: something of a size stands between the two blocks');
		all.push(...meeting(at, 'top', how), ...meeting(at, 'bottom', how));
	}
	all.push(...meeting(below, 'top', how));
	return Math.round((Math.max(0, ...all) + Math.min(0, ...all)) * 1000) / 1000;
}
