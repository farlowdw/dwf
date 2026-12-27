/**
 * v1-lots.test.mjs: what must hold of the hole repairs whatever the page (../measure/holes.js inside a whole settle):
 * pages drawn by lot, each settled, settled again, taken back and given back.
 *
 * HOW IT WORKS
 *   drawn() makes a page of t3-paper.mjs (Letter sheets) from a seed: parts of text, a heading or none, a text of one to
 *   five lines or none, and a block that moves whole: a picture up to the height of a sheet, a box, a formula. The text is
 *   held to its block by its mark (spoken()), as measure/keeps.js has it. A failure says the seed and the page's pieces.
 *   PE_PAGES=8000 draws that many; the suite draws 80.
 *
 * HOW TO CHANGE IT
 *   What must hold is one `check` a line, with the reason as its message. A new kind of piece goes into drawn().
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { MARKS } from '../measure/marks.js';
import { settle } from '../measure/settle.js';
import { paper, wholePage } from './t3-paper.mjs';

const { next: NEXT, parted: PARTED, solid: SOLID, whole: WHOLE_BOX } = MARKS;

/** Numbers from 0 to 1 by lot, the same for the same seed. */
function numbers(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** A text of `lines` lines held to what follows it for as long as it carries the mark. */
function spoken(p, lines) {
	const el = p.make('p', { [NEXT]: '', ...(lines === 2 || lines === 3 ? { [SOLID]: '' } : {}) }, 'The drawing shows it:');
	return p.block(el, {
		below: '--pe-gap',
		rows() {
			this.holdsNext = el.hasAttribute(NEXT);
			return Array.from({ length: lines }, (_, k) => ({ height: p.line(), node: el.childNodes[0], keep: el.hasAttribute(SOLID) || k < 2 || lines - k < 2 }));
		},
	});
}

/** A block of one piece: a box kept whole, or a formula. */
const piece = (p, el, height, spaces) => p.block(el, { ...spaces, rows: () => [{ height, node: el.childNodes[0] }] });

/** The page of a seed: { p, parts: [{ head, lead, lines, block }], said } (`said`: its pieces in words). */
function drawn(seed) {
	const next = numbers(seed);
	const int = (from, to) => from + Math.floor(next() * (to - from + 1));
	const p = paper();
	const said = [];
	const heads = Array.from({ length: int(3, 8) }, () => next() < 0.5);
	const ids = heads.flatMap((yes, k) => (yes ? [`part-${k}`] : []));
	if (ids.length && next() < 0.7) p.contents(...ids);
	const parts = heads.map((yes, k) => {
		for (let m = int(0, 2); m > 0; m -= 1) {
			const lines = int(1, 12);
			said.push(`p${lines}`);
			p.words(lines);
		}
		const head = yes ? p.heading(`Part ${k}`, `part-${k}`) : null;
		const lines = [1, 2, 3, 3, 5][int(0, 4)];
		const lead = next() < 0.9 ? spoken(p, lines) : null;
		const kind = next();
		const tall = kind < 0.7 ? int(300, 797) : int(200, 700);
		said.push(...(yes ? ['h2'] : []), ...(lead ? [`lead${lines}`] : []), `${kind < 0.7 ? 'picture' : kind < 0.85 ? 'box' : 'formula'}${tall}`);
		const block = kind < 0.7
			? p.picture(tall).parentElement
			: kind < 0.85
				? piece(p, p.make('div', { [WHOLE_BOX]: '' }, 'A box kept whole.'), tall, { below: '--pe-gap' })
				: piece(p, p.make('span', { class: 'katex-display' }, 'E = mc'), tall, { above: '--pe-math-above', below: '--pe-math-below' });
		return { head, lead, lines, block };
	});
	const end = int(4, 20);
	said.push(`p${end}`);
	p.words(end);
	return { p, parts, said: said.join(' ') };
}

test('pages by lot: a settle repairs what it repairs and leaves no trace of the rest; made again it is the same page; given back, the page it was', () => {
	const pages = Number(process.env.PE_PAGES) || 80;
	const seen = { closed: 0, parted: 0, back: 0 };
	for (let seed = 1; seed <= pages; seed += 1) {
		const { p, parts, said } = drawn(seed);
		const check = (holds, why) => assert.ok(holds, `seed ${seed}: ${why}: ${said}`);
		const settled = () => settle(p.ctx, { standing: p.standing });
		const start = wholePage(p.doc);
		const unrepaired = p.lay().sheets;
		const mark = p.ctx.ledger.mark();
		const result = settled();
		const laid = p.lay();
		const page = wholePage(p.doc);
		const { steps, issues } = p.log.read();
		const tried = steps.filter((step) => step.name === 'holes').flatMap((step) => step.data.tried);

		check(result.converged && issues.length === 0, 'it ends firm');
		check(laid.sheets === result.sheets && laid.sheets <= unrepaired, `the repairs leave no more sheets than there were (${unrepaired} to ${laid.sheets})`);
		const backs = tried.filter((one) => one.back && one.stays).length;
		for (const { head, lead, lines, block } of parts) {
			if (!lead || !lead.hasAttribute(PARTED)) continue;
			seen.parted += 1;
			check(!lead.hasAttribute(NEXT), 'a text that let go is not held any more');
			const [text, opens] = [lead, block].map((el) => laid.sheetOf(el));
			check(opens === text || opens === text + 1, `a text that let go stands on the sheet of its block or right before it (${text}, ${opens})`);
			check(!head || lines >= 3 || backs > 0, 'right under a heading a text of one line or two lets go only where it stood alone');
		}
		seen.closed += result.holes.closed.length;
		seen.back += backs;

		const again = settled();
		check(wholePage(p.doc) === page && again.sheets === result.sheets, 'settled again it is the same page');
		p.ctx.ledger.rollback(mark);
		check(p.lay().sheets === unrepaired, 'taken back, the page has the sheets it had');
		const afresh = settled();
		check(afresh.sheets === result.sheets && wholePage(p.doc) === page, 'and settled then it is the same page once more');
		p.ctx.ledger.restore();
		check(wholePage(p.doc) === start, 'given back it is the page it was, to the letter');
	}
	assert.ok(seen.closed >= pages / 2 && seen.parted >= pages / 20 && seen.back >= 1, `the lot draws pages that need repairs: ${JSON.stringify(seen)}`);
});
