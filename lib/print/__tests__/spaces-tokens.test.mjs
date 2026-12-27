/**
 * spaces-tokens.test.mjs: when a settle from smaller spaces reads the spacing tokens it multiplies
 * (../measure/lastsheet.js > fewerHoles), in whole settles on the paper of t3-paper.mjs. What comes of such a settle is
 * spaces-holes.test.mjs's.
 *
 * THE PROMISE
 *   Every try writes the page's own spaces times a factor on the root, so it wants the values the page has without a factor.
 *   Those are the page's after the way back (every change of the settle that stands taken away); but asked for there, a
 *   page that has just been changed is laid out whole for the answer. So they are read before, under the layout of the
 *   page that stands, which costs nothing. That reading is worth what the later one is only if the root is then the very
 *   root it was: the rules that set the tokens go by the root's attributes. Any other attribute, one more, one less,
 *   another value, a word in its style attribute, and they are read again. And it is not made at all where the page that
 *   stands has smaller spaces already (its last sheet was saved by them): those are not the page's own.
 *   A reading used where it does not hold gives every space of the printed page a wrong size and no word of it; a reading
 *   made again for nothing costs a layout and shows in no result. So the tests ask for both: which values were written, and
 *   how often, when and under what the root was asked.
 *
 * HOW IT WORKS
 *   settled(p) settles a page and tells the readings: [{ during, changes }]. `during`: the measure a reading was made in,
 *   'the first look' for the one this step takes of the page that stands ('spaces', like those it takes of its tries), or
 *   'between' two measures; `changes`: how many changes of the settle stood on the page then (0: after the way back).
 *   otherwise(p, holds) has the root's tokens be three times their size while `holds()`, as a rule for an attribute would.
 *
 * HOW TO CHANGE IT
 *   What the root is compared by (rootAs) gets a line in DIFFERENCES for each new way it can differ. A page: what comes of
 *   its holes is reckoned in spaces-holes.test.mjs, where these stand too.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { LEADING, SPACES, TYPE } from '../measure/lastsheet.js';
import { settle } from '../measure/settle.js';
import { paper, wholePage } from './t3-paper.mjs';

const NAMES = [...SPACES, ...TYPE, ...LEADING];

/** The space between two blocks, as the stylesheet has it. */
const GAP = '9pt';

const texts = (count, lines) => Array.from({ length: count }, () => ['words', lines]);

/** Pages by their blocks, and the factors their holes are settled from: [tried, kept]. */
const PAGES = {
	one: [[...texts(11, 10), ['picture', 380], ['words', 12]], [0.92], 0.92],
	two: [[['words', 18], ['picture', 760]], [0.92, 0.85], 0.85],
	neither: [[['picture', 360], ['picture', 780]], [0.92, 0.85], false],
	// (smaller spaces have saved the last sheet of these first)
	saved: [[['words', 26], ['picture', 590], ['picture', 770], ['words', 18], ['words', 27]], [0.92, 0.85], 0.85],
	savedNeither: [[['words', 27], ['picture', 830], ['words', 23], ['words', 19]], [0.85], false],
};

function pageOf([blocks]) {
	const p = paper();
	for (const [kind, size] of blocks) p[kind](size, kind === 'picture' ? { width: 300 } : undefined);
	p.colophon();
	return p;
}

/**
 * Settles a page: { result, readings, spaces, issues, own }. `spaces`: what the step 'spaces' said; `own(name)`: the root's
 * own style for a token now. `then(n)`: called after the n-th measure (from 1) has read.
 */
function settled(p, then = () => {}) {
	const readings = [];
	const { getComputedStyle } = p.win;
	let measures = 0;
	let measuring = false;
	p.win.getComputedStyle = (node) => {
		const style = getComputedStyle(node);
		if (node !== p.html) return style;
		// (one reading asks one style for every name)
		let one = null;
		return { ...style, getPropertyValue: (name) => {
			if (NAMES.includes(name)) {
				if (!one) readings.push(one = { at: measuring ? measures : 0, changes: p.ctx.ledger.size, names: [] });
				one.names.push(name);
			}
			return style.getPropertyValue(name);
		} };
	};
	const measure = (ctx, how) => {
		measures += 1;
		measuring = true;
		try {
			return p.measure(ctx, how);
		} finally {
			measuring = false;
			then(measures);
		}
	};
	const result = settle(p.ctx, { measure });
	const { steps, issues } = p.log.read();
	const whys = steps.filter((step) => step.name.startsWith('measure#')).map((step) => step.data.why);
	if (whys.includes('spaces')) whys[whys.indexOf('spaces')] = 'the first look';
	const spaces = steps.filter((step) => step.name === 'spaces').map((step) => step.data);
	assert.equal(spaces.length, 1);
	return {
		result, issues, whys, spaces: spaces[0],
		readings: readings.map(({ at, changes, names }) => {
			assert.deepEqual(names, NAMES, 'every token, once');
			return { during: at ? whys[at - 1] || 'a measure that failed' : 'between', changes };
		}),
		own: (name) => p.html.style.getPropertyValue(name),
	};
}

/** Has the root's tokens be other than the stylesheet's while `holds()`: three times their size, as a rule for something on the root would have them. */
function otherwise(p, holds) {
	const { getComputedStyle } = p.win;
	p.win.getComputedStyle = (node) => {
		const style = getComputedStyle(node);
		if (node !== p.html) return style;
		return { ...style, getPropertyValue: (name) => {
			const value = style.getPropertyValue(name);
			return NAMES.includes(name) && holds() ? value.replace(/^[\d.]+/, (number) => String(Number(number) * 3)) : value;
		} };
	};
}

test('the tokens are read once for all the tries, under the layout of the page that stands', () => {
	for (const name of ['one', 'two', 'neither']) {
		const [, tried, kept] = PAGES[name];
		const p = pageOf(PAGES[name]);
		const { readings, spaces, whys, own } = settled(p);
		assert.deepEqual([spaces.tried.map((one) => one.factor), spaces.kept], [tried, kept], name);
		assert.deepEqual(readings.map((one) => one.during), ['the first look'], name);
		// (and there was a look after every try, which asked for none)
		assert.equal(whys.filter((why) => why === 'spaces').length, tried.length);
		assert.equal(own('--pe-gap'), kept ? `calc(${GAP} * ${kept})` : '', name);
	}
});

test('where the page that stands has smaller spaces already the tokens are read after the way back, off the page without them', () => {
	for (const name of ['saved', 'savedNeither']) {
		const [, tried, kept] = PAGES[name];
		const p = pageOf(PAGES[name]);
		const { readings, spaces, own } = settled(p);
		assert.deepEqual([spaces.tried.map((one) => one.factor), spaces.kept], [tried, kept], name);
		// (once for the last sheet, whose spaces were made smaller first, and once here)
		assert.deepEqual(readings, [{ during: 'between', changes: 0 }, { during: 'between', changes: 0 }], name);
		// (its own space times the one factor, never a factor of what another had made of it)
		const factor = kept || p.log.read().steps.find((step) => step.name === 'last-sheet').data.factor;
		assert.equal(own('--pe-gap'), `calc(${GAP} * ${factor})`, name);
	}
});

/** What the steps of a settle may leave otherwise on the root than they found it: what it had, and the change, through the ledger. */
const DIFFERENCES = {
	'one attribute more': [{}, (ledger, root) => ledger.attr(root, 'data-note', 'x')],
	'one more, without a value': [{}, (ledger, root) => ledger.attr(root, 'data-note', '')],
	'one attribute less': [{ 'data-note': 'x' }, (ledger, root) => ledger.attr(root, 'data-note', null)],
	'an attribute with another value': [{ 'data-note': 'x' }, (ledger, root) => ledger.attr(root, 'data-note', 'y')],
	'another word in the class': [{ class: 'docs-wrapper one' }, (ledger, root) => ledger.attr(root, 'class', 'docs-wrapper two')],
	'a style where there was none': [{}, (ledger, root) => ledger.style(root, '--note', '1')],
	'another value in the style': [{ style: '--note: 1;' }, (ledger, root) => ledger.style(root, '--note', '2')],
};

test('a root that is not as it was under the layout has its tokens read again: one attribute more, less or other, or a word in its style', () => {
	for (const [name, [has, change]] of Object.entries(DIFFERENCES)) {
		const p = pageOf(PAGES.two);
		for (const [attribute, value] of Object.entries(has)) p.html.setAttribute(attribute, value);
		const written = () => p.html.attributes.map((one) => `${one.name}=${one.value}`).sort().join();
		const before = written();
		let changed = null;
		// (as long as the change stands on the root, a rule for it gives the tokens other values)
		otherwise(p, () => changed !== null && written() === changed);
		const { readings, spaces, own } = settled(p, (n) => {
			if (n > 1) return;
			change(p.ctx.ledger, p.html);
			changed = written();
			assert.notEqual(changed, before);
		});
		assert.deepEqual([spaces.kept, own('--pe-gap')], [0.85, `calc(${GAP} * 0.85)`], name);
		assert.deepEqual(readings.map((one) => [one.during, one.changes > 0]), [['the first look', true], ['between', false]], name);
	}
});

test('a root changed by the settle and put back by it is the root it was: the tokens are not read again', () => {
	const p = pageOf(PAGES.two);
	p.html.setAttribute('data-note', 'x');
	const { readings, own } = settled(p, (n) => {
		if (n === 1) p.ctx.ledger.attr(p.html, 'data-note', 'y');
		if (n === 2) p.ctx.ledger.attr(p.html, 'data-note', 'x');
	});
	assert.deepEqual([own('--pe-gap'), readings.map((one) => one.during)], [`calc(${GAP} * 0.85)`, ['the first look']]);
});

test('a root that cannot say which attributes it has: the tokens are read after the way back, as before', () => {
	const p = pageOf(PAGES.two);
	p.html.getAttributeNames = undefined;
	const { readings, own } = settled(p);
	assert.equal(own('--pe-gap'), `calc(${GAP} * 0.85)`);
	assert.deepEqual(readings.at(-1), { during: 'between', changes: 0 });
});

test('tokens that cannot be read under the layout: the step tries nothing, and the page is the one its steps had left', () => {
	const plain = pageOf(PAGES.two);
	// (a ledger with no way back: the settle does not ask about its holes at all)
	plain.ctx.ledger = Object.create(plain.ctx.ledger, { redo: { value: undefined } });
	settle(plain.ctx, { measure: plain.measure });

	const p = pageOf(PAGES.two);
	const { getComputedStyle } = p.win;
	p.win.getComputedStyle = (node) => {
		const style = getComputedStyle(node);
		return node !== p.html ? style : { ...style, getPropertyValue: (name) => {
			if (name === NAMES.at(-1)) throw new Error('no styles');
			return style.getPropertyValue(name);
		} };
	};
	const { result, spaces, issues } = settled(p);
	assert.deepEqual([spaces.kept, spaces.why, 'tried' in spaces], [false, 'a layout failed', false]);
	assert.deepEqual(issues.map(({ code, data }) => [code, data.message]), [['failed:measure', 'no styles']]);
	assert.equal(result.exact, false);
	assert.equal(wholePage(p.doc), wholePage(plain.doc));
});

test('tokens that are to be read again and cannot be: the settle fails, and the page and the ledger are as they were before it', () => {
	const p = pageOf(PAGES.two);
	const asFound = wholePage(p.doc);
	const size = p.ctx.ledger.size;
	const { getComputedStyle } = p.win;
	let measuring = false;
	p.win.getComputedStyle = (node) => {
		const style = getComputedStyle(node);
		return node !== p.html ? style : { ...style, getPropertyValue: (name) => {
			if (name === NAMES.at(-1) && !measuring) throw new Error('no styles');
			return style.getPropertyValue(name);
		} };
	};
	let n = 0;
	const result = settle(p.ctx, { measure: (ctx, how) => {
		measuring = true;
		try {
			return p.measure(ctx, how);
		} finally {
			measuring = false;
			n += 1;
			if (n === 1) p.ctx.ledger.attr(p.html, 'data-note', 'x');
		}
	} });
	assert.deepEqual(p.log.read().issues.map(({ code, data }) => [code, data.message]), [['failed:settle', 'no styles']]);
	assert.equal(result.exact, false);
	assert.deepEqual([wholePage(p.doc) === asFound, p.ctx.ledger.size], [true, size]);
});
