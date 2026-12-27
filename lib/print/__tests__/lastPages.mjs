/**
 * lastPages.mjs: pages whose last sheet is asked about in a whole settle (../measure/settle.js, ../measure/lastsheet.js), on the paper of
 * t3-paper.mjs, and what the steps of such a settle said. For lastsheet-settle.test.mjs, whose pages are written out for one thing each, and
 * for lastsheet-lots.test.mjs, whose pages are drawn by lot.
 *
 * WHAT IT GIVES
 *   pageOf(...blocks)     a page by its blocks, with the closing lines
 *   drawnPage(seed, how)  a page of blocks drawn by lot, the same at every run, for what must hold whatever a page holds; listedPage(seed, how): one that
 *                   ends with the edition's list of addresses, laid out in as many columns as are written on it (t3-paper.mjs > addresses)
 *   settled(page)   settles a page and says what came of it: the result, what each step said, why each measure was asked and how the page then lies
 *   without(page)   the same settle with a ledger that cannot make a logbook again, which is a settle that looks neither at its last sheet nor at the holes
 *                   it leaves: what a page is compared with
 *   firstAsked(make)   the page as the asking about its own last sheet left it, which has to stand to the letter where all that is asked after it comes to nothing
 *   spacedAt(make, factor, givers)   without() of a page whose spaces were that small from the start, with pictures above a block giving for it or without
 *   keptAt(make, factor, givers)   the page that is once its last sheet was asked about as well: what a page kept for its fewer holes has to be. Which factors
 *                   are tried, how, and which is kept: triedByRule()
 *   endsBy(page)    how many ends of a page as it lies are bare, as good as bare, and hold a quarter of a sheet or less; isBared(page, than): whether that is a new bare end (lastsheet.js: NO NEW BARE END)
 *   madeOf(page, result), triedByRule(stood, at)   what a settle made of a page, as fewerHoles() compares pages, and which pages from smaller spaces are tried for one that stands so and which is kept: cameTo() and byTheRule() of t3-paper.mjs
 *                   with the bare ends, of which those two know nothing
 *   savedBy(step), cameOf(step)   what saved a last sheet, in a word, and what came of an asking, in words: the reasons have names (GATE, LEAST, AFRESH, HOLE, ANOTHER,
 *                   ASKED), and dark() and withList() say two of them together
 *   littleOf(page)  what ends on a few lines on a page as it lies, by the block that ends it: read off the paper, not asked of the module (what a page is held to cost, read so: costOf(), t3-paper.mjs)
 *   numbersOf, sheetsOf, columnsOf, filled, isTight, empty, facts, pageOnly   one thing read off a page, a layout or a result
 *
 * HOW TO CHANGE IT
 *   A step that is told anew: settled() is the one place that sorts what the steps said, and says there what may follow what; an answer with a new word in it: cameOf().
 */

import assert from 'node:assert/strict';

import { AFRESH_FACTORS, LAST_FILL, LEADING, SPACES, TYPE, typeFactor } from '../measure/lastsheet.js';
import { settle } from '../measure/settle.js';
import { cameTo, endsOf, isCheaper, neverSpaced, paper, withoutGivers } from './t3-paper.mjs';

/** Why an asking that has no logbook of the settle that stands gives up: said by those that neverSpaced() (t3-paper.mjs) keeps from trying anything. */
export const NO_WAY_BACK = 'no logbook of the settle that stands';

/**
 * Settles a page: { result, step, part, spaces, ended, late, back, lasts, whys, issues, laid }, what the steps said, each null where it said nothing: `step` the step 'last-sheet', `part`
 * that step a second time, where the list or a picture had saved the page's own last sheet: of an earlier part's end, or of the page's own that holds little once more (settle.js > settleWith), `spaces` the step
 * 'spaces' after them, and after that either `ended`, the step 'last-sheet' once more, of the page that step handed back, or `late`, of the page that stands where it kept none, of what had waited for it
 * (lastsheet.js: WHERE HOLES ARE LEFT); `back` the list of addresses set back in one column, which comes last (listBack). `lasts`: every step 'last-sheet' in order.
 */
export function settled(p, deps = {}) {
	const before = p.log.read().steps.length;
	const result = settle(p.ctx, { measure: p.measure, ...deps });
	const { steps, issues } = p.log.read();
	const own = steps.slice(before);
	const asked = own.filter(({ name, data }) => name === 'spaces' || (name === 'last-sheet' && data.why !== NO_WAY_BACK));
	const back = asked.length && asked.at(-1).data.back ? asked.pop().data : null;
	const at = asked.findIndex(({ name }) => name === 'spaces');
	const [said, after] = (at < 0 ? [asked, []] : [asked.slice(0, at), asked.slice(at + 1)]).map((list) => list.map(({ data }) => data));
	assert.ok(said.length <= 2 && after.length <= 1 && [...said, ...after].every((one) => !one.back), 'one last sheet, one step, one for the holes that are left, and one for the last sheet of the page that stands after that; the list set back in one column at the end');
	const [step = null, part = null] = said;
	const spaces = at < 0 ? null : asked[at].data;
	// (two only so: the first saved the page's own last sheet with every space as it was, and the second tells of a part's end, on the sheets that the first left, or of the page's own once more)
	if (part) {
		assert.ok(step.saved && !step.factor && !step.part && part.sheets === step.to, JSON.stringify(said));
		assert.ok(part.part ? part.part > 1 && part.part < part.sheets && !('list' in part) : !('part' in part), JSON.stringify(said));
	}
	const [ended, late] = after.length && !after[0].late ? [after[0], null] : [null, after[0] || null];
	// (what waited is asked once the tries kept nothing, and only then; not where the page that stood could not be made again: that one is asked about as any page is)
	const asking = part || step;
	assert.ok(own.every(({ name, data }) => name !== 'last-sheet' || !data.waits || !data.saved), 'where the sheet is saved nothing waits, and nothing is said to');
	const waits = Boolean(asking && asking.waits);
	const nothing = Boolean(spaces) && !spaces.kept && spaces.why !== 'the settle that stood could not be made again';
	const barred = own.some(({ name, data }) => name === 'last-sheet' && data.why === NO_WAY_BACK);
	if (!issues.length && !barred) assert.equal(Boolean(late), waits && nothing, `${JSON.stringify(said)}, ${JSON.stringify(spaces)}: what waits for the tries against holes is asked after them`);
	return {
		result, step, part, spaces, ended, late, back, lasts: [...said, ...after, ...(back ? [back] : [])],
		whys: own.filter((one) => one.name.startsWith('measure#')).map((one) => one.data.why), issues, laid: p.lay(),
	};
}

/** The same settle without a look at the last sheet, nor at the holes that are left: the ledger cannot make a logbook again. */
export function without(p, deps = {}) {
	p.ctx.ledger = Object.create(p.ctx.ledger, { redo: { value: undefined } });
	return settled(p, deps);
}

/**
 * The page `make()` gives as the asking about its own last sheet leaves it, whatever comes after that: neither an earlier part's end is asked about nor the holes that are left, nor what
 * waits for those (neverSpaced(), t3-paper.mjs): { p, ...settled() }.
 */
export function firstAsked(make, deps = {}) {
	const p = make();
	p.ctx.ledger = neverSpaced(p.ctx.ledger, { late: false, second: false });
	return { p, ...settled(p, deps) };
}

/** The page `make()` gives with its spaces at `factor` from the start. */
export function spacedPage(make, factor) {
	const p = make();
	const style = p.win.getComputedStyle(p.html);
	const own = new Map([...SPACES, ...TYPE, ...LEADING].map((name) => [name, style.getPropertyValue(name)]));
	for (const [name, value] of own) p.html.style.setProperty(name, `calc(${value} * ${SPACES.includes(name) ? factor : typeFactor(factor)})`);
	return p;
}

/** That page settled without a look at its last sheet or its holes; `givers` false: and without a picture above a block that gives for it. */
export function spacedAt(make, factor, givers = true) {
	const p = spacedPage(make, factor);
	return { p, ...(givers ? without(p) : withoutGivers(() => without(p))) };
}

/**
 * The page that stands where the one with its spaces at `factor` is kept for its fewer holes (lastsheet.js, THE CONTRACT, `spaces: false`), made without that
 * step: spacedAt(), and where its last sheet holds little and a page with such spaces from the start has it saved by its list or by a picture, with no hole
 * more, the page that is then. `by`: 'list' or 'picture'; 'nothing' where nothing gives, null where that sheet is full enough, or stands behind a break the page asks for, and
 * nothing is asked. `givers`: as for spacedAt().
 */
export function keptAt(make, factor, givers = true) {
	const own = spacedAt(make, factor, givers);
	const { used } = own.laid;
	if (used.length < 2 || used.at(-1) > LAST_FILL * own.p.H) return { ...own, by: null };
	const first = () => firstAsked(() => spacedPage(make, factor));
	const saved = givers ? first() : withoutGivers(first);
	if (saved.step.part || saved.step.why === 'a break the page asks for opens it') return { ...own, by: null };
	const by = saved.step.saved && !['spaces', 'both'].includes(savedBy(saved.step)) && saved.result.holes.left.length <= own.result.holes.left.length;
	return by ? { ...saved, by: savedBy(saved.step) } : { ...own, by: 'nothing' };
}

/** What saved a last sheet, by what the step says of it: the list of addresses, a picture, the spaces, or the spaces with the list in columns ('both'). */
export const savedBy = (step) => (step.list ? (step.factor ? 'both' : 'list') : step.picture ? 'picture' : 'spaces');

/** Adds a fitted table `em` em wide to a page. */
export function addTable(p, em) {
	const table = p.make('table', { 'data-pe-fit': '' }, p.make('tbody', {}, p.make('tr', {}, p.make('td', {}, 'one'))));
	table.style.setProperty('--pe-table-em', String(em));
	p.block(table, { below: '--pe-table-gap', rows: () => [{ height: 60, node: table.childNodes[0].childNodes[0].childNodes[0].childNodes[0] }] });
}

/** A page by its blocks, each [what the paper calls it, its size, what it takes besides] or ['table', its width in em], and the closing lines. */
export function pageOf(...blocks) {
	const p = paper();
	for (const [kind, ...how] of blocks) {
		if (kind === 'table') addTable(p, ...how);
		else p[kind](...how);
	}
	p.colophon();
	return p;
}

/**
 * A page drawn by lot (see the header): texts and quotations of one to nine lines, sections, rules, pictures of 100 to 619 px. `bare`: the places, among
 * its pictures, of those in whose stead a block without a picture stands, as high: it can give nothing for a block under it. `addresses`: how many the list
 * at its end holds, 0 for no list. `parts`: every section but one that opens the page stands behind a break, as where each is to begin a new sheet.
 */
export function drawnPage(seed, { bare = [], addresses = 0, parts = false } = {}) {
	let at = seed * 7919;
	const next = (most) => {
		at = (at * 16807) % 2147483647;
		return at % most;
	};
	const p = paper();
	const blocks = Array.from({ length: 6 + next(28) }, () => ({ kind: next(20), lines: 1 + next(9), height: 100 + next(520), width: 200 + next(460) }));
	const isHead = (block) => Boolean(block) && block.kind >= 12 && block.kind < 15;
	const headed = blocks.map((block, i) => isHead(block) && i < blocks.length - 1 && !isHead(blocks[i + 1]));
	const ids = headed.flatMap((yes, i) => (yes ? [`part-${i}`] : []));
	if (ids.length) p.contents(...ids);
	let pictures = 0;
	blocks.forEach(({ kind, lines: count, height, width }, i) => {
		if (headed[i]) p.heading(`Part ${i}`, `part-${i}`, { opens: parts && i > 0 });
		else if (kind === 10 || kind === 11) p.quote(count);
		else if (kind === 15) p.rule();
		else if (kind > 15) {
			pictures += 1;
			if (bare.includes(pictures)) p.piece(height);
			else p.picture(height, { width });
		}
		else p.words(count);
	});
	if (addresses) p.addresses(addresses);
	p.colophon();
	return p;
}

/** A page drawn by lot that ends with a list of 4 to 11 addresses, by its seed. */
export const listedPage = (seed, own = {}) => drawnPage(seed, { addresses: 4 + (seed % 8), ...own });

/** The numbers in the contents list, and the sheet each of its headings stands on. */
export const numbersOf = (p) => p.doc.querySelectorAll('.pe-toc [data-pe-page]').map((slot) => slot.textContent);
export const sheetsOf = (p, laid) => p.doc.querySelectorAll('h2').map((heading) => String(laid.sheetOf(heading)));

/** In how many columns the list of a page stands, as it is written on it; null: in one, as it was made. */
export const columnsOf = (p) => p.doc.querySelector('.pe-end ol').getAttribute('data-pe-end-cols');

/** How far down each sheet of a layout is filled, in hundredths of a px. */
export const filled = (laid) => laid.used.map((px) => Math.round(px * 100) / 100);

/** True where a page's closing lines carry the mark that makes them tight. */
export const isTight = (p) => p.doc.querySelector('.pe-colophon').hasAttribute('data-pe-tight');

/** What a settle's holes left empty, in sheets. */
export const empty = (result) => result.holes.left.reduce((sum, hole) => sum + hole.empty, 0);

/** A result without what counts work and time; `pageOnly`: nor how small its spaces are. */
export const facts = ({ ms, measures, layouts, rounds, again, ...rest }) => ({ ...rest, headings: rest.headings.size });
export const pageOnly = (result) => ({ ...facts(result), spaces: undefined });

/**
 * What came of an asking about a last sheet, in words: what saved it, or why nothing did, by the spaces alone and ('with the list: ') by the spaces with the list in columns; of an earlier part's end 'a part: ' first, and
 * 'the list in vain, ' where that was tried by itself. 'in the dark': saved by a settle that no look had vouched for; 'another went', 'none went': by a page that stands for another sheet than the one asked about (`gone`); and
 * 'waits': the spaces with the list in columns wait for the tries against holes (lastsheet.js: SETTLED AFRESH ALL THE SAME, WHICH PAGE IS BETTER, WHERE HOLES ARE LEFT).
 */
export function cameOf(step) {
	const inVain = ({ why, afresh, untried }) => `${why}${afresh ? `, and in the dark: ${afresh.why}` : ''}${untried ? ', and no time' : ''}`;
	// (`afresh: true` is said of every settle that no look had vouched for: of those in the dark, and of the one half way to 1 after a hole at the first factor (lastsheet.js > `up`: "a guess no look vouches for"). The factor tells which)
	const unseen = !step.afresh ? '' : AFRESH_FACTORS.includes(step.factor) ? ' in the dark' : ' half way to 1';
	const saved = `${step.saved ? savedBy(step) : ''}${unseen}${step.gone ? `, ${step.gone} went` : ''}`;
	return `${step.part ? 'a part: ' : ''}${step.tried && step.tried.list ? 'the list in vain, ' : ''}${step.saved ? saved : inVain(step)}${step.both ? `, with the list: ${inVain(step.both)}` : ''}${step.waits ? ', waits' : ''}`;
}

/** The reasons that cameOf() tells most, and how it says them: `dark` where the least factor saved nothing and two settles in the dark came to `why`, `withList` where the spaces were asked with the list as well. */
export const [GATE, LEAST, AFRESH, HOLE, ANOTHER, ASKED, POORER] = [
	'more than the sheets before could give', 'the least factor saves no sheet', 'settled afresh it saves no sheet', 'it saves a sheet and leaves a hole', 'it saves a sheet and leaves another that holds little',
	'asked before the tries against holes', 'the least factor leaves no better page',
];
export const dark = (why, looked = LEAST) => `${looked}, and in the dark: ${why}`;
export const withList = ([alone, both]) => `${alone}, with the list: ${both}`;

/**
 * What ends on a few lines on a page as it lies: a Map of each such end to the sheet it stands on (endsOf(), t3-paper.mjs). lastsheet.js > priceOf: "`little`: what ends on at most LAST_FILL of a sheet, the block that ends each such part and the
 * text for the page's own end", so an end is named by that block's place among the page's, and the page's own by the place after the last one. A part's end counts where that sheet came over its own edge (THE END OF A PART), so not where the part begins on it,
 * and the page's own where no break the page asks for opens its last sheet.
 */
export function littleOf(p) {
	return new Map(endsOf(p).filter(({ share }) => share <= LAST_FILL).map(({ at, sheet }) => [at, sheet]));
}

/**
 * The ends of a page as it lies, counted by how little they hold: `bare` those of a twentieth of their sheet or less, `near` those of 0.08 of it or less ("as good as bare already"), `few` those of a quarter or less; and `parts`, the first two of the earlier parts' ends alone, without the page's own
 * (lastsheet.js: NO NEW BARE END, IN RESERVE).
 */
export function endsBy(p) {
	const ends = endsOf(p);
	const own = p.text.children.length; // (the place of the page's own end: endsOf())
	const count = (most, all = ends) => all.filter(({ share }) => share <= most).length;
	const parts = ends.filter(({ at }) => at !== own);
	return { bare: count(0.05), near: count(0.08), few: count(0.25), parts: { bare: count(0.05, parts), near: count(0.08, parts) } };
}

/** Whether a page has a new bare end beside another, each as endsBy() counts it: "more ends of SHORT_FULL or less (`bare`) than the page it is held against has ends of BARE_NEAR or less (`near`)". */
export const isBared = (page, than) => page.bare > than.near;

/** What a settle made of a page, in what fewerHoles() compares: cameTo() (t3-paper.mjs), and how its ends count (endsBy()). */
export const madeOf = (p, result) => ({ ...cameTo(p, result), ...endsBy(p) });

/**
 * What comes of a page that ends as `stood` says (madeOf(), and `factor`: what its spaces stand at) by the contract of lastsheet.js > fewerHoles: byTheRule() of t3-paper.mjs, where all of it is told but one sentence. "NO NEW BARE END holds for every try that closes no hole ... A try that leaves a hole
 * fewer is kept with such an end on the page's OWN last sheet ... It is not kept with a new bare end of an EARLIER PART". `at(factor, givers, columns)`: what the page's steps leave from those spaces, as madeOf() tells it. Answers { tried, kept, givers, columns } as that does, each of `tried` with
 * `bare` where the try has a new bare end that it is not kept with: [factor, sheets, holes, the list's columns where an asking had set it], and `bared`, how many ends of it are bare, by its place in `tried`.
 */
export function triedByRule({ factor: standing = 1, list = 0, ...stood }, at) {
	const factors = [0.92, 0.85].filter((one) => Math.round((standing - one) * 1000) >= 20);
	let best = { ...stood, kept: false, givers: true, columns: list || 1 };
	const [tried, bared] = [[], new Map()];
	const done = []; // the factors that need not be tried with the list in one column
	for (const [factor, columns] of [...(list ? factors.map((one) => [one, list]) : []), ...factors.map((one) => [one, 1])]) {
		const whole = best.holes === 0 && !best.borrowed;
		if (whole && !best.little) break;
		if (done.includes(factor) || (whole && !(factor < best.kept && columns === best.columns))) continue;
		const givers = best.holes > 0 || whole;
		const next = at(factor, givers, columns);
		const fewer = next.holes < best.holes;
		const barred = isBared(next, best) && (!fewer || isBared(next.parts, best.parts));
		if (barred) bared.set(tried.length, next.bare);
		tried.push([factor, next.sheets, next.holes, ...(list ? [columns] : [])]);
		const asMany = best.little && next.holes === best.holes && next.sheets < best.sheets && isCheaper(next, best) && next.empty <= best.empty + 0.05;
		const better = givers ? fewer || asMany : next.holes === 0 && (next.sheets < best.sheets || (next.sheets === best.sheets && next.lost < best.lost - 0.03));
		if (!better || barred || next.sheets > stood.sheets) continue;
		best = { ...next, kept: factor, givers, columns };
		done.push(factor);
	}
	return { tried, bared, kept: best.kept, givers: best.givers, columns: best.columns };
}

