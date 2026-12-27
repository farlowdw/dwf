/**
 * paginate-walk-chance.test.mjs: the measure's walk of the boxes made from the walk before
 * (../measure/paginate.js), on pages and changes made up by chance. Two pages are alike to the letter and get
 * the same changes through their ledgers. The layout of one makes its walks from one another, the layout of the
 * other is told to walk whole every time, and after every round of changes the two must carry the same marks; and,
 * on pages where boxes come into sight by rules that reach them from afar, hold the same boxes not trusted and the
 * same boxes passed over. paginate-walk.test.mjs and paginate-walk-kept.test.mjs have the same promises case by case;
 * here is what no one thought of.
 * Run with `node --test shared/lib/print/__tests__/paginate-walk-chance.test.mjs`.
 *
 * The chance is a number's (chanceOf): every run makes the same pages and the same changes, and nothing here
 * reads a clock. A failure names the number of its pages and the changes made to them so far.
 *
 * LEFT OUT, each with a test of its own marked `todo` in paginate-walk.test.mjs, to be put in here once the code
 * is mended: changes inside a formula, a listing's line or a drawing (INSIDE says what counts as one), rules
 * that ask whether a box is empty, and in the test of far rules the boxes the walk holds already.
 *
 * HOW TO CHANGE IT
 *   A new thing the walk finds: a mark in OWN with what its rule gives. A new way for one box to change another
 *   near it: a rule in NEAR. A new kind of change of the ledger's: a line in changeBoth(). To hunt wider for an
 *   evening, raise PAGES here for the time being (100 pages of 6 rounds take a test about 2 s).
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { standing } from '../measure/paginate.js';
import { h, pageText } from './fakeDom.mjs';
import { after, drawing, follow, holding, own, SCROLLS, STILL, walkStage, within } from './t4-walkStage.mjs';

/** How many pairs of pages each test makes, and how many times each is changed and laid out again. */
const PAGES = 40;
const ROUNDS = 6;

/** The most changes made between two layouts. */
const MOST_CHANGES = 4;

/** What a walk does not enter: nothing in one is changed here (see LEFT OUT). */
const INSIDE = '.katex, .katex-display, .token-line, svg';

/** Marks that change the box they are on, by what the page's rule gives it. */
const OWN = {
	'data-scrolls': SCROLLS,
	'data-hides': { overflowX: 'hidden', overflowY: 'hidden' },
	'data-across': { overflowX: 'auto' },
	'data-clips': { overflowX: 'clip', overflowY: 'visible' },
	'data-before': { breakBefore: 'page' },
	'data-after': { breakAfter: 'left' },
	'data-whole': { breakInside: 'avoid-page' },
	'data-late': { contentVisibility: 'auto', contain: 'size' },
	'data-gone': { display: 'none' },
	'data-flex': { display: 'flex', minWidth: 'auto', minHeight: 'auto' },
};

/** Marks that change a box near the one they are on: the box after it, all in that one, the box that holds it, all in it. */
const isMarked = (element) => element.classList.contains('x');
const NEAR = [
	[after('data-on'), SCROLLS],
	[after('data-off'), { ...STILL, breakBefore: 'auto' }],
	[holding('data-on'), { breakInside: 'avoid-page' }],
	[holding('data-off'), STILL],
	[(element) => isMarked(element) && within('data-on')(element), { breakAfter: 'page' }],
	[(element) => isMarked(element) && within('data-off')(element), { ...STILL, contentVisibility: 'visible' }],
	[(element) => {
		for (let above = element; above; above = above.parentElement) if (after('data-next')(above)) return isMarked(element);
		return false;
	}, { overflowX: 'scroll', overflowY: 'visible' }],
];

/** Marks that change boxes anywhere on the page. No page has one from the start: the first one set is what changes them. */
const somewhere = (mark) => (element) => element.ownerDocument.querySelector(`[${mark}]`) !== null;
const FAR = [
	[(element) => element.classList.contains('y') && somewhere('data-far')(element), { ...SCROLLS, breakBefore: 'recto' }],
	[(element) => isMarked(element) && somewhere('data-farther')(element), STILL],
];

/** Marks of a part whose ink may leave the boxes that hold it, and of a block set in a line (above.js > inkLeaves). */
const LEAVES = [[own('data-placed'), { position: 'absolute' }], [own('data-line'), { display: 'inline' }]];

/**
 * Every fourth box of the pages with lamps is not displayed until one of LAMPS lamps is lit, each lamp's by its number.
 * The lamps are marks on a box outside the walk (the first of the body), and they are lit by hand between two rounds:
 * no ledger names what a lamp displays, and nothing goes out of sight again by one.
 */
const LAMPS = 3;
const lamp = (doc) => doc.body.firstElementChild;
const unlit = (element) => element.n % 4 === 1 && !lamp(element.ownerDocument).hasAttribute(`data-lit-${element.n % LAMPS}`);

const RULES = [...Object.entries(OWN).map(([mark, gives]) => [own(mark), gives]), ...NEAR];
const MARKS = [...Object.keys(OWN), 'data-on', 'data-off', 'data-next'];

/** Chance from a number: the same number, the same chances, in the same order. */
function chanceOf(number) {
	let state = number;
	const next = () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let mixed = Math.imul(state ^ (state >>> 15), state | 1);
		mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
	};
	const upTo = (most) => Math.floor(next() * (most + 1));
	return { next, upTo, pick: (list) => list[upTo(list.length - 1)] };
}

/** A piece of a page made up: a text, or an element with up to three pieces in it, `deep` levels of them. */
function madeUp(chance, deep) {
	if (chance.next() < 0.15) return { text: chance.pick(['\n', 'words', ' ']) };
	const attributes = {};
	for (let i = 0; i < 2; i += 1) if (chance.next() < 0.3) attributes[chance.pick(MARKS)] = '';
	if (chance.next() < 0.4) attributes.class = chance.pick(['x', 'y', 'x y']);
	if (chance.next() < 0.1) attributes.style = chance.pick(['color:red', 'overflow: auto;', 'display: flex; min-width: auto;', '']);
	const kind = chance.next();
	if (kind < 0.15) attributes.class = chance.pick(['katex', 'katex-display', 'token-line']);
	const pieces = Array.from({ length: deep > 0 ? chance.upTo(3) : 0 }, () => madeUp(chance, deep - 1));
	return { tag: kind > 0.96 ? 'svg' : 'div', attributes, pieces };
}

/**
 * Two pages of the same made-up pieces, a layout standing on each. `near` makes its walks from one another,
 * `whole` never does; { stage, layout, ledger, nodes, build } of each. A node has the same number on both (nodes, `n`).
 */
function twins(rules, pieces) {
	const [near, whole] = [false, true].map((always) => {
		const stage = walkStage({ rules });
		const nodes = [];
		const build = (piece) => {
			let node;
			if (piece.text !== undefined) node = stage.doc.createTextNode(piece.text);
			else node = (piece.tag === 'svg' ? drawing : h)(stage.doc, piece.tag, piece.attributes);
			node.n = nodes.push(node) - 1;
			for (const inner of piece.pieces || []) node.appendChild(build(inner));
			return node;
		};
		stage.put(...pieces.map(build));
		const layout = standing(stage.ctx, { whole: always });
		follow(layout, stage.ledger);
		return { stage, layout, ledger: stage.ledger, nodes, build };
	});
	return { near, whole, both: (change) => [near, whole].forEach(change) };
}

/** One change made up, on both pages of a pair (`marks`: those it may set or take off); returns what it was, or null when chance picked nothing that can be. */
function changeBoth({ near, both }, chance, marks) {
	const open = near.nodes.filter((node) => node.isConnected && !(node.parentElement && node.parentElement.closest(INSIDE)));
	const elements = open.filter((node) => node.nodeType === 1);
	const texts = open.filter((node) => node.nodeType === 3);
	const holders = elements.filter((element) => !element.matches(INSIDE));
	const kind = chance.next();
	if (!holders.length) return null;
	const element = chance.pick(elements);
	const holder = chance.pick(holders);
	if (kind < 0.45) {
		const mark = chance.pick(marks);
		const value = element.hasAttribute(mark) ? null : '';
		both(({ ledger, nodes }) => ledger.attr(nodes[element.n], mark, value));
		return `${mark} ${value === null ? 'off' : 'on'} ${element.n}`;
	}
	if (kind < 0.52) {
		const [property, value] = chance.pick([['overflow', 'auto'], ['overflow', null], ['display', 'flex'], ['break-before', 'page'], ['color', 'red']]);
		both(({ ledger, nodes }) => ledger.style(nodes[element.n], property, value));
		return `style ${property}: ${value} of ${element.n}`;
	}
	if (kind < 0.58) {
		const name = chance.pick(['katex', 'token-line', 'x', 'y']);
		const [add, remove] = element.classList.contains(name) ? [[], [name]] : [[name], []];
		both(({ ledger, nodes }) => ledger.cls(nodes[element.n], add, remove));
		return `class ${name} ${add.length ? 'on' : 'off'} ${element.n}`;
	}
	if (kind < 0.62) {
		if (!texts.length) return null;
		const text = chance.pick(texts);
		const words = `other words ${chance.upTo(99)}`;
		both(({ ledger, nodes }) => ledger.text(nodes[text.n], words));
		return `text ${text.n}`;
	}
	if (kind < 0.74) {
		const piece = madeUp(chance, 1);
		const at = chance.upTo(holder.childNodes.length);
		both(({ ledger, nodes, build }) => ledger.insert(build(piece), nodes[holder.n], nodes[holder.n].childNodes[at] || null));
		return `put in at ${at} of ${holder.n}: ${JSON.stringify(piece)}`;
	}
	const node = chance.pick(open);
	if (kind < 0.84) {
		both(({ ledger, nodes }) => ledger.remove(nodes[node.n]));
		return `take out ${node.n}`;
	}
	if (kind < 0.93) {
		if (node.contains(holder)) return null;
		const before = chance.pick([...holder.childNodes.filter((one) => one !== node), null]);
		both(({ ledger, nodes }) => ledger.move(nodes[node.n], nodes[holder.n], before && nodes[before.n]));
		return `move ${node.n} into ${holder.n} before ${before ? before.n : 'nothing'}`;
	}
	const mark = chance.upTo(near.ledger.size);
	both(({ ledger }) => ledger.rollback(mark));
	return `roll back to ${mark}`;
}

/** Makes PAGES pairs of pages, numbered from `first` on, and changes each ROUNDS times; `check(pair, told)` after each round, the layouts up again. */
function everyRound({ first, rules, marks }, check) {
	for (let number = first; number < first + PAGES; number += 1) {
		const chance = chanceOf(number);
		const pair = twins(rules, Array.from({ length: 4 + chance.upTo(3) }, () => madeUp(chance, 3)));
		const told = [`the pages of ${number}`];
		for (let round = 0; round < ROUNDS; round += 1) {
			for (let changes = 1 + chance.upTo(MOST_CHANGES - 1); changes > 0; changes -= 1) told.push(changeBoth(pair, chance, marks) || 'nothing');
			pair.both(({ layout }) => {
				layout.rest();
				layout.up();
			});
			told.push('laid out');
			check(pair, told.join('\n'));
		}
		pair.both(({ layout, ledger }) => {
			layout.end();
			ledger.restore();
		});
		assert.equal(pageText(pair.near.stage.doc), pageText(pair.whole.stage.doc), `given back alike\n${told.join('\n')}`);
	}
}

const isWhole = (layout) => layout.measure({ read: () => 0 }).laid.whole;

test('whatever changes, and however often, the walk made from the last one marks what a walk of the whole page marks, and audit() says so', () => {
	const kinds = { near: 0, whole: 0 };
	everyRound({ first: 1, rules: RULES, marks: MARKS }, ({ near, whole }, told) => {
		kinds[isWhole(near.layout) ? 'whole' : 'near'] += 1;
		assert.equal(near.stage.body(), whole.stage.body(), told);
		assert.equal(near.layout.audit(), true, told);
	});
	assert.deepEqual(kinds, { near: PAGES * ROUNDS, whole: 0 }, 'every walk of these was made from the one before');
});

test('where a rule reaches from a changed box to one far from it, audit() is false for every walk that missed a box and true for every walk that is right, and a whole walk mends the page', () => {
	const styleOf = (element) => element.getAttribute('style') || '';
	const seen = { right: 0, missed: 0, held: 0 };
	everyRound({ first: 1001, rules: [...RULES, ...FAR], marks: ['data-scrolls', 'data-on', 'data-far', 'data-farther'] }, ({ near, whole }, told) => {
		const wrong = near.nodes.filter((node) => node.nodeType === 1 && node.isConnected && styleOf(node) !== styleOf(whole.nodes[node.n]));
		if (!wrong.length) {
			seen.right += 1;
			assert.equal(near.layout.audit(), true, told);
			return;
		}
		const missed = wrong.filter((element) => !styleOf(element).includes('!important'));
		seen[missed.length ? 'missed' : 'held'] += 1;
		if (missed.length) assert.equal(near.layout.audit(), false, told);
		// (What the settle does then. Done in either case: the next round starts from marks that are right.)
		near.layout.touch(null);
		near.layout.rest();
		near.layout.up();
		assert.equal(near.stage.body(), whole.stage.body(), told);
	});
	assert.ok(seen.right > 0 && seen.missed > 0, `both kinds of walk were met: ${JSON.stringify(seen)}`);
});

/** What a layout's walk holds beside its marks, by the numbers of the nodes: the boxes its readers do not trust, and the boxes it passed over (asked by a walk made from it for a change of the page's foot, which stands by itself). */
function heldBeside({ stage }, layout) {
	const numbers = (elements) => elements.filter((element) => element.n !== undefined).map((element) => element.n).sort((a, b) => a - b);
	const loose = numbers(Array.from(layout.measure({ read: (api) => api.loose }).answer || []));
	layout.touch([stage.at('foot')]);
	layout.rest();
	stage.clear();
	layout.up();
	return { loose, dark: numbers(stage.seen.filter(({ what, up }) => what === 'style' && up.includes('probe')).map(({ of }) => of)) };
}

test('whatever comes into sight, by a change or by a rule from afar that no change names, the walk made from the last one marks what a walk of the whole page marks, trusts the boxes it trusts, and passes over the boxes it passes over, each asked once', () => {
	const met = { dark: 0, lit: 0, loose: 0 };
	let page = null;
	const rules = [...RULES, ...LEAVES, [unlit, { display: 'none' }]];
	everyRound({ first: 2001, rules, marks: [...MARKS, 'data-placed', 'data-line'] }, (pair, told) => {
		const { near, whole, both } = pair;
		if (page !== pair) page = Object.assign(pair, { lit: 0, round: 0 });
		assert.equal(near.stage.body(), whole.stage.body(), told);
		assert.equal(isWhole(near.layout), false, told);
		assert.equal(near.layout.audit(), true, told);
		whole.layout.rest();
		const afresh = standing(whole.stage.ctx);
		const there = heldBeside(whole, afresh);
		afresh.end();
		whole.layout.up();
		const here = heldBeside(near, near.layout);
		assert.deepEqual(here, there, told);
		assert.equal(near.stage.body(), whole.stage.body(), `${told}\na walk later`);
		if (here.dark.length) met.dark += 1;
		if (here.loose.length) met.loose += 1;
		// (the lamps are lit one after the other, one for every second round)
		pair.round += 1;
		if (pair.round % 2 === 1 || pair.lit === LAMPS) return;
		if (here.dark.some((n) => n % 4 === 1 && n % LAMPS === pair.lit)) met.lit += 1;
		both(({ stage }) => lamp(stage.doc).setAttribute(`data-lit-${pair.lit}`, ''));
		pair.lit += 1;
	});
	assert.ok(met.dark > PAGES && met.lit > PAGES / 2 && met.loose > PAGES, `boxes passed over, lit and not trusted were met: ${JSON.stringify(met)}`);
});
