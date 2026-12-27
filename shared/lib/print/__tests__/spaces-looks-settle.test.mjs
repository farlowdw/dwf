/**
 * spaces-looks-settle.test.mjs: which of a settle's changes of the page's root come with the word that keeps the
 * layout's walk of the boxes (../measure/settle.js > measurer > scaled; ../measure/paginate.js > touch > A LOOK'S
 * SPACES). The last-sheet step (../measure/lastsheet.js > endAt) gives it for the looks' own change of the root
 * and for no other: the page that is settled afresh, the one that is believed, starts from the root's change
 * told plainly, and so from a walk of the whole page. The pages are the paper of t3-paper.mjs, really laid out;
 * the layout is the paper's own, wrapped so that it says what it was told. What the layout and the measurer do
 * with the word is in spaces-looks.test.mjs.
 * Run with `node --test shared/lib/print/__tests__/spaces-looks-settle.test.mjs`.
 *
 * HOW TO CHANGE IT
 *   A new place that writes the spaces for a look gives the word as endAt does (lastsheet.js > spaced), and the
 *   first test here then names why its measures are asked: which measures are looks is told by that.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { settle } from '../measure/settle.js';
import { paper, wholePage } from './t3-paper.mjs';

/** A page of `count` paragraphs with a main section's heading before every fourth and a contents list: its last sheet ends on a few lines (lastsheet-settle.test.mjs > SAVED_BY_SPACES). */
function endsOnAFewLines(count = 25) {
	const p = paper();
	const headed = (k) => k % 4 === 0;
	p.contents(...Array.from({ length: count }, (_, k) => k).filter(headed).map((k) => `part-${k}`));
	for (let k = 0; k < count; k += 1) {
		if (headed(k)) p.heading(`Part ${k}`, `part-${k}`);
		p.words(2 + ((k * 5) % 8));
	}
	p.colophon();
	return p;
}

/**
 * Settles a page with a layout that says what it was told, and gives the settle's measures in order, each with
 * why it was asked and what the layout was told of the root between it and the measure before: [{ why, root: [words] }].
 */
function settledTold(p) {
	const events = [];
	const root = p.doc.documentElement;
	const lay = (ctx, options) => {
		const layout = p.standing(ctx, options);
		return {
			...layout,
			measure(how) {
				events.push({ measure: true });
				return layout.measure(how);
			},
			touch(nodes, scaled) {
				if (nodes === null) events.push({ unnamed: true, scaled });
				else if (nodes.includes(root)) events.push({ root: true, scaled });
			},
		};
	};
	const before = p.log.read().steps.length;
	const result = settle(p.ctx, { standing: lay });
	const steps = p.log.read().steps.slice(before);
	const whys = steps.filter((step) => step.name.startsWith('measure#')).map((step) => step.data.why);
	const measures = [];
	let told = [];
	for (const event of events) {
		if (!event.measure) {
			told.push(event.unnamed ? `unnamed:${event.scaled}` : event.scaled);
			continue;
		}
		measures.push({ why: whys[measures.length], root: told });
		told = [];
	}
	assert.equal(measures.length, whys.length, 'every measure of the layout is one the settle logged');
	return { result, measures, said: steps.filter((step) => step.name === 'last-sheet').map((step) => step.data) };
}

test('in a settle whose last sheet the spaces save, the root\'s change before each look comes with the word, and before every other measure without it', () => {
	const p = endsOnAFewLines();
	const { result, measures, said } = settledTold(p);
	assert.equal(said.length, 1);
	assert.ok(said[0].saved && said[0].factor < 1, JSON.stringify(said[0]));
	const afterRoot = measures.filter((one) => one.root.length > 0);
	const looks = afterRoot.filter((one) => one.why === 'last');
	const others = afterRoot.filter((one) => one.why !== 'last');
	assert.ok(looks.length >= 2, `looks: ${looks.length}`);
	for (const look of looks) assert.ok(look.root.every((word) => word === true), `a look: ${JSON.stringify(look.root.slice(0, 4))}`);
	// (the page settled afresh at the factor that was found: its first measure follows the root's change told plainly, the tokens taken back and written)
	assert.ok(others.length >= 1, 'the page was settled afresh');
	for (const other of others) assert.ok(other.root.every((word) => word === false), `${other.why}: ${JSON.stringify(other.root.slice(0, 4))}`);
	// (no measure asked for anything but a look follows a root's change that came with the word, however far back)
	let open = false;
	for (const one of measures) {
		if (one.root.includes(true)) open = true;
		if (one.root.includes(false)) open = false;
		if (one.why !== 'last') assert.equal(open, false, `${one.why} is measured after the looks' spaces were taken back or written plainly`);
	}
	assert.equal(result.converged, true);
});

test('the word changes nothing of the settle: the same page settled with a layout that is told nothing comes to the same page and the same result', () => {
	const told = endsOnAFewLines();
	const plain = endsOnAFewLines();
	const a = settledTold(told);
	const b = settle(plain.ctx, { standing: plain.standing });
	const facts = ({ ms, measures, layouts, rounds, again, headings, ...rest }) => rest;
	assert.equal(wholePage(told.doc), wholePage(plain.doc));
	assert.deepEqual(facts(a.result), facts(b));
	assert.deepEqual([a.result.measures, a.result.layouts], [b.measures, b.layouts]);
});

// (A measureOnce of a test's own, without scaled(), is what every test of lastsheet.test.mjs hands the step: the looks
// then change the root plainly, lastsheet.js > spaced.)
test('with one measure after another, where no layout stands to be told, the looks settle the page as ever: the same page as with a layout that is told', () => {
	const p = endsOnAFewLines();
	const before = p.log.read().steps.length;
	const result = settle(p.ctx, { measure: p.measure });
	const said = p.log.read().steps.slice(before).filter((step) => step.name === 'last-sheet').map((step) => step.data);
	const other = endsOnAFewLines();
	settledTold(other);
	assert.ok(said.length === 1 && said[0].saved && said[0].factor < 1, JSON.stringify(said));
	assert.equal(wholePage(p.doc), wholePage(other.doc));
	assert.equal(result.converged, true);
});

test('where no look is made, no change comes with the word: a page whose last sheet is full enough', () => {
	const p = paper();
	for (let k = 0; k < 12; k += 1) p.words(8);
	p.colophon();
	const { measures, said } = settledTold(p);
	assert.deepEqual(said, []);
	assert.deepEqual(measures.flatMap((one) => one.root).filter((word) => word === true), []);
});
