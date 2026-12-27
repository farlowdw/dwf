/**
 * breaks.test.mjs: the marks of ../measure/breaks.js that need no layout: the paragraphs the
 * keepWith form marks at enter, and what writeBreaks() makes of what a measure saw (the room
 * asked below a heading, the heading that opens a sheet, the tab panels' ends and the cut
 * rules), each through the ledger and each logged with its reason. What a measure sees needs a
 * browser's layout: the lab's proofs drive readBreaks(), keepWhole and tightenEnd(); here tightenEnd() is
 * driven with a made-up measure: when it tries, when the sheet before has no room and it does not, and that
 * what it reckons tightening gives is what the stylesheet gives.
 * Run with `node --test shared/lib/print/__tests__/breaks.test.mjs`.
 *
 * TODO
 *   A test marked `todo` holds a promise of the code's comments that the code does not keep; its reason names the
 *   place. It runs and fails without failing the suite. Whoever mends the code takes the mark off.
 *
 * HOW TO CHANGE IT
 *   A new mark gets a case: what was seen, the mark, then restore() and the page as it was.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkColumn, keepWhole } from '../measure/boxes.js';
import { afterHead, breakCounts, cutPaint, laterPaint, MARKS, planBreaks, repaintCuts, resumePlan, RULE_SEAM, TIGHT_GIVE_PT, tightenEnd, writeBreaks } from '../measure/breaks.js';
import { keepWith } from '../measure/keeps.js';
import { textArea } from '../measure/constants.js';
import { MADE } from '../page.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { toldGuard } from './told.mjs';

/** Nothing seen: no sheet opened by a heading, no heading alone, no panel ending, no rule cut. */
const NOTHING = Object.freeze({ opens: [], alone: [], ends: [], cuts: [] });

test('keepWith marks a picture-only paragraph as a figure, a short bold label and a run-in title as a lead', () => {
	const view = fakeView();
	const { doc, text } = view;
	const figure = h(doc, 'p', {}, h(doc, 'img', { src: 'a.png' }));
	const label = h(doc, 'p', {}, h(doc, 'strong', {}, 'Output:'));
	const listing = h(doc, 'pre', {}, 'x');
	const long = h(doc, 'p', {}, h(doc, 'b', {}, 'x'.repeat(81)));
	const mixed = h(doc, 'p', {}, h(doc, 'strong', {}, 'Note'), ' and words');
	// (bold, then italics, and nothing else: a run-in title; keeps.test.mjs has its cases)
	const title = h(doc, 'p', {}, h(doc, 'strong', {}, 'One'), h(doc, 'em', {}, 'two'));
	const ours = h(doc, 'p', { [MADE]: '' }, h(doc, 'img', { src: 'b.png' }));
	const last = h(doc, 'p', {}, h(doc, 'strong', {}, 'The end'));
	for (const node of [figure, label, listing, long, mixed, title, ours, last]) text.appendChild(node);
	const before = pageText(doc);
	const ctx = view.contextFor();
	const found = keepWith.find(ctx);
	assert.ok(!found.includes(ours), 'a paragraph of the edition\'s own is not looked at');
	assert.ok(!found.some((p) => !p.firstElementChild), 'nor one with no element in it');
	for (const para of found) keepWith.apply(para, ctx);
	assert.equal(figure.getAttribute(MARKS.figure), '');
	assert.equal(label.getAttribute(MARKS.lead), '');
	assert.equal(title.getAttribute(MARKS.lead), '');
	for (const para of [long, mixed, last]) assert.equal(para.hasAttribute(MARKS.lead) || para.hasAttribute(MARKS.figure), false, para.textContent);
	assert.deepEqual(keepWith.facts(figure), { mark: MARKS.figure, why: 'holds only a picture' });
	assert.deepEqual(keepWith.facts(label), { mark: MARKS.lead, why: 'a short bold label before a block' });
	assert.equal(keepWith.facts(long), null);
	assert.equal(ctx.ledger.size, 3);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('keepWith marks a box that holds only a picture and its caption as a figure: the caption prints on the sheet of its picture', () => {
	const view = fakeView();
	const { doc, text } = view;
	const img = (src) => h(doc, 'img', { src });
	// (a site's own way of setting a picture over its caption: a plain box around the two, no figure by its name)
	const boxed = h(doc, 'div', { class: 'centred' }, img('a.png'), h(doc, 'figcaption', {}, 'A board.'));
	const linked = h(doc, 'div', {}, h(doc, 'a', { href: '#' }, img('b.png')), h(doc, 'br', {}), h(doc, 'figcaption', {}, 'In a link.'));
	const wrapped = h(doc, 'section', {}, h(doc, 'p', {}, img('c.png')), h(doc, 'figcaption', {}, 'In a paragraph.'));
	const two = h(doc, 'div', {}, img('d.png'), img('e.png'), h(doc, 'figcaption', {}, 'Two pictures, one caption.'));
	const above = h(doc, 'div', {}, h(doc, 'figcaption', {}, 'Over its picture.'), img('f.png'));
	// what is no such box
	const authors = h(doc, 'figure', {}, img('g.png'), h(doc, 'figcaption', {}, 'An author\'s figure is one piece by its name.'));
	const worded = h(doc, 'div', {}, 'Words of the box\'s own.', img('h.png'), h(doc, 'figcaption', {}, 'Text with a caption.'));
	const tabled = h(doc, 'div', {}, h(doc, 'table', {}, h(doc, 'tbody', {}, h(doc, 'tr', {}, h(doc, 'td', {}, 'x')))), h(doc, 'figcaption', {}, 'A table\'s.'));
	const alone = h(doc, 'div', {}, h(doc, 'figcaption', {}, 'Nothing over it or under it.'));
	const twice = h(doc, 'div', {}, img('i.png'), h(doc, 'figcaption', {}, 'One.'), h(doc, 'figcaption', {}, 'Two.'));
	const deep = h(doc, 'div', {}, img('j.png'), h(doc, 'div', {}, h(doc, 'figcaption', {}, 'Not the box\'s own child.')));
	const ours = h(doc, 'div', { [MADE]: '' }, img('k.png'), h(doc, 'figcaption', {}, 'The edition\'s own.'));
	const all = [boxed, linked, wrapped, two, above, authors, worded, tabled, alone, twice, deep, ours];
	for (const node of all) text.appendChild(node);
	const before = pageText(doc);
	const ctx = view.contextFor();
	const found = keepWith.find(ctx);
	for (const el of found) keepWith.apply(el, ctx);
	const figures = [boxed, linked, wrapped, two, above];
	for (const box of figures) assert.equal(box.getAttribute(MARKS.figure), '', box.textContent);
	for (const box of all.filter((one) => !figures.includes(one))) assert.equal(box.hasAttribute(MARKS.figure), false, box.textContent);
	// (the paragraph inside one is a figure by the older rule, a picture alone in it; nothing else on the page is marked)
	assert.equal(wrapped.firstElementChild.getAttribute(MARKS.figure), '');
	assert.equal(text.querySelectorAll(`[${MARKS.figure}]`).length, figures.length + 1);
	assert.deepEqual(keepWith.facts(boxed), { mark: MARKS.figure, why: 'holds only a picture and its caption' });
	assert.deepEqual(keepWith.facts(wrapped.firstElementChild), { mark: MARKS.figure, why: 'holds only a picture' });
	assert.equal(keepWith.facts(worded), null);
	assert.equal(ctx.ledger.size, figures.length + 1);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before);
});

test('keepWith runs among the paper forms, before the forms that put things into paragraphs', () => {
	assert.equal(keepWith.id, 'together');
	assert.equal(keepWith.order, 35);
	assert.equal(typeof keepWith.find, 'function');
	assert.equal(typeof keepWith.apply, 'function');
});

test('a heading left alone at a sheet\'s foot asks for the room it lacks, and a second look keeps the need it has', () => {
	const view = fakeView();
	const ctx = view.contextFor({ breaks: 'flow' });
	const plan = planBreaks(ctx);
	const h3 = view.doc.getElementById('second-part');
	const i = plan.keepable.indexOf(h3);
	plan.nextOf = plan.keepable.map(() => null);
	plan.kindOf = plan.keepable.map(() => null);
	const first = writeBreaks(ctx, plan, { ...NOTHING, alone: [{ i, h: h3, room: 40.2, atTop: false }] }, false);
	assert.equal(first.changed, 1);
	assert.equal(h3.getAttribute(MARKS.need), '');
	assert.equal(h3.style.getPropertyValue(MARKS.needProperty), '43px', 'the room left, rounded up, and 2 px more');
	assert.deepEqual(first.marks.map((m) => [m.mark, m.why, m.value]), [[MARKS.need, 'left alone at the foot of its sheet', 43]]);
	const again = writeBreaks(ctx, plan, { ...NOTHING, alone: [{ i, h: h3, room: 12, atTop: false }] }, false);
	assert.equal(again.changed, 0, 'a need only grows');
	assert.equal(h3.style.getPropertyValue(MARKS.needProperty), '43px');
	assert.equal(breakCounts(plan).kept, 1);
});

test('what a heading holds passes over an element that draws nothing (an empty anchor before its text)', () => {
	const view = fakeView();
	const { doc, text } = view;
	const box = (left) => ({ left, top: 0, width: 600, height: 20, right: left + 600, bottom: 20 });
	const run = [h(doc, 'h2', {}, 'A'), h(doc, 'a', { id: 'mark' }), h(doc, 'h3', {}, 'B'), h(doc, 'a', { id: 'mark-2' }), h(doc, 'p', {}, 'text'), h(doc, 'h3', {}, 'C'), h(doc, 'a', { id: 'mark-3' }), h(doc, 'h3', {}, 'D'), h(doc, 'p', {}, 'more')];
	const [h2, empty, h3, , para, h3c, , h3d, more] = run;
	for (const node of run) {
		text.appendChild(node);
		node.getClientRects = () => (node.tagName === 'A' ? [] : [box(0)]);
	}
	view.win.getComputedStyle = () => ({ display: 'block', getPropertyValue: () => '' });
	doc.createRange = () => ({ setStart() {}, setEnd() {}, getClientRects: () => [] });
	// (the elements looked into are the anchors, which hold no node: a walker of the fake page shows nothing)
	doc.createTreeWalker = () => ({ nextNode: () => null });
	const ctx = view.contextFor({ breaks: 'flow' });
	const api = { colOfX: () => 0 };
	assert.equal(afterHead(ctx, h2, api), h3, 'the anchor after the h2 is passed over; the h3 under it is what the h2 holds');
	assert.equal(afterHead(ctx, h3, api), para, 'the anchor after the h3 is passed over: the h3 holds its text');
	assert.equal(afterHead(ctx, h3c, api), null, 'an anchor between two headings of one level: the first holds nothing');
	empty.getClientRects = () => [box(0)];
	assert.equal(afterHead(ctx, h2, api), empty, 'an element with a box that has an area is what follows, as before');
	assert.equal(afterHead(ctx, h3d, api), more, 'the last heading holds the paragraph after it');
	ctx.ledger.restore();
});

test('a heading that opens its sheet, or was given room four times, is left alone', () => {
	const view = fakeView();
	const ctx = view.contextFor({ breaks: 'flow' });
	const plan = planBreaks(ctx);
	plan.nextOf = plan.keepable.map(() => null);
	plan.kindOf = plan.keepable.map(() => null);
	const [h2] = plan.keepable;
	const top = writeBreaks(ctx, plan, { ...NOTHING, alone: [{ i: 0, h: h2, room: 900, atTop: true }] }, false);
	assert.equal(h2.getAttribute(MARKS.needNo), '');
	assert.equal(top.changed, 0);
	assert.equal(top.marks[0].why, 'it opens its sheet: no room below it can help');
	const h3 = plan.keepable[2];
	for (let round = 0; round < 4; round += 1) writeBreaks(ctx, plan, { ...NOTHING, alone: [{ i: 2, h: h3, room: 50 + round * 10, atTop: false }] }, false);
	assert.equal(h3.hasAttribute(MARKS.needNo), false);
	const fifth = writeBreaks(ctx, plan, { ...NOTHING, alone: [{ i: 2, h: h3, room: 200, atTop: false }] }, false);
	assert.equal(h3.getAttribute(MARKS.needNo), '');
	assert.equal(fifth.marks.find((m) => m.mark === MARKS.needNo).why, 'given more room 4 times');
	assert.equal(h3.style.getPropertyValue(MARKS.needProperty), '82px', 'the need it had stays');
	assert.equal(breakCounts(plan).alone, 2);
});

test('headings followed by the same kind of thing share its need, in steps of 32 px up to 160', () => {
	const view = fakeView();
	const ctx = view.contextFor({ breaks: 'flow' });
	const plan = planBreaks(ctx);
	plan.nextOf = plan.keepable.map(() => null);
	plan.kindOf = plan.keepable.map((h, i) => (i < 2 ? 'DIV.card' : null));
	const [a, b] = plan.keepable;
	writeBreaks(ctx, plan, { ...NOTHING, alone: [{ i: 0, h: a, room: 40, atTop: false }] }, false);
	assert.equal(a.style.getPropertyValue(MARKS.needProperty), '64px', 'its own need (42) rounded up to the kind\'s step');
	assert.equal(b.style.getPropertyValue(MARKS.needProperty), '64px', 'and given to the other heading of its kind');
	writeBreaks(ctx, plan, { ...NOTHING, alone: [{ i: 1, h: b, room: 300, atTop: false }] }, false);
	assert.equal(b.style.getPropertyValue(MARKS.needProperty), '302px', 'a need over 160 is the heading\'s own');
	assert.equal(a.style.getPropertyValue(MARKS.needProperty), '64px', 'and not shared');
});

test('an h2 that opens a sheet drops its rule; one that no longer does gets it back for good', () => {
	const view = fakeView();
	const ctx = view.contextFor({ breaks: 'flow' });
	const plan = planBreaks(ctx);
	assert.equal(plan.heads.length, 2);
	const [first, second] = plan.heads;
	const opened = writeBreaks(ctx, plan, { ...NOTHING, opens: [false, true] }, false);
	assert.equal(opened.changed, 1);
	assert.equal(second.getAttribute(MARKS.top), '');
	assert.equal(first.hasAttribute(MARKS.top), false);
	const still = writeBreaks(ctx, plan, { ...NOTHING, opens: [false, false] }, true);
	assert.equal(still.changed, 0, 'the last rounds move nothing');
	assert.equal(second.getAttribute(MARKS.top), '');
	const moved = writeBreaks(ctx, plan, { ...NOTHING, opens: [false, false] }, false);
	assert.equal(moved.changed, 1);
	assert.equal(second.hasAttribute(MARKS.top), false);
	assert.equal(second.getAttribute(MARKS.topNo), '');
	writeBreaks(ctx, plan, { ...NOTHING, opens: [false, true] }, false);
	assert.equal(second.hasAttribute(MARKS.top), false, 'a heading that lost its place at the top is not given it again');
	assert.equal(breakCounts(plan).tops, 0);
	assert.equal(planBreaks(view.contextFor({ breaks: 'section' })).heads.length, 0, 'with a sheet per section every h2 opens one: no mark is needed');
});

test('tab panels that end a sheet and ruled boxes cut short are marked, and unmarked when that changes', () => {
	const view = fakeView();
	const { doc, text } = view;
	const panels = [h(doc, 'div', { role: 'tabpanel' }, 'A'), h(doc, 'div', { role: 'tabpanel' }, 'B')];
	const tabs = h(doc, 'div', { class: 'tabs-container' }, ...panels);
	const quote = h(doc, 'blockquote', {}, 'Q');
	text.appendChild(tabs);
	text.appendChild(quote);
	const before = pageText(doc);
	const ctx = view.contextFor();
	const plan = planBreaks(ctx);
	const paint = 'linear-gradient(red 0, red 10px, transparent 10px 20px, red 20px) 0 0 / 2px 100% no-repeat border-box';
	const first = writeBreaks(ctx, plan, { ...NOTHING, ends: [panels[0]], cuts: [{ box: quote, paint }] }, false);
	// (the rule's picture moves nothing. The panel's own box ends elsewhere with the mark, and its rule with it:
	// what the round read of the rules was read of the box as it was, so the page is read once more)
	assert.equal(first.changed, 1, 'the panel\'s mark is a change, the cut rule\'s is none');
	assert.equal(panels[0].getAttribute(MARKS.tabEnd), '');
	assert.equal(quote.getAttribute(MARKS.cut), '');
	assert.equal(quote.style.getPropertyValue(MARKS.cutProperty), paint);
	assert.deepEqual(first.marks.map((m) => m.mark), [MARKS.tabEnd, MARKS.cut]);
	const size = ctx.ledger.size;
	const same = writeBreaks(ctx, plan, { ...NOTHING, ends: [panels[0]], cuts: [{ box: quote, paint }] }, false);
	assert.equal(ctx.ledger.size, size, 'the same marks again write nothing');
	assert.equal(same.changed, 0, 'and change nothing');
	const later = writeBreaks(ctx, plan, NOTHING, false);
	assert.equal(later.changed, 1, 'the mark taken off is a change as well');
	assert.equal(panels[0].hasAttribute(MARKS.tabEnd), false);
	assert.equal(quote.hasAttribute(MARKS.cut), false);
	assert.deepEqual(later.marks.map((m) => m.mark), [`-${MARKS.tabEnd}`, `-${MARKS.cut}`]);
	ctx.ledger.restore();
	assertSame(pageText(doc), before);
});

// (Restated: ANY loss of the mark barred a panel for the rest of the numbering. Most panels that lose it once lose
// it because the page still moves in a numbering's first rounds, and end their sheets when all is done: a public
// page printed up to 19 of them unmarked. What tells a panel whose mark itself changes the answer is that it
// loses the mark in the very round after the one that gave it, and does so again: breaks.js > writeBreaks.)
test('a tab panel that loses the mark of a sheet\'s end in the round after the one that gave it, twice in one numbering, is not given it again in it: the mark does not go on and off', () => {
	const view = fakeView();
	const { doc, text } = view;
	const panels = [h(doc, 'div', { role: 'tabpanel' }, 'A'), h(doc, 'div', { role: 'tabpanel' }, 'B'), h(doc, 'div', { role: 'tabpanel' }, 'C')];
	text.appendChild(h(doc, 'div', { class: 'tabs-container' }, ...panels));
	const ctx = view.contextFor();
	const plan = planBreaks(ctx);
	const ends = (...which) => ({ ...NOTHING, ends: which });
	// (given in round 1, lost in round 2: once)
	assert.equal(writeBreaks(ctx, plan, ends(panels[0]), false).changed, 1);
	assert.equal(writeBreaks(ctx, plan, ends(), false).changed, 1);
	// (the page as it then stands says the panel ends its sheet again: once is no proof, and it is given the mark again)
	const again = writeBreaks(ctx, plan, ends(panels[0], panels[1]), false);
	assert.equal(panels[0].getAttribute(MARKS.tabEnd), '', 'given again after one such loss');
	assert.equal(panels[1].getAttribute(MARKS.tabEnd), '');
	assert.equal(again.changed, 2);
	assert.deepEqual(again.marks.map((m) => m.mark), [MARKS.tabEnd, MARKS.tabEnd]);
	// (lost again in the very next round: twice. A mark given a third time would be taken off a third time, round after round)
	assert.equal(writeBreaks(ctx, plan, ends(panels[1]), false).changed, 1);
	const size = ctx.ledger.size;
	const barred = writeBreaks(ctx, plan, ends(panels[0], panels[1]), false);
	assert.equal(panels[0].hasAttribute(MARKS.tabEnd), false, 'the panel keeps its room as padding');
	assert.equal(panels[1].getAttribute(MARKS.tabEnd), '', 'a panel that has not lost the mark so keeps it as ever');
	assert.equal(barred.changed, 0, 'and the round changes nothing: the numbering comes to rest');
	assert.deepEqual(barred.marks, []);
	assert.equal(ctx.ledger.size, size);
	// (the next numbering has a plan of its own, and asks afresh)
	const next = writeBreaks(ctx, planBreaks(ctx), ends(panels[0], panels[1]), false);
	assert.equal(panels[0].getAttribute(MARKS.tabEnd), '');
	assert.equal(next.changed, 1);
	ctx.ledger.restore();
});

test('a tab panel that loses the mark while the page still moves, and ends its sheet after all, has the mark when the numbering ends: a loss later than the round after the mark was given is no sign of the mark itself', () => {
	const view = fakeView();
	const { doc, text } = view;
	const panels = [h(doc, 'div', { role: 'tabpanel' }, 'A'), h(doc, 'div', { role: 'tabpanel' }, 'B')];
	text.appendChild(h(doc, 'div', { class: 'tabs-container' }, ...panels));
	const ctx = view.contextFor();
	const plan = planBreaks(ctx);
	const ends = (...which) => ({ ...NOTHING, ends: which });
	// (three times: given, kept for a round, lost as other marks move the page; under the bar of before the second giving was refused)
	for (let time = 0; time < 3; time += 1) {
		assert.equal(writeBreaks(ctx, plan, ends(panels[0]), false).changed, 1, `given, time ${time + 1}`);
		assert.equal(panels[0].getAttribute(MARKS.tabEnd), '');
		assert.equal(writeBreaks(ctx, plan, ends(panels[0]), false).changed, 0, 'it stands a round');
		assert.equal(writeBreaks(ctx, plan, ends(), false).changed, 1, 'and is lost in a later one');
		assert.equal(panels[0].hasAttribute(MARKS.tabEnd), false);
	}
	assert.equal(writeBreaks(ctx, plan, ends(panels[0]), false).changed, 1);
	assert.equal(panels[0].getAttribute(MARKS.tabEnd), '', 'the panel that ends its sheet when all is done is marked');
	// (a mark that stood before this numbering and is lost in its first round is no loss "in the round after it was given" either)
	const later = planBreaks(ctx);
	assert.equal(writeBreaks(ctx, later, ends(), false).changed, 1);
	assert.equal(writeBreaks(ctx, later, ends(panels[0]), false).changed, 1);
	assert.equal(writeBreaks(ctx, later, ends(), false).changed, 1, 'lost right after it was given: once');
	assert.equal(writeBreaks(ctx, later, ends(panels[0]), false).changed, 1, 'given again');
	assert.equal(writeBreaks(ctx, later, ends(), false).changed, 1, 'lost right after: twice');
	assert.equal(writeBreaks(ctx, later, ends(panels[0]), false).changed, 0, 'and given no more in this numbering');
	assert.equal(panels[0].hasAttribute(MARKS.tabEnd), false);
	ctx.ledger.restore();
});

/**
 * Four tab panels, A to D. `rounds(plan, ...seen)`: one round of a numbering for each name list in `seen` (the panels
 * that round saw to end their sheets), and which panels carry the mark after each.
 */
function tabRounds() {
	const view = fakeView();
	const { doc, text } = view;
	const panels = ['A', 'B', 'C', 'D'].map((name) => h(doc, 'div', { role: 'tabpanel' }, name));
	text.appendChild(h(doc, 'div', { class: 'tabs-container' }, ...panels));
	const ctx = view.contextFor();
	const named = (is) => panels.filter(is).map((panel) => panel.textContent).join('');
	const rounds = (plan, ...seen) => seen.map((names) => {
		writeBreaks(ctx, plan, { ...NOTHING, ends: panels.filter((panel) => names.includes(panel.textContent)) }, false);
		return named((panel) => panel.hasAttribute(MARKS.tabEnd));
	});
	return { ctx, rounds };
}

test('a tab panel is barred by two losses in the very round after the mark was given, however many rounds lie between them, and by no loss that came later than that', () => {
	// writeBreaks: "it loses the mark in the very round after the one that gave it, and where that happens TAB_END_FLIPS
	// times in one numbering it is not given the mark again in it"
	const { ctx, rounds } = tabRounds();
	const plan = planBreaks(ctx);
	// (given in 1, lost in 3; given in 4, lost in 7: the page moves)
	assert.deepEqual(rounds(plan, 'A', 'A', '', 'A', 'A', 'A', ''), ['A', 'A', '', 'A', 'A', 'A', '']);
	// (given in 8, lost in 9: once)
	assert.deepEqual(rounds(plan, 'A', ''), ['A', '']);
	// (nothing for two rounds; given in 12, lost in 14: later than the next round, so still once)
	assert.deepEqual(rounds(plan, '', '', 'A', 'A', ''), ['', '', 'A', 'A', '']);
	// (given in 15, lost in 16: twice. From then on it is not marked, whatever is seen)
	assert.deepEqual(rounds(plan, 'A', '', 'A', '', 'A', 'A'), ['A', '', '', '', '', '']);
	ctx.ledger.restore();
});

test('each panel has a count of its own, and so has each numbering', () => {
	const { ctx, rounds } = tabRounds();
	const plan = planBreaks(ctx);
	// (A loses it at once, then B does: two losses in the numbering, one for each, and both are marked again)
	assert.deepEqual(rounds(plan, 'A', '', 'B', '', 'ABC'), ['A', '', 'B', '', 'ABC']);
	// (A and B lose it at once again: twice for each. C keeps it, and D, which has not had it, gets it)
	assert.deepEqual(rounds(plan, 'C', 'ABCD'), ['C', 'CD']);
	// (the numbering after the next look at the holes, or the next settle's: a plan of its own, and a count from none)
	const next = planBreaks(ctx);
	assert.deepEqual([next.ends.size, next.round], [0, 0]);
	assert.deepEqual(rounds(next, 'ABCD', 'CD', 'ABCD'), ['ABCD', 'CD', 'ABCD'], 'one loss in it is once, not a third');
	// (a mark that the last round of a numbering gave, taken off by the first of the next: not counted, by either)
	const last = planBreaks(ctx);
	assert.deepEqual(rounds(last, 'CD', 'ABCD', 'CD', 'ABCD'), ['CD', 'ABCD', 'CD', 'ABCD']);
	ctx.ledger.restore();
	assert.deepEqual(rounds(planBreaks(ctx), ''), ['']);
});

test('a box that is cut no longer keeps nothing of it: the picture of its rule goes with the mark, and with it the colour of the tone it was drawn in', () => {
	const view = fakeView();
	const { doc, text } = view;
	const quote = h(doc, 'blockquote', { style: 'color: red;' }, 'Q');
	text.appendChild(quote);
	const before = pageText(doc);
	const ctx = view.contextFor();
	const plan = planBreaks(ctx);
	const paint = 'linear-gradient(rgb(185, 191, 201), rgb(185, 191, 201)) 0 0px / 2px 20px no-repeat border-box';
	for (const later of [null, laterPaint()]) {
		writeBreaks(ctx, plan, { ...NOTHING, cuts: [{ box: quote, paint }] }, false, later);
		assert.deepEqual([quote.getAttribute(MARKS.cut), quote.style.getPropertyValue(MARKS.cutProperty)], ['', paint]);
		const round = writeBreaks(ctx, plan, NOTHING, false, later);
		assert.deepEqual(round.marks.map(({ mark }) => mark), [`-${MARKS.cut}`]);
		assert.equal(round.changed, 0, 'it moves nothing');
		assert.equal(pageText(doc), before);
	}
	ctx.ledger.restore();
	assertSame(pageText(doc), before);
});

test('a box cut already has the picture of its rule made afresh last: nothing is written, and nobody told, until repaintCuts', () => {
	const view = fakeView();
	const { doc, text } = view;
	const quote = h(doc, 'blockquote', {}, 'Q');
	const other = h(doc, 'blockquote', {}, 'R');
	text.appendChild(quote);
	text.appendChild(other);
	const before = pageText(doc);
	const ctx = view.contextFor();
	const plan = planBreaks(ctx);
	const paintOf = (to) => `linear-gradient(red 0, red 10px, transparent 10px ${to}px, red ${to}px) 0 0 / 2px 100% no-repeat border-box`;
	const later = new Map();
	// A box not cut yet is marked and painted at once, with or without `later`.
	writeBreaks(ctx, plan, { ...NOTHING, cuts: [{ box: quote, paint: paintOf(20) }] }, false, later);
	assert.equal(quote.getAttribute(MARKS.cut), '');
	assert.equal(quote.style.getPropertyValue(MARKS.cutProperty), paintOf(20));
	assert.equal(later.size, 0);
	let told = 0;
	ctx.ledger.watch(() => {
		told += 1;
	});
	const size = ctx.ledger.size;
	// What stands above it moved: the same box wants another picture. That is left for later.
	const round = writeBreaks(ctx, plan, { ...NOTHING, cuts: [{ box: quote, paint: paintOf(30) }] }, false, later);
	assert.deepEqual([round.changed, round.marks.length, told, ctx.ledger.size - size], [0, 0, 0, 0], 'a round that only repaints changes nothing and tells nobody');
	assert.equal(quote.style.getPropertyValue(MARKS.cutProperty), paintOf(20));
	assert.deepEqual(Array.from(later), [[quote, paintOf(30)]]);
	// The latest picture is the one written; one that is the page's own again is not written at all.
	writeBreaks(ctx, plan, { ...NOTHING, cuts: [{ box: quote, paint: paintOf(40) }] }, false, later);
	assert.deepEqual(Array.from(later), [[quote, paintOf(40)]]);
	writeBreaks(ctx, plan, { ...NOTHING, cuts: [{ box: quote, paint: paintOf(20) }] }, false, later);
	assert.equal(later.size, 0, 'the picture it has is the one it wants');
	writeBreaks(ctx, plan, { ...NOTHING, cuts: [{ box: quote, paint: paintOf(40) }] }, false, later);
	assert.equal(told, 0);
	repaintCuts(ctx, later);
	assert.equal(quote.style.getPropertyValue(MARKS.cutProperty), paintOf(40));
	assert.equal(told, 1, 'written through the ledger, which tells of it');
	assert.equal(later.size, 0);
	// A box that is cut no longer is forgotten: its picture is not written after its mark went.
	writeBreaks(ctx, plan, { ...NOTHING, cuts: [{ box: quote, paint: paintOf(50) }] }, false, later);
	assert.equal(later.size, 1);
	writeBreaks(ctx, plan, NOTHING, false, later);
	assert.equal(quote.hasAttribute(MARKS.cut), false);
	assert.equal(later.size, 0);
	repaintCuts(ctx, later);
	assert.equal(quote.style.getPropertyValue(MARKS.cutProperty), '', 'the picture it had went with the mark');
	// Without `later` (the default) the picture is written in the round, as it always was.
	writeBreaks(ctx, plan, { ...NOTHING, cuts: [{ box: other, paint: paintOf(20) }] }, false);
	writeBreaks(ctx, plan, { ...NOTHING, cuts: [{ box: other, paint: paintOf(30) }] }, false);
	assert.equal(other.style.getPropertyValue(MARKS.cutProperty), paintOf(30));
	ctx.ledger.restore();
	assertSame(pageText(doc), before);
});

test('a cut rule starts again RULE_SEAM past the sheet\'s edge, never on it (the PDF draws its picture in 1 pt rows)', () => {
	// a box from 100 px down sheet 1 to its foot (879), its last line there ending at 850; then 500 px on sheet 2
	const pieces = [{ top: 100, height: 779, foot: 850 }, { top: 0, height: 500, foot: 480 }];
	assert.equal(
		cutPaint('red', '2px', pieces),
		'linear-gradient(red, red) 0 0px / 2px 751px no-repeat border-box, linear-gradient(red, red) 0 781px / 2px 498px no-repeat border-box',
		'one solid layer for each painted stretch, none a gradient with stops',
	);
	// a piece of fractional height: the restart is still at least RULE_SEAM below the edge, on every sheet it crosses
	const frac = [{ top: 100.4, height: 778.6, foot: 600.2 }, { top: 0, height: 879, foot: 700 }, { top: 0, height: 300, foot: 290 }];
	const painted = Array.from(cutPaint('red', '2px', frac).matchAll(/\) 0 (\d+)px \/ 2px (\d+)px/g)).map((m) => [Number(m[1]), Number(m[1]) + Number(m[2])]);
	assert.deepEqual(painted, [[0, 501], [781, 1480], [1660, 1958]]);
	// the blank stretches are what lies between two layers
	const stops = painted.slice(1).map((one, k) => [painted[k][1], one[0]]);
	assert.deepEqual(stops, [[501, 781], [1480, 1660]]);
	assert.ok(RULE_SEAM >= 2, 'at least 1.5pt');
	let edge = 0;
	stops.forEach(([, to], k) => {
		edge += frac[k].height;
		assert.ok(to - edge >= RULE_SEAM, `restart ${to} is ${to - edge} px past the edge at ${edge}`);
	});
	// no blank paper worth leaving out (RULE_BLANK px or less): no picture
	assert.equal(cutPaint('red', '2px', [{ top: 0, height: 879, foot: 876 }, { top: 0, height: 40, foot: 30 }]), null);
	assert.equal(cutPaint('red', '2px', [{ top: 0, height: 300, foot: 100 }]), null, 'a box on one sheet is never cut');
});

test('a cut rule ends under the last line of its last piece too where that is asked for (a box that ends in an author\'s rule at a sheet\'s edge)', () => {
	const stretches = (paint) => Array.from(paint.matchAll(/\) 0 (\d+)px \/ 2px (\d+)px/g)).map((m) => [Number(m[1]), Number(m[1]) + Number(m[2])]);
	// one piece of 300 px whose last line ends 100 px down: painted to 1 px below it, and nothing within the box after
	const one = stretches(cutPaint('red', '2px', [{ top: 40, height: 300, foot: 140 }], true));
	assert.deepEqual(one[0], [0, 101]);
	assert.ok(one.length >= 1 && one.slice(1).every(([from]) => from >= 300), 'what follows lies past the box');
	// two pieces, the last one showing nothing (the rule alone at a sheet's head): the paint ends with the first
	const two = stretches(cutPaint('red', '2px', [{ top: 100, height: 779, foot: 879 }, { top: 0, height: 17.3, foot: 0 }], true));
	assert.deepEqual(two[0], [0, 779]);
	assert.ok(two.slice(1).every(([from]) => from >= 797), 'no stub on the second sheet');
	// both pieces cut: the blank of the first as ever, the last under its last line
	const both = stretches(cutPaint('red', '2px', [{ top: 100, height: 779, foot: 850 }, { top: 0, height: 200, foot: 150 }], true));
	assert.deepEqual(both.slice(0, 2), [[0, 751], [781, 930]]);
	assert.ok(both.slice(2).every(([from]) => from >= 979));
	for (const stretch of [...one, ...two, ...both]) assert.ok(stretch[1] > stretch[0], 'every layer has a height');
	// no blank worth leaving out under the last line: no picture, and without the asking the last piece is whole
	assert.equal(cutPaint('red', '2px', [{ top: 0, height: 300, foot: 297 }], true), null);
	assert.equal(cutPaint('red', '2px', [{ top: 100, height: 779, foot: 879 }, { top: 0, height: 200, foot: 150 }]), null);
});

// THE CODE DOES NOT KEEP THIS. settle.js > SETTLED AGAIN: a page that is as it was "is not found out a second time: the changes the first
// settle wrote are made again from the ledger's logbook (ledger.js), and one layout checks them: ... a round of the numbering changes
// nothing". That a heading is barred from its mark stands on the page (data-pe-top-no) and is made again with the rest. That a panel is
// barred stands in the numbering's plan alone, and the plan of a page made again (resumePlan) knows nothing of it: the panel is given the
// mark, the page is not as it was, and it is settled afresh at every count, a click on another tone among them. (Time only, and only
// where the mark itself changes the answer. While any loss barred a panel there were more such pages.)
test('a page with a panel that is given the mark no more has nothing to write when it is made again from its notes', {
	todo: 'breaks.js > resumePlan: which panels a numbering barred from the mark is not on the page and not read back, so the panel is given it and the page is settled afresh',
}, () => {
	const { ctx, rounds } = tabRounds();
	// (A ends its sheet in every round that reads it without the mark, and in none that reads it with it)
	assert.deepEqual(rounds(planBreaks(ctx), 'A', '', 'A', '', 'A', 'A'), ['A', '', 'A', '', '', '']);
	const written = ctx.ledger.size;
	assert.deepEqual(rounds(resumePlan(planBreaks(ctx)), 'A'), ['']);
	assert.equal(ctx.ledger.size, written);
});

test('the picture of a cut rule, stretch by stretch, for a box cut above its end and for one cut at its end too', () => {
	// By hand, down the box as if it were whole. Under the last line of a piece the paint ends at (the pieces above) + foot -
	// top + 1, rounded; the next stretch starts at the piece's end, rounded up, + 2 (RULE_SEAM); a piece that shows nothing
	// (its foot at its top) is blank from its top, rounded down; the last stretch ends with the box, rounded up, or 1 px on.
	const stretches = (paint) => paint && Array.from(paint.matchAll(/\) 0 (\d+)px \/ 2px (\d+)px/g)).map((m) => [Number(m[1]), Number(m[1]) + Number(m[2])]);
	const piece = (top, height, foot) => ({ top, height, foot });
	const whole = piece(0, 200, 198); // (2 px under its last line: not worth a cut)
	for (const [what, pieces, above, atEnd] of [
		['one piece, 200 px of blank under its last line', [piece(40, 300, 140)], null, [[0, 101], [302, 303]]],
		['one piece, 4 px of blank', [piece(40, 300, 336)], null, null],
		['one piece, a little more', [piece(40, 300, 335.5)], null, [[0, 297], [302, 303]]],
		['one piece that shows nothing', [piece(40, 300, 40)], null, [[302, 303]]],
		['blank above, the end whole: the asking changes nothing', [piece(100, 779, 850), whole], [[0, 751], [781, 979]], [[0, 751], [781, 979]]],
		['blank above and at the end', [piece(100, 779, 850), piece(0, 200, 150)], [[0, 751], [781, 979]], [[0, 751], [781, 930], [981, 982]]],
		['blank at the end alone', [piece(100, 779, 879), piece(0, 200, 150)], null, [[0, 930], [981, 982]]],
		['the end shows nothing', [piece(100, 779, 879), piece(0, 17.5, 0)], null, [[0, 779], [799, 800]]],
		['the end shows nothing, and there is blank above it', [piece(100, 779, 850), piece(0, 17.5, 0)], [[0, 751], [781, 797]], [[0, 751], [799, 800]]],
		['three pieces, the one between them full', [piece(600, 279, 700), piece(0, 879, 877), piece(0, 100, 50)], [[0, 101], [281, 1258]], [[0, 101], [281, 1209], [1260, 1261]]],
		['the first shows nothing', [piece(600.5, 278.5, 600.5), whole], [[281, 479]], [[281, 479]]],
		['the one between shows nothing', [piece(600, 278.6, 878.6), piece(0, 879, 0), whole], [[0, 278], [1160, 1358]], [[0, 278], [1160, 1358]]],
		['an end lower than the seam: a stretch with a height all the same', [piece(0, 879, 700), piece(0, 1.5, 1.5)], [[0, 701], [881, 882]], [[0, 701], [881, 882]]],
		['a last line that ends within a px, up and down', [piece(0, 879, 700.4), piece(0, 879, 700.6), whole], [[0, 701], [881, 1581], [1760, 1958]], [[0, 701], [881, 1581], [1760, 1958]]],
		['no piece', [], null, null],
	]) {
		assert.deepEqual(stretches(cutPaint('red', '2px', pieces)), above, what);
		assert.deepEqual(stretches(cutPaint('red', '2px', pieces, false)), above, what);
		assert.deepEqual(stretches(cutPaint('red', '2px', pieces, true)), atEnd, `${what}, cut at its end too`);
	}
});

test('checkColumn: a page set up with the text narrower or wider than the sheet\'s column logs column-width with both widths', () => {
	const view = fakeView();
	const issues = () => view.log.read().issues.map((entry) => [entry.code, entry.severity, entry.data]);
	const column = textArea({ paper: 'letter' }).w;
	const ctx = view.contextFor({ paper: 'letter' });
	assert.equal(column, 663, 'Letter with the regular margins');
	const at = (width) => Object.defineProperty(ctx.text, 'offsetWidth', { value: width, configurable: true });
	at(column);
	assert.equal(checkColumn(ctx), null, 'the sheet\'s own width');
	at(column + 1);
	assert.equal(checkColumn(ctx), null, 'a px off is a rounding');
	at(0);
	assert.equal(checkColumn(ctx), null, 'a text with no layout is not judged');
	assert.deepEqual(issues(), []);
	at(1173);
	assert.deepEqual(checkColumn(ctx), { width: 1173, column: 663 });
	at(column - 2);
	checkColumn(ctx);
	assert.deepEqual(issues(), [['column-width', 'warn', { width: 1173, column: 663 }], ['column-width', 'warn', { width: 661, column: 663 }]]);
	const a4 = view.contextFor({ paper: 'a4' });
	Object.defineProperty(a4.text, 'offsetWidth', { value: textArea({ paper: 'a4' }).w, configurable: true });
	assert.equal(checkColumn(a4), null, 'the column of the paper in force');
});

test('keepWhole checks the column first: a text at the window\'s width is logged before a box is judged', () => {
	const view = fakeView();
	const ctx = view.contextFor({ paper: 'letter' });
	Object.defineProperty(ctx.text, 'offsetWidth', { value: 1173, configurable: true });
	ctx.text.getBoundingClientRect = () => ({ width: 1173, height: 0 });
	ctx.text.querySelectorAll = () => [];
	view.win.getComputedStyle = () => ({ display: 'none', getPropertyValue: () => '' });
	keepWhole.apply(ctx);
	assert.deepEqual(view.log.read().issues.map((entry) => [entry.code, entry.data]), [['column-width', { width: 1173, column: 663 }]]);
});

/** A page whose last sheet holds a little of the colophon only, and a measure that says how many sheets there are. */
function thinEnd(sheetsAfter) {
	const view = fakeView();
	const ctx = view.contextFor({});
	const colophon = h(view.doc, 'div', { class: 'pe-colophon', [MADE]: '' }, 'Printed today.');
	view.text.appendChild(colophon);
	colophon.getClientRects = () => [{ left: 1000, top: 0, bottom: 100, width: 600, height: 100 }];
	view.doc.body.getBoundingClientRect = () => ({ top: 0 });
	const guard = toldGuard(ctx);
	const whys = [];
	const measureOnce = (why, read) => {
		guard.measured(why);
		whys.push(why);
		const tight = colophon.hasAttribute(MARKS.tight);
		const api = { H: 1000, sheets: tight ? sheetsAfter : 2, colOfX: (x) => Math.floor(x / 1000) };
		return { sheets: api.sheets, answer: read ? read(api) : undefined };
	};
	return { ctx, colophon, guard, whys, measureOnce };
}

test('tightenEnd: a thin last sheet that tightening saves keeps the mark; the next call leaves it be', () => {
	const { ctx, colophon, guard, whys, measureOnce } = thinEnd(1);
	assert.equal(tightenEnd(ctx, measureOnce), true);
	guard.done();
	assert.equal(colophon.hasAttribute(MARKS.tight), true);
	assert.deepEqual(whys, ['tighten', 'tighten']);
	assert.equal(tightenEnd(ctx, measureOnce), true);
	assert.equal(whys.length, 2, 'nothing measured again');
	ctx.ledger.restore();
	assert.equal(colophon.hasAttribute(MARKS.tight), false);
});

test('tightenEnd: a try that saves no sheet is taken back through the ledger, which tells of it first', () => {
	const { ctx, colophon, guard, measureOnce } = thinEnd(2);
	let told = 0;
	ctx.ledger.watch(() => {
		told += 1;
	});
	const size = ctx.ledger.size;
	assert.equal(tightenEnd(ctx, measureOnce), false);
	guard.done();
	assert.equal(colophon.hasAttribute(MARKS.tight), false);
	assert.equal(ctx.ledger.size, size, 'rolled back, not undone by hand');
	assert.equal(told, 2, 'told of the mark and of its going');
});

/**
 * thinEnd() with text before the colophon and a document that gives ranges: a paragraph whose last line ends
 * `lowest` px down the sheet before the last (of 1000), and a line of the last sheet itself above the colophon.
 */
function thinEndWithText(lowest) {
	const made = thinEnd(2);
	const { ctx, colophon } = made;
	const { doc } = ctx;
	const para = h(doc, 'p', {}, 'The text of the sheet before.', 'Its last line.');
	para.childNodes[0].rects = [{ left: 0, top: lowest - 60, bottom: lowest - 40, height: 20 }];
	para.childNodes[1].rects = [{ left: 0, top: lowest - 20, bottom: lowest, height: 20 }];
	const tail = h(doc, 'p', {}, 'A line that stands on the last sheet.');
	tail.childNodes[0].rects = [{ left: 1000, top: 0, bottom: 20, height: 20 }];
	colophon.parentNode.insertBefore(para, colophon);
	colophon.parentNode.insertBefore(tail, colophon);
	doc.createRange = () => {
		let node = null;
		return {
			selectNodeContents(one) {
				node = one;
			},
			getClientRects: () => node.rects || [],
		};
	};
	return made;
}

test('tightenEnd: no try where the sheet before has no room for what the last sheet holds', () => {
	// 10 px are left at the foot of the sheet before, tightening gives under 15 more: the last sheet holds 100.
	const { ctx, colophon, guard, whys, measureOnce } = thinEndWithText(990);
	let told = 0;
	ctx.ledger.watch(() => {
		told += 1;
	});
	assert.equal(tightenEnd(ctx, measureOnce), false);
	guard.done();
	assert.deepEqual(whys, ['tighten'], 'one look, no try');
	assert.equal(told, 0, 'the page was never changed');
	assert.equal(colophon.hasAttribute(MARKS.tight), false);
});

test('tightenEnd: the try is made where the room and what tightening gives hold the last sheet', () => {
	// 90 px are left; with the 14.67 px tightening gives (and the slack of the reading) the 100 px may fit.
	const { ctx, guard, whys, measureOnce } = thinEndWithText(910);
	assert.equal(tightenEnd(ctx, measureOnce), false, 'the made-up measure saves no sheet');
	guard.done();
	assert.deepEqual(whys, ['tighten', 'tighten'], 'the look and the try');
});

test('tightenEnd: what tightening is reckoned to give is what the stylesheet gives', () => {
	const css = readFileSync(new URL('../../../css/print/_furniture.scss', import.meta.url), 'utf8');
	const loose = /html\[data-pe\] \.pe-colophon \{ margin-top: ([0-9.]+)pt;/.exec(css);
	const tight = /html\[data-pe\] \.pe-colophon\[data-pe-tight\] \{ margin-top: ([0-9.]+)pt; \}/.exec(css);
	assert.ok(loose && tight, 'the two rules of the colophon\'s space above it are in _furniture.scss as this test reads them');
	assert.equal(Number(loose[1]) - Number(tight[1]), TIGHT_GIVE_PT);
	assert.equal(MARKS.tight, 'data-pe-tight');
});
