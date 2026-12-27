// The look at the floors before columns that stayed up are read again (paginate.js > THE FLOOR THE BROWSER
// KEEPS): which boxes are listed, which of them is marked for layout, and that it is left as it was. No
// browser: a page of made-up nodes whose pieces say where they end (the columns' foot is at 1000 here).
//
// TODO
//   A test marked `todo` holds a promise of the code's comments that the code does not keep; its reason names the
//   place. It runs and fails without failing the suite. Whoever mends the code takes the mark off.
//
// HOW TO CHANGE IT
//   A new case of this kind gets a test here, on a page of made-up nodes like the ones below. A rule that is
//   changed on purpose has its test restated, with the reason in the test's own comment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { listFloors, relayFloors } from '../measure/paginate.js';

const FOOT = 1000;

/**
 * A made-up page. `el(name, { ends, kids, style, cls, fresh })`: an element whose pieces end at `ends` (one
 * number a piece), with the computed style `style` over a plain block's; `fresh`: where its pieces end once it
 * has been laid out anew (a property written on it). Its pieces start at its `left` and `top`, 0 until a test says
 * otherwise. `words()`: a text. `put(...kids)`: the text's children. `asked()`: how many styles were read since it was last called.
 */
function page() {
	const writes = []; // every property set on an element: [name, property, value, priority]
	let styles = 0;
	const all = [];
	const link = (parent, kids) => {
		kids.forEach((kid, i) => {
			kid.parentNode = parent;
			kid.parentElement = parent;
			kid.previousSibling = kids[i - 1] || null;
			kid.nextSibling = kids[i + 1] || null;
		});
		const els = kids.filter((kid) => kid.nodeType === 1);
		els.forEach((kid, i) => {
			kid.previousElementSibling = els[i - 1] || null;
		});
		parent.firstChild = kids[0] || null;
		parent.lastElementChild = els[els.length - 1] || null;
	};
	const el = (name, { ends = [], kids = [], style = {}, cls = '', fresh = null } = {}) => {
		const node = {
			nodeType: 1,
			localName: name,
			className: cls,
			isConnected: true,
			computed: { display: 'block', position: 'static', cssFloat: 'none', direction: 'ltr', breakInside: 'auto', maxHeight: 'none', textAlignLast: 'auto', overflowY: 'visible', paddingBottom: '0px', borderBottomWidth: '0px', marginBottom: '0px', ...style },
			ends,
			left: 0,
			top: 0,
			attr: null, // the text of its style attribute; null: none
			getClientRects: () => node.ends.map((bottom) => ({ left: node.left, top: node.top, bottom })),
			getAttribute: (key) => (key === 'style' ? node.attr : null),
			setAttribute: (key, value) => {
				if (key === 'style') node.attr = value;
			},
			removeAttribute: (key) => {
				if (key === 'style') node.attr = null;
			},
			style: {
				setProperty: (property, value, priority) => {
					writes.push([name, property, value, priority]);
					node.attr = `${node.attr || ''}${property}: ${value} !${priority};`;
					if (fresh) node.ends = fresh;
				},
			},
		};
		link(node, kids);
		all.push(node);
		return node;
	};
	const words = () => ({ nodeType: 3, nodeValue: 'words', isConnected: true });
	const body = el('body');
	const text = el('article');
	const within = (node) => {
		for (let up = node.parentElement; up; up = up.parentElement) if (up === text) return true;
		return false;
	};
	text.querySelectorAll = (selector) => all.filter((node) => selector.split(', ').includes(node.localName) && within(node));
	link(body, [text]);
	const put = (...kids) => link(text, kids);
	const ctx = { doc: { body }, win: { getComputedStyle: (node) => { styles += 1; return node.computed; } }, text };
	const kept = () => ({ list: listFloors(ctx), deaf: new Map() });
	const asked = () => {
		const count = styles;
		styles = 0;
		return count;
	};
	return { ctx, el, words, put, writes, kept, asked };
}

/** A card of 4 px lower padding whose last paragraph ends at `line` with 8 px under it: whole, it ends at line + 12. */
function card(p, line, ends, more = {}) {
	const last = p.el('p', { ends: [line], style: { marginBottom: '8px' } });
	const box = p.el('div', { ends, kids: [p.el('p', { ends: [line - 40] }), last], style: { paddingBottom: '4px' }, ...more });
	return { box, last };
}

test('a box that was cut at a foot and has room where it stands now is marked, and left as it was', () => {
	const p = page();
	const { box } = card(p, 500, [509], { fresh: [512] });
	p.put(p.el('h2', { ends: [440] }), box);
	assert.equal(relayFloors(p.ctx, FOOT, p.kept()), 1);
	assert.deepEqual(p.writes, [['div', 'max-height', '16777216px', 'important']], 'a box that holds boxes only: a property that is its own, set to a value that moves nothing (paginate.js > THE MARK)');
	assert.equal(box.attr, null, 'its style attribute is gone again');
});

test('a style attribute the box had is put back letter for letter', () => {
	const p = page();
	const { box } = card(p, 500, [509], { fresh: [512] });
	box.attr = 'color:red';
	p.put(box);
	assert.equal(relayFloors(p.ctx, FOOT, p.kept()), 1);
	assert.equal(box.attr, 'color:red');
});

test('a box that has its whole space is not marked, and nothing is written', () => {
	const p = page();
	const { box } = card(p, 500, [512]);
	p.put(box);
	assert.equal(relayFloors(p.ctx, FOOT, p.kept()), 0);
	assert.deepEqual(p.writes, []);
});

test('a box cut where it should be, at the foot less the lower edges of the boxes that hold it, is left', () => {
	const p = page();
	const { box } = card(p, 986, [996]); // whole it would end at 998, past the room its holder leaves it
	const holder = p.el('div', { ends: [FOOT], kids: [box], style: { paddingBottom: '4px' } });
	p.put(holder);
	assert.equal(relayFloors(p.ctx, FOOT, p.kept()), 0, 'its end is the foot less the 4 px of the box that holds it');
	assert.deepEqual(p.writes, []);
	const alone = page();
	const cut = card(alone, 990, [FOOT]);
	alone.put(cut.box);
	assert.equal(relayFloors(alone.ctx, FOOT, alone.kept()), 0, 'and one that no box holds ends at the foot itself');
});

test('a plain block passes the space under its last block on: the box that holds it is the one listed, with the larger space', () => {
	const p = page();
	const last = p.el('p', { ends: [500], style: { marginBottom: '8px' } });
	const wrap = p.el('div', { ends: [500], kids: [last], style: { marginBottom: '2px' } });
	const box = p.el('div', { ends: [509], kids: [wrap], style: { borderBottomWidth: '1px', paddingBottom: '3px' }, fresh: [512] });
	p.put(box);
	const kept = p.kept();
	assert.deepEqual(kept.list.map((one) => [one.box, one.last, one.under]), [[box, wrap, 12]], 'the wrapper is not asked itself; 8 px of space and 4 of edge');
	assert.equal(relayFloors(p.ctx, FOOT, kept), 1);
});

test('a box that starts a flow of its own, or clips what it holds, holds its floor without an edge', () => {
	const p = page();
	const own = p.el('div', { ends: [505], kids: [p.el('p', { ends: [500], style: { marginBottom: '8px' } })], style: { display: 'flow-root' }, fresh: [508] });
	const clipped = p.el('div', { ends: [605], kids: [p.el('p', { ends: [600], style: { marginBottom: '8px' } })], style: { overflowY: 'hidden' }, fresh: [608] });
	const seeThrough = p.el('div', { ends: [700], kids: [p.el('p', { ends: [700], style: { marginBottom: '8px' } })], style: { overflowY: 'clip' } });
	p.put(own, clipped, seeThrough);
	const kept = p.kept();
	assert.deepEqual(kept.list.map((one) => one.box), [own, clipped], 'overflow: clip starts no flow: the space passes through it');
	assert.equal(relayFloors(p.ctx, FOOT, kept), 2);
});

test('a box that ends on a line, a row or a grid is not listed; one that ends on a display formula is', () => {
	const p = page();
	const lines = p.el('div', { ends: [500], kids: [p.el('span', { ends: [500], style: { display: 'inline' } })], style: { paddingBottom: '4px' } });
	const row = p.el('div', { ends: [600], kids: [p.el('p', { ends: [590], style: { marginBottom: '8px' } })], style: { display: 'flex', paddingBottom: '4px' } });
	const grid = p.el('div', { ends: [700], kids: [p.el('p', { ends: [690], style: { marginBottom: '8px' } })], style: { display: 'grid', paddingBottom: '4px' } });
	const formula = p.el('span', { ends: [790], cls: 'katex-display fleqn', style: { marginBottom: '12px' } });
	const maths = p.el('div', { ends: [806], kids: [formula], style: { paddingBottom: '4px' } });
	const noSpace = p.el('div', { ends: [904], kids: [p.el('p', { ends: [900] })], style: { paddingBottom: '4px' } });
	p.put(lines, row, grid, maths, noSpace);
	assert.deepEqual(p.kept().list.map((one) => [one.box, one.under]), [[maths, 16]], 'and a box whose last block has no space under it has nothing to be cut');
});

test('a last child that is hidden, placed apart or floated is passed over', () => {
	const p = page();
	const last = p.el('p', { ends: [500], style: { marginBottom: '8px' } });
	const apart = p.el('div', { ends: [300], style: { position: 'absolute', marginBottom: '40px' } });
	const floated = p.el('div', { ends: [300], style: { cssFloat: 'right', marginBottom: '40px' } });
	const hidden = p.el('div', { style: { display: 'none', marginBottom: '40px' } });
	const box = p.el('div', { ends: [509], kids: [last, apart, floated, hidden], style: { paddingBottom: '4px' }, fresh: [512] });
	p.put(box);
	const kept = p.kept();
	assert.deepEqual(kept.list.map((one) => [one.last, one.under]), [[last, 12]]);
	assert.equal(relayFloors(p.ctx, FOOT, kept), 1);
});

test('what the list says of a box is read again before it is marked: a space changed since is the one that counts', () => {
	const p = page();
	const { box, last } = card(p, 500, [509]);
	p.put(box);
	const kept = p.kept();
	last.computed.marginBottom = '5px'; // a repair drew the space in: 500 + 5 + 4 is where the box ends
	assert.equal(relayFloors(p.ctx, FOOT, kept), 0);
	assert.deepEqual(p.writes, []);
	assert.equal(kept.list[0].under, 9, 'and the list holds what was read');
});

// (Restated: such a box was left alone "from then on", for the whole life of the columns. A card that had not
// heard the mark early in a settle then kept a floor up to 7 px too high where it stood later, and the whole
// page was settled a second time for it: paginate.js > WHAT THE LIST SAYS.)
test('a box that still looks cut right after it was laid out anew is left alone while it reads as it did', () => {
	const p = page();
	const { box } = card(p, 500, [509]); // (no `fresh`: a layout of its own leaves it where it is)
	p.put(box);
	const kept = p.kept();
	assert.equal(relayFloors(p.ctx, FOOT, kept), 1, 'marked once');
	assert.equal(p.writes.length, 1);
	assert.equal(kept.deaf.has(box), true);
	assert.equal(relayFloors(p.ctx, FOOT, kept), 0, 'and not again where it stands');
	assert.equal(relayFloors(p.ctx, FOOT, kept), 0, 'however often it is looked at');
	assert.equal(p.writes.length, 1);
});

test('and it is asked again once it reads otherwise: where it stands later it may keep a floor that the mark cures', () => {
	const p = page();
	const { box, last } = card(p, 500, [509]);
	p.put(box);
	const kept = p.kept();
	assert.equal(relayFloors(p.ctx, FOOT, kept), 1, 'marked, and it did not hear');
	assert.equal(relayFloors(p.ctx, FOOT, kept), 0);
	// (a change before it moved the box 100 px down, cut as it was: 3 px short of its whole height)
	last.ends = [600];
	box.ends = [609];
	assert.equal(relayFloors(p.ctx, FOOT, kept), 1, 'asked again where it stands now');
	assert.equal(p.writes.length, 2);
	assert.equal(relayFloors(p.ctx, FOOT, kept), 0, 'and left alone there, as it did not hear there either');
	assert.equal(p.writes.length, 2);
	// (its last block a line longer where it stands: it reads otherwise, and is asked once more)
	last.ends = [601];
	box.ends = [609];
	assert.equal(relayFloors(p.ctx, FOOT, kept), 1, 'what its last block says is part of how it reads');
	assert.equal(p.writes.length, 3);
});

/**
 * A card that did not hear the mark, in a holder with 4 px of lower padding: it stands at 0 | 440 to 509, its last block
 * ends at 500, with 8 px of space under it and 4 of padding, so 3 px are cut off. Marked once, and left alone since.
 */
function deafCard() {
	const p = page();
	const { box, last } = card(p, 500, [509]);
	box.top = 440;
	const holder = p.el('div', { ends: [FOOT], kids: [box], style: { paddingBottom: '4px' } });
	p.put(holder);
	const kept = p.kept();
	const look = (foot = FOOT) => relayFloors(p.ctx, foot, kept);
	assert.deepEqual(kept.list.map((one) => [one.box, one.under, one.room]), [[box, 12, 4]]);
	assert.deepEqual([look(), look()], [1, 0], 'marked, and it did not hear');
	return { ...p, box, last, holder, kept, look };
}

test('such a box is asked again once any one thing it is judged by reads otherwise, and is left alone again where it does not hear then either', () => {
	// paginate.js > WHAT THE LIST SAYS: "it is left alone while it reads as it did then (where its last piece stands and ends,
	// where its last block ends, the space and the edges: floorReads), and asked again once it reads otherwise"
	for (const [what, change, foot] of [
		['it stands on the next sheet, as far down', ({ box }) => { box.left = 759; }],
		['it starts further down: a line went over to the sheet before', ({ box }) => { box.top = 460; }],
		['it ends a px lower, cut by 2', ({ box }) => { box.ends = [510]; }],
		['its last block ends a px lower, cut by 4', ({ last }) => { last.ends = [501]; }],
		['the columns end further up', () => {}, FOOT - 10],
	]) {
		const at = deafCard();
		change(at);
		assert.deepEqual([at.look(foot), at.look(foot), at.look(foot)], [1, 0, 0], what);
		assert.equal(at.writes.length, 2, what);
	}
	// (and one of which nothing reads otherwise is not, whatever else of the page is another)
	const same = deafCard();
	Object.assign(same.last, { left: 40, top: 480 });
	same.holder.ends = [700];
	assert.deepEqual([same.look(), same.writes.length], [0, 1]);
});

test('so is one that comes back to the very place with another space under its last block, or other edges around it', () => {
	// the space drawn in by a px (8 to 7) while the card stood lower down, whole there: 600 + 7 + 4 = 611
	const space = deafCard();
	space.last.computed.marginBottom = '7px';
	space.last.ends = [600];
	space.box.ends = [611];
	assert.equal(space.look(), 0, 'nothing is cut where it stands');
	assert.equal(space.kept.list[0].under, 11, 'and the list was read again for it');
	space.last.ends = [500];
	space.box.ends = [509];
	assert.deepEqual([space.look(), space.look()], [1, 0], 'back where it did not hear, cut by 2 now and not by 3');
	// the holder's padding set to 20 while the card stood near the foot, where the holder leaves it no room: 1000 - 985 = 15
	const edges = deafCard();
	edges.holder.computed.paddingBottom = '20px';
	edges.last.ends = [976];
	edges.box.ends = [985];
	assert.equal(edges.look(), 0, 'it is cut where it should be');
	assert.equal(edges.kept.list[0].room, 20);
	edges.last.ends = [500];
	edges.box.ends = [509];
	assert.deepEqual([edges.look(), edges.look()], [1, 0]);
});

// THE CODE DOES NOT KEEP THIS. A box that did not hear is held against the space and the edges THE LIST has of it, and those are
// read again only for a box that passes that very comparison: with the space or an edge changed and nothing else, the text is the
// one it was, and the box is left alone (0 where 1 is due) until it stands elsewhere. The settle's last check stands for it.
test('and one whose space or edges alone are other ones, while it stands where it stood', {
	todo: 'paginate.js > relayFloors: a deaf box is compared by the space and the edges the list had, not by those it has now',
}, () => {
	const space = deafCard();
	space.last.computed.marginBottom = '10px'; // (whole it would end at 514 now: 5 px are cut off)
	const edges = deafCard();
	edges.holder.computed.paddingBottom = '20px';
	assert.deepEqual([space.look(), edges.look()], [1, 1]);
});

test('where a box stands is read to a hundredth of a px: what is left in the last figures of a layout\'s sums is no other place', () => {
	for (const [by, again] of [[0.004, 0], [0.02, 1], [-0.004, 0], [-0.02, 1]]) {
		const at = deafCard();
		at.box.top = 440 + by;
		assert.equal(at.look(), again, `${by} px further down`);
	}
});

test('one over two sheets is told by its last piece and by its last block\'s: what their pieces on the sheet before say is no other reading', () => {
	// (whole it ends at 292 + 8 + 4 = 304 on its second sheet, and it ends at 300 there)
	const p = page();
	const last = p.el('p', { ends: [FOOT, 292], style: { marginBottom: '8px' } });
	const box = p.el('div', { ends: [FOOT, 300], kids: [last], style: { paddingBottom: '4px' } });
	p.put(box);
	const kept = p.kept();
	const look = () => relayFloors(p.ctx, FOOT, kept);
	assert.deepEqual([look(), look()], [1, 0], 'marked, and it did not hear');
	last.ends = [FOOT - 20, 292];
	box.ends = [FOOT - 20, 300];
	assert.equal(look(), 0, 'both end 20 px further up on the first sheet');
	box.ends = [FOOT - 20, 301];
	assert.deepEqual([look(), look()], [1, 0], 'the box a px lower on the second');
	last.ends = [FOOT - 20, 293];
	assert.deepEqual([look(), look()], [1, 0], 'its last block a px lower there');
});

test('a box that did not hear and has left the page is not asked, wherever it says it stood; put back, it is asked where it stands then', () => {
	const at = deafCard();
	at.box.isConnected = false;
	at.box.ends = [508];
	assert.deepEqual([at.look(), at.writes.length], [0, 1]);
	at.box.isConnected = true;
	assert.deepEqual([at.look(), at.look(), at.writes.length], [1, 0, 2]);
});

test('a box that holds no space any more when it is read again is passed over from then on', () => {
	const p = page();
	const { box, last } = card(p, 500, [509]);
	p.put(box);
	const kept = p.kept();
	last.computed.marginBottom = '0px';
	assert.equal(relayFloors(p.ctx, FOOT, kept), 0);
	assert.deepEqual(kept.list, [null]);
	last.computed.marginBottom = '8px';
	assert.equal(relayFloors(p.ctx, FOOT, kept), 0, 'the list is read once for the columns\' life');
	assert.deepEqual(p.writes, []);
});

test('a look at boxes that stand whole, or that did not hear and stand as they stood, asks for no style: two reads of a box\'s place are all it costs', () => {
	const at = deafCard();
	at.asked();
	assert.deepEqual([at.look(), at.asked()], [0, 0], 'one that did not hear');
	const p = page();
	const { box } = card(p, 500, [512]);
	p.put(box);
	const kept = p.kept();
	assert.ok(p.asked() > 0, 'the list is made of styles');
	assert.deepEqual([relayFloors(p.ctx, FOOT, kept), p.asked()], [0, 0], 'one that stands whole');
});

test('a box that did not hear the mark and one that hears it stand side by side: each is judged by itself', () => {
	const p = page();
	const stays = card(p, 300, [309]);
	const hears = card(p, 500, [509], { fresh: [512] });
	p.put(stays.box, hears.box);
	const kept = p.kept();
	assert.equal(relayFloors(p.ctx, FOOT, kept), 2, 'both are marked at the first look');
	assert.equal(kept.deaf.has(stays.box), true);
	assert.equal(kept.deaf.has(hears.box), false, 'the one that got its space is no box that does not hear');
	assert.equal(relayFloors(p.ctx, FOOT, kept), 0);
});

test('a box in two pieces is judged by its last piece', () => {
	const p = page();
	const last = p.el('p', { ends: [292], style: { marginBottom: '8px' } });
	const box = p.el('div', { ends: [FOOT, 300], kids: [p.el('p', { ends: [FOOT, 250] }), last], style: { paddingBottom: '4px' }, fresh: [FOOT, 304] });
	p.put(box);
	assert.equal(relayFloors(p.ctx, FOOT, p.kept()), 1);
});

test('a box that holds lines of its own beside its blocks is marked by the inherited property', () => {
	const p = page();
	const last = p.el('p', { ends: [500], style: { marginBottom: '8px' } });
	const box = p.el('div', { ends: [509], kids: [p.words(), last], style: { paddingBottom: '4px' }, fresh: [512] });
	p.put(box);
	assert.equal(relayFloors(p.ctx, FOOT, p.kept()), 1);
	assert.deepEqual(p.writes, [['div', 'text-align-last', 'start', 'important']]);
});

test('a box that is gone from the page, or has no piece, is passed over', () => {
	const p = page();
	const gone = card(p, 500, [509]);
	const drawn = card(p, 700, []);
	p.put(gone.box, drawn.box);
	const kept = p.kept();
	gone.box.isConnected = false;
	assert.equal(relayFloors(p.ctx, FOOT, kept), 0);
	assert.deepEqual(p.writes, []);
});

test('a box near the foot by no more than its holders\' edges is left, cut or not: the settle\'s last check stands for it', () => {
	const p = page();
	const { box } = card(p, 980, [989]); // cut by 3, and 11 px over the foot
	const holder = p.el('div', { ends: [FOOT], kids: [box], style: { paddingBottom: '12px' } });
	p.put(holder);
	assert.equal(relayFloors(p.ctx, FOOT, p.kept()), 0);
});
