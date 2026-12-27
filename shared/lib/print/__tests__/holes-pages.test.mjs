/**
 * holes-pages.test.mjs: what is true of the hole repairs (../measure/holes.js) on every page. Made-up pages of
 * paragraphs, headings, pictures, drawings, notes, listings, boxes and documents' pages, in sizes nobody chose
 * (t5-sheets.mjs lays them out), each asked as settle.js asks: again and again with the same memory until
 * nothing more is closed. Then what must hold whatever the page: what is told is what the ink shows, a try that
 * failed left nothing behind, no size or space went under its least, the same page gets the same answer. The
 * rules one by one, on pages made for them, are in holes-rules.test.mjs.
 *
 * A PAGE THAT FAILS
 *   The message names it: 'mixed 17' is mixed(17), the same page every time. Print page.step() and
 *   page.feet() after page.run() to see what was tried.
 *
 * HOW TO CHANGE IT
 *   More pages: PE_PAGES=300 asks that many of each sort. A kind of block the pages do not have: blocksOf(). The pages are
 *   kept few enough to take a second or two in all; a change of the module is worth one run with a few hundred. Where the first
 *   test says that something no longer comes up, the pages have to change, not the module.
 */

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SQUEEZE_MOST } from '../measure/holes.js';
import { sheets } from './t5-sheets.mjs';

/** How many pages of each of the two sorts. */
const COUNT = Number(process.env.PE_PAGES) || 30;

/**
 * And these, by their seeds, for what one page of sixty and fewer has by lot. A picture that was drawn smaller has its size again: one that gave for a block under it all
 * of it (even 86), or the part there is room for, under the block (mixed 2120) or under itself where the block has gone (even 1783); one that was the hole's own
 * a part (mixed 877). What a picture gave is asked back in vain (even 41). A short foot's repair opens a hole further down, and is taken back (even 112). A frame lets its
 * picture go under 0.72 for a block under it (mixed 73).
 */
const MORE = { mixed: [73, 877, 2120], even: [41, 86, 112, 1783] };

/** Numbers between 0 and 1 that are the same for the same seed. */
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

/** The kinds of block a page is made of, each with a size and spaces of its own. `gap()` gives the spaces, `most` is the tallest picture. */
function blocksOf(page, { int, pick, chance }, gap, most) {
	const { box, words, picture, drawing, listing } = page;
	const lines = (from, to, look, attributes) => words(int(from, to), look, attributes);
	return {
		// (one in six is taller once the page has been changed: what no reckoning sees, so some first tries fail)
		words: () => lines(1, 14, { ...gap(), swells: chance(1 / 6) ? int(5, 40) : 0 }),
		heading: () => box('h2', {}, { height: int(24, 44), above: pick(20, 30, 40), below: pick(8, 12), after: 'avoid' }, 'Heading'),
		figure: () => box('figure', {}, { ...gap(), padBottom: pick(0, 0, 8) }, picture(int(70, most), {}, { natural: pick(0, 500, 700, 900, 1500) }), ...(chance(0.4) ? [lines(1, 2, { above: 6 })] : [])),
		alone: () => box('p', { 'data-pe-figure': '' }, { ...gap(), descent: 6 }, picture(int(70, most), {}, { natural: pick(0, 500, 700, 1500) })),
		diagram: () => {
			const height = int(70, most);
			return box('div', { class: 'docusaurus-mermaid-container' }, gap(), drawing(height, {}, { view: [pick(600, 900, 1200), pick(1, 1.5, 2) * height], type: pick([], [16], [16, 11], [24]) }));
		},
		quote: () => box('blockquote', { 'data-pe-whole': '' }, { ...gap(), padTop: pick(0, 10), padBottom: pick(0, 10) }, lines(3, 10, { below: 10 }), lines(1, 6)),
		note: () => box('div', { class: 'theme-admonition' }, { ...gap(), padTop: 10, padBottom: 10, ruleTop: 1, ruleBottom: 1 }, box('div', {}, { height: 18, below: 6, after: 'avoid' }, 'Note'), lines(2, 10, { below: 10 }), lines(2, 4)),
		'long note': () => box('div', { class: 'theme-admonition', 'data-pe-tall': '' }, { ...gap(), padTop: 10, padBottom: 10 }, lines(3, 14, { below: 10 }), ...(chance(0.5) ? [picture(int(80, 400))] : []), lines(4, 14)),
		division: () => box('div', {}, { ...gap(), padBottom: pick(0, 10, 17), descent: pick(0, 6) }, lines(1, 8, { below: 10 }), picture(int(80, Math.min(600, most)))),
		listing: () => listing(int(4, 17), gap()),
		'long listing': () => listing(int(18, 40), gap(), { short: false }),
		'short text': () => lines(2, 3, gap(), { 'data-pe-solid': '' }),
		formula: () => box('span', { class: 'katex-display' }, { ...gap(), height: int(30, 160) }, 'E = mc'),
		grid: () => box('figure', { class: 'pe-grid' }, { ...gap(), height: int(150, 450) }, 'Rows and a line.'),
		'document page': () => box('div', { class: 'pe-doc-page', 'data-pe-frame': '--pe-doc-h' }, { above: 14, ...(chance(0.5) ? { vars: { '--pe-fit-min': '0.51' } } : {}) }, picture(int(200, 700)), box('span', {}, { height: 14, above: 6 }, 'Page 1')),
		animation: () => {
			const height = int(100, 500);
			const frames = [height, pick(height, height - int(1, 30), int(100, 500))].map((tall) => box('div', { class: 'pe-anim-frame' }, {}, picture(tall)));
			return box('figure', { class: 'pe-anim' }, gap(), box('div', { class: 'pe-anim-frames' }, { row: true, padTop: 9, padBottom: 9 }, ...frames), box('div', { class: 'pe-online' }, { height: 90 }, 'Read on.'));
		},
	};
}

/** A page of `count` blocks, each of a kind drawn from `kinds` (one named twice comes twice as often). */
function pageOf(seed, count, kinds, gapsOf, most) {
	const next = numbers(seed);
	const int = (from, to) => from + Math.floor(next() * (to - from + 1));
	const pick = (...list) => list[int(0, list.length - 1)];
	const chance = (share) => next() < share;
	const page = sheets();
	const makers = blocksOf(page, { int, pick, chance }, gapsOf({ int, pick }), most);
	const blocks = Array.from({ length: count }, () => makers[pick(...kinds)]());
	if (chance(0.5)) blocks.push(page.box('div', { class: 'pe-colophon' }, { height: 50, above: 26, before: 'avoid' }, 'The end.'));
	return page.write(blocks);
}

const SORTS = {
	/** Everything, in sizes and spaces of every kind: large holes, most of them before a picture. */
	mixed: (seed) => pageOf(
		seed, 14,
		['words', 'words', 'words', 'words', 'heading', 'figure', 'figure', 'alone', 'diagram', 'quote', 'note', 'long note', 'division', 'listing', 'long listing', 'short text', 'formula', 'grid', 'grid', 'document page', 'animation', 'animation'],
		({ pick }) => () => ({ above: pick(0, 0, 10, 16, 24), below: pick(0, 10, 16, 20) }),
		850,
	),
	/** Many small blocks 20 px apart: holes and short feet that the spaces can close. */
	even: (seed) => pageOf(
		seed, 34,
		['words', 'words', 'heading', 'figure', 'figure', 'alone', 'quote', 'note', 'listing', 'grid', 'formula'],
		() => () => ({ below: 20 }),
		330,
	),
};

/** Every page once: [its name, a fresh one]. */
function* pages() {
	for (const [sort, make] of Object.entries(SORTS)) for (const seed of new Set([...Array.from({ length: COUNT }, (_, k) => k + 1), ...MORE[sort]])) yield [`${sort} ${seed}`, make(seed)];
}

/** The page without what a repair may write: its elements, their text and every attribute but an inline style and the marks. */
function bonesOf(page) {
	const marks = new Set(['style', 'data-pe-fitted', 'data-pe-squeezed', 'data-pe-given', 'data-pe-short', 'data-pe-whole', 'data-pe-tall']);
	const write = (node) => {
		if (node.nodeType === 3) return node.nodeValue;
		const kept = node.attributes.filter((one) => !marks.has(one.name)).map((one) => `${one.name}=${one.value}`).sort();
		return `<${node.localName} ${kept.join(' ')}>${node.childNodes.map(write).join('')}</>`;
	};
	return write(page.text);
}

/** Holes as [sheet, share empty in hundredths]: of a report's or a look's list, and of the feet a page shows. */
const told = (list) => list.filter((one) => !one.near).map((one) => [one.sheet, one.empty]);
const shown = (feet, from = 0.25, to = 1) => feet.map((empty, k) => [k + 1, empty]).filter(([, empty]) => empty > from && empty <= to).map(([sheet, empty]) => [sheet, Math.round(empty * 100) / 100]);

/** How often each value of a mark is on the page. */
const marked = (page, mark) => page.text.querySelectorAll(`[${mark}]`).map((el) => el.getAttribute(mark)).sort();

/**
 * The shares of the pictures a report says are drawn smaller, for a hole of their own (scale) or for a block under them (gave), as their marks say them: what one
 * has again (grown) counts, and one that has its whole size carries no mark. (What is grown is told by the block under which there was room: the hole's, or the picture that gave.)
 */
const drawnSmaller = (report) => {
	const again = (one) => (report.grown || []).find(({ el }) => el === one.el || el === one.by);
	return report.closed.filter((one) => one.scale || one.gave).map((one) => Math.round((again(one) ? again(one).to : one.scale || one.gave) * 100)).filter((share) => share < 100).map(String).sort();
};

/**
 * What a page went through, kept once for every test: the first asking with the page as it stood at each look,
 * and the askings after it with the same memory, until one closes nothing (settle.js asks twice).
 */
const stories = new Map();
function storyOf(name, page) {
	if (stories.has(name)) return stories.get(name);
	const { ledger } = page.ctx;
	const start = ledger.mark();
	const story = { was: page.still(), bones: bonesOf(page), first: page.feet(), looks: [], askings: [] };
	const grows = [];
	page.before = (why) => {
		if (why === 'holes' || why === 'grow') (why === 'grow' ? grows : story.looks).push({ feet: page.feet(), page: page.still() });
	};
	const gaveUp = new Map();
	const spent = { tries: 0 };
	story.report = page.run(gaveUp, spent);
	page.before = null;
	const step = page.step();
	// (short feet whose repair was taken back once the look after it had shown the page worse, with what was done for the holes it had opened)
	const undone = step.tried.filter((one) => one.how === 'undone').length;
	Object.assign(story, { undone, calls: page.calls.slice(), tries: page.tries.slice(), step, spent: { tries: spent.tries, most: spent.most }, after: page.still(), bonesAfter: bonesOf(page) });
	story.sizes = page.text.querySelectorAll('*').map((el) => {
		const look = page.looks.get(el) || {};
		// (a heading's space is written as a length less the room it may be given: calc(… - var(--pe-need, 0px)))
		const drawn = (property) => (el.style.getPropertyValue(property) ? Number.parseFloat(el.style.getPropertyValue(property).replace('calc(', '')) : null);
		return { el: page.ctx.log.el(el), look, framed: Boolean(el.closest('[data-pe-frame]')), above: drawn('margin-top'), below: drawn('margin-bottom'), height: drawn('height'), width: drawn('width') };
	});
	// (A size given back is tried after all else, and where it stays the page has been looked at in that layout.)
	step.tried.filter((one) => one.how === 'grow').forEach((one, k) => (one.stays ? story.looks.push(grows[k]) : null));
	// (The log tells every look the page got, in their order, and what each was taken after.)
	assert.equal(step.looks.length, story.looks.length, `${name}: a look for every measure of the holes`);
	step.looks.forEach((look, k) => Object.assign(story.looks[k], { holes: look, after: step.after[k] }));
	story.marks = { fitted: marked(page, 'data-pe-fitted'), squeezed: marked(page, 'data-pe-squeezed') };
	for (let asking = 0; asking < 8; asking += 1) {
		const before = page.still();
		const report = page.run(gaveUp, spent);
		story.askings.push({ report, calls: page.calls.slice(), same: page.still() === before, feet: page.feet() });
		if (!report.closed.length) break;
	}
	const { failed } = ledger.rollback(start);
	Object.assign(story, { failed, put: page.still() });
	stories.set(name, story);
	return story;
}

/** Runs `check(story, name)` on every page. */
function onEvery(check) {
	for (const [name, page] of pages()) check(storyOf(name, page), name);
}

test('the pages are worth asking: pictures, spaces, both together, pictures above a block and boxes let break close holes on them, tries fail, holes are left, a short foot is taken back, and pictures have their size again, the whole or a part', () => {
	const seen = new Set();
	onEvery(({ report, step, undone }) => {
		if (undone) seen.add('a short foot taken back');
		if (report.closed.some((one) => one.gave < 0.72)) seen.add('a frame gives under 0.72');
		for (const one of report.closed) seen.add([one.near ? 'near' : 'hole', one.scale ? 'picture' : '', one.squeeze ? 'spaces' : '', one.gave ? 'a picture above' : '', one.released ? 'released' : ''].filter(Boolean).join(' '));
		for (const one of report.left) seen.add(one.why);
		if (step.tried.some((one) => !one.stays)) seen.add('a try that failed');
		for (const { el, to } of report.grown || []) seen.add(`${report.closed.some((one) => one.gave && one.el === el) ? 'what gave' : report.closed.some((one) => one.by === el) ? 'what gave, the block gone' : 'a picture'}, ${to < 1 ? 'a part' : 'whole'} again`);
	});
	const wanted = [
		'hole picture', 'hole spaces', 'hole picture spaces', 'hole a picture above', 'hole released', 'near spaces', 'too-small', 'cannot-shrink', 'did-not-stay', 'a try that failed',
		'a short foot taken back', 'a frame gives under 0.72', 'what gave, whole again', 'what gave, a part again', 'what gave, the block gone, a part again', 'a picture, a part again',
	];
	assert.deepEqual(wanted.filter((one) => !seen.has(one)), []);
});

test('every look finds the holes the ink shows, no more and no fewer, in the page\'s order', () => {
	onEvery((story, name) => {
		assert.equal(story.report.before, shown(story.first).length, `${name}: how many there were`);
		story.looks.forEach(({ feet, holes }, k) => {
			assert.deepEqual(told(holes), shown(feet), `${name}, look ${k + 1}`);
			const short = shown(feet, 0.1, 0.25).map(String);
			for (const one of holes.filter((hole) => hole.near)) assert.ok(short.includes(String([one.sheet, one.empty])), `${name}, look ${k + 1}: sheet ${one.sheet} is no short foot`);
		});
	});
});

test('a page is looked at once, and once more after each thing that was closed; a short foot taken back and a foot\'s unread spaces cost a look each, and a size given back is looked at in its own layout', () => {
	const seen = new Set();
	onEvery(({ calls, report, step, undone }, name) => {
		const count = (why) => step.after.filter((one) => one === why).length;
		for (const why of step.after) seen.add(why);
		assert.equal(calls.filter((why) => why === 'holes').length, step.after.length - count('grown'), name);
		assert.deepEqual([step.after[0], count('first')], ['first', 1], name);
		// (a foot is taken back after the look that showed the page worse, and those after what was done for the holes it had opened: with no look of its own)
		if (undone) assert.ok(count('closed') >= report.closed.length + undone, `${name}: one look at least for each short foot taken back`);
		else assert.equal(count('closed'), report.closed.length, `${name}: one look after each repair that stands`);
		// (a look for unread spaces comes right after the layout of a try that failed, never after another look)
		const at = calls.map((why, k) => (why === 'holes' ? k : -1)).filter((k) => k >= 0);
		step.after.forEach((why, k) => {
			if (why === 'again') assert.equal(calls[at[k] - 1], 'fit', `${name}, look ${k + 1}: no try failed before it`);
		});
		assert.deepEqual([count('changed'), count('grown')], [0, (report.grown || []).length], name);
	});
	assert.ok(seen.has('again'), 'no page had a foot whose spaces were read in a look of their own: the pages have to change');
});

test('a try that failed leaves nothing behind: the page at the end is the page of the last look, and the first one where nothing was closed', () => {
	onEvery(({ after, looks, was, report, undone }, name) => {
		// (with a short foot taken back: the page of the look that found the foot)
		if (undone) assert.ok(looks.some(({ page }) => page === after), name);
		else assert.equal(after, looks[looks.length - 1].page, name);
		if (!report.closed.length) assert.equal(after, was, name);
	});
});

test('a repair writes sizes, spaces and its marks: no element or text is added, taken away or moved, and the ledger gives the page back', () => {
	onEvery(({ bones, bonesAfter, failed, put, was }, name) => {
		assert.equal(bonesAfter, bones, name);
		assert.deepEqual(failed, [], name);
		assert.equal(put, was, name);
	});
});

test('the marks on the page are those of what the report lists', () => {
	onEvery(({ report, marks }, name) => {
		assert.deepEqual(marks.fitted, drawnSmaller(report), name);
		assert.deepEqual(marks.squeezed, report.closed.filter((one) => one.squeeze).map((one) => String(Math.round(one.squeeze * 100))).sort(), name);
	});
});

test('no space goes under three quarters of its size and no picture under the least its hole, its frame and its detail allow', () => {
	onEvery(({ report, sizes }, name) => {
		for (const { el, look, above, below, height, width } of sizes) {
			for (const [now, own] of [[above, look.above], [below, look.below]]) if (now !== null) assert.ok(now >= own * SQUEEZE_MOST - 0.006, `${name}: ${el}, a space of ${own} px at ${now}`);
			if (height === null) continue;
			// (a pixel is lost in rounding)
			assert.ok(height + 1 >= look.height * 0.6 && width + 1 >= (look.width || 600) * 0.6, `${name}: ${el}, ${look.height} px at ${height}`);
			assert.ok(Math.abs(height / look.height - width / (look.width || 600)) < 0.02, `${name}: ${el} keeps its shape`);
		}
		for (const one of report.closed.filter((closed) => closed.scale)) {
			const least = one.near ? 0.9 : one.el.includes('/pe:') ? 0.51 : 0.72 - 0.12 * Math.min(1, Math.max(0, (one.empty - 0.3) / 0.2));
			assert.ok(one.scale >= least - 0.006 && one.scale < 1, `${name}: ${one.el} at ${one.scale}, in a sheet ${one.empty} empty`);
		}
		// (one that gives for a block under it goes no further than 0.72, however large the hole, or than its frame lets it, and never for a short foot)
		for (const { near, el, gave, by } of report.closed.filter((closed) => closed.gave)) {
			const least = sizes.find((one) => one.el === by).framed ? 0.51 : 0.72;
			assert.ok(!near && gave >= least - 0.006 && gave < 1, `${name}: a picture above ${el} at ${gave}`);
		}
	});
});

test('what was closed is closed: at the next look its sheet ends lower, and not with a hole before the same block', () => {
	onEvery(({ report, looks, undone }, name) => {
		// (what was closed for a hole that a foot's repair had opened went with the foot, and its look is told: they do not pair)
		if (undone) return;
		// (the look after each repair that stands, and the last one before it that saw the page as the repair found it)
		const then = looks.map((look, k) => k).filter((k) => looks[k].after === 'closed');
		assert.equal(then.length, report.closed.length, name);
		report.closed.forEach((one, k) => {
			const [before, after] = [looks[then[k] - 1].feet[one.sheet - 1], looks[then[k]].feet[one.sheet - 1]];
			// (no foot after: the sheet is the page's last now)
			assert.ok(after === undefined || after < before, `${name}: sheet ${one.sheet} was ${before} empty and is ${after}`);
			assert.deepEqual(looks[then[k]].holes.filter((hole) => hole.sheet === one.sheet && hole.el === one.el), [], name);
		});
	});
});

test('the tries stay within what the page allows, and the log names each that was counted', () => {
	onEvery(({ spent, step, tries, calls, report, undone }, name) => {
		assert.ok(spent.tries <= spent.most, `${name}: ${spent.tries} of ${spent.most}`);
		assert.deepEqual([step.tries, step.of], [spent.tries, spent.most], name);
		// (a counted try is a layout: of a repair, 'fit', or of a picture's size given back, 'grow'. A short foot taken back is told among them, and is none)
		assert.ok(step.tried.length - undone <= spent.tries && spent.tries <= tries.length + calls.filter((why) => why === 'grow').length, name);
		if (!undone) assert.ok(step.tried.filter((one) => one.stays).length <= report.closed.length + (report.grown || []).length, name);
	});
});

test('asked again until nothing more is closed, a page ends soon; that last asking tells the holes that stand, at their size', () => {
	onEvery(({ askings }, name) => {
		assert.ok(askings.length <= 4, `${name}: ${askings.length} askings after the first`);
		const last = askings[askings.length - 1];
		assert.deepEqual(last.report.closed, [], name);
		assert.ok(last.same, name);
		assert.deepEqual(told(last.report.left).sort(), shown(last.feet).sort(), name);
	});
});

test('what was given up is not tried again on a page that reads the same, nor is a picture that gave for the block under it asked for its size where there is no room for it: one look, and the same answer', () => {
	// (a picture above a block that gave eight hundredths of its size or more: having it back would be worth a layout, GROW_LEAST)
	const given = ({ closed }) => closed.filter((one) => one.gave <= 0.91).length;
	let gave = 0;
	const vain = [];
	for (const [name, page] of pages()) {
		const gaveUp = new Map();
		const spent = { tries: 0 };
		let last = page.run(gaveUp, spent);
		gave += given(last);
		for (let asking = 0; asking < 8 && last.closed.length; asking += 1) {
			last = page.run(gaveUp, spent);
			gave += given(last);
		}
		const { tries } = spent;
		const stands = page.still();
		assert.deepEqual(page.run(gaveUp, spent), last, name);
		// (Room for a larger picture is reckoned under its block, whatever stands there that is not held to it. So a size asked back in vain is asked at every asking: a layout each.)
		const grows = page.calls.filter((why) => why === 'grow').length;
		assert.deepEqual([page.calls.filter((why) => why !== 'grow'), spent.tries - tries, page.still() === stands], [['holes'], grows, true], name);
		if (grows) vain.push(name);
	}
	assert.ok(gave > 5, `${gave} pictures gave that much`);
	assert.ok(vain.includes('even 41') && vain.length < COUNT / 20, `a size asked back in vain, on ${vain.length} pages`);
});

test('the same page gets the same repairs, whatever the clock says', () => {
	for (const [name, page] of pages()) {
		const story = storyOf(name, null);
		const next = numbers(name.length + 7);
		// (a clock that jumps, back too)
		page.win.performance = { now: () => next() * 1e7 };
		const spent = { tries: 0 };
		assert.deepEqual(page.run(new Map(), spent), story.report, name);
		assert.deepEqual([page.still(), page.calls, page.tries, spent.tries], [story.after, story.calls, story.tries, story.spent.tries], name);
	}
});

test('a measure that fails, whichever, leaves the page as the last closing left it, and nothing is said to be closed that is not', () => {
	for (const [name, page] of pages()) {
		const next = numbers(name.length * 31 + page.text.children.length);
		const start = page.ctx.ledger.mark();
		const was = page.still();
		// From some measure on every one fails, or a third of them do.
		const from = 1 + Math.floor(next() * 6);
		const all = next() < 0.5;
		page.fails = (why, n) => (all ? n >= from : next() < 0.33);
		// The page after each look and each try that held: the last of them, or with a short foot taken back an earlier one.
		let good = was;
		const goods = new Set([was]);
		const { measureOnce } = page;
		page.measureOnce = (why, fn) => {
			const m = measureOnce(why, fn);
			if (why === 'holes' || (m && m.answer !== false && m.answer !== null)) good = page.still();
			goods.add(good);
			return m;
		};
		const report = page.run(new Map(), { tries: 0 });
		page.measureOnce = measureOnce;
		const undone = page.step().tried.some((one) => one.how === 'undone');
		if (all) assert.ok(undone ? goods.has(page.still()) : page.still() === good, `${name}: every measure from ${from} on fails`);
		assert.deepEqual([marked(page, 'data-pe-fitted'), marked(page, 'data-pe-squeezed').length], [drawnSmaller(report), report.closed.filter((one) => one.squeeze).length], name);
		if (!report.closed.length) assert.equal(page.still(), was, name);
		assert.deepEqual(page.ctx.ledger.rollback(start).failed, [], name);
		assert.equal(page.still(), was, name);
	}
});
