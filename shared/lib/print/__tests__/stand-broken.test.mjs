// The look back before columns that stayed up are read again (paginate.js > THE BREAK THE BROWSER KEEPS):
// which box is marked for layout, by which property, and that it is left as it was. No browser: a page of
// made-up nodes whose boxes say which columns they stand on (a column is 100 px wide here). One test asks the
// stylesheet too: what a box is to its rules while it is marked (cascade.mjs).
//
// HOW TO CHANGE IT
//   A new case of this kind gets a test here, on a page of made-up nodes like the ones below. A rule that is
//   changed on purpose has its test restated, with the reason in the test's own comment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { relayBroken } from '../measure/paginate.js';
import { said } from './cascade.mjs';
import { docsPage, fakeWindow, h } from './fakeDom.mjs';
import { letGo, notsOf, PARTIALS, rulesOf } from './printCss.mjs';

/** The stylesheet's partials. */
const STYLES = new URL('../../../css/print/', import.meta.url);

/** A made-up page. `el(name, cols, kids, style)`: an element whose boxes stand on `cols`; `text(cols)`: a text. */
function page() {
	const writes = []; // every property set on an element: [name, property, value, priority]
	const reads = { style: 0 };
	const link = (parent, kids) => {
		kids.forEach((kid, i) => {
			kid.parentNode = parent;
			kid.parentElement = parent.nodeType === 1 ? parent : null;
			kid.previousSibling = kids[i - 1] || null;
			kid.nextSibling = kids[i + 1] || null;
		});
		const els = kids.filter((kid) => kid.nodeType === 1);
		els.forEach((kid, i) => {
			kid.previousElementSibling = els[i - 1] || null;
			kid.nextElementSibling = els[i + 1] || null;
		});
		parent.firstChild = kids[0] || null;
		parent.lastChild = kids[kids.length - 1] || null;
		parent.lastElementChild = els[els.length - 1] || null;
	};
	const boxes = (cols) => cols.map((col) => ({ left: col * 100 + 10, top: 0, width: 80, height: 20 }));
	const el = (name, cols = [], kids = [], given = {}) => {
		const node = {
			nodeType: 1,
			name,
			isConnected: true,
			computed: { display: 'block', position: 'static', direction: 'ltr', breakInside: 'auto', maxHeight: 'none', textAlignLast: 'auto', ...given },
			attr: null, // the text of its style attribute; null: none
			getClientRects: () => boxes(cols),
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
				},
			},
		};
		link(node, kids);
		return node;
	};
	const text = (cols, value = 'words') => ({ nodeType: 3, nodeValue: value, isConnected: true, cols });
	const body = el('body', []);
	const doc = {
		body,
		createRange: () => {
			let of = null;
			return { selectNodeContents: (node) => (of = node), getClientRects: () => boxes(of.cols || []) };
		},
	};
	const win = {
		getComputedStyle: (node) => {
			reads.style += 1;
			return node.computed;
		},
	};
	const api = { colOfX: (x) => Math.floor(x / 100) };
	const since = (named = {}) => ({ boxes: new Set(named.boxes || []), texts: new Set(named.texts || []), after: new Set(named.after || []), alone: new Set(named.alone || []) });
	const put = (...kids) => link(body, kids);
	return { ctx: { doc, win }, api, el, text, put, since, writes, reads, body };
}

test('a paragraph broken over the edge before a picture that changed is marked, and left as it was', () => {
	const p = page();
	const lines = p.el('p', [3, 4], [p.text([3, 4])]);
	const img = p.el('img', [4]);
	const frame = p.el('div', [4], [img]);
	p.put(p.el('h2', [3]), lines, frame);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img], alone: [frame] })), 1);
	assert.deepEqual(p.writes, [['p', 'text-align-last', 'start', 'important']], 'a box that holds text: the inherited property, set to what it is not');
	assert.equal(lines.attr, null, 'its style attribute is gone again');
});

test('a style attribute the box had is put back letter for letter', () => {
	const p = page();
	const lines = p.el('p', [3, 4], [p.text([3, 4])]);
	lines.attr = 'color: red;  margin:0';
	const img = p.el('img', [4]);
	p.put(lines, img);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 1);
	assert.equal(lines.attr, 'color: red;  margin:0');
});

test('a box whose last line is set at the start already is set at the end, and a box with a greatest height of its own is marked by the inherited property', () => {
	const p = page();
	const lines = p.el('p', [3, 4], [p.text([3, 4])], { textAlignLast: 'start' });
	// (a height the box may not pass: lifted for the length of a layout, the box would stand otherwise in it)
	const list = p.el('ul', [5, 6], [p.el('li', [5]), p.el('li', [6])], { maxHeight: '480px' });
	const a = p.el('img', [4]);
	const b = p.el('img', [6]);
	p.put(lines, a, list, b);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [a, b] })), 2);
	assert.deepEqual(p.writes, [
		['p', 'text-align-last', 'end', 'important'],
		['ul', 'text-align-last', 'start', 'important'],
	]);
});

test('a box that holds boxes only, broken between two of them, is marked by a greatest height no box reaches', () => {
	const p = page();
	const list = p.el('ul', [3, 4], [p.el('li', [3]), p.el('li', [4])]);
	const img = p.el('img', [4]);
	p.put(list, img);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 1);
	assert.deepEqual(p.writes, [['ul', 'max-height', '16777216px', 'important']]);
	assert.equal(list.attr, null, 'and left as it was');
});

test('no mark is one that moves a box while it stands: the page may be laid out with it in force (paginate.js > THE MARK)', () => {
	// (what the mark once was: `break-inside: avoid` had a listing cut at a sheet's edge laid out whole on the next
	// sheet, and `direction` turns a line round; a greatest height no box reaches and the set of a last line move no box)
	const p = page();
	const lines = p.el('p', [1, 2], [p.text([1, 2])]);
	const list = p.el('ul', [3, 4], [p.el('li', [3]), p.el('li', [4])], { breakInside: 'avoid', direction: 'rtl' });
	const held = p.el('ol', [5, 6], [p.el('li', [5]), p.el('li', [6])], { maxHeight: '1200px' });
	const a = p.el('img', [2]);
	const b = p.el('img', [4]);
	const c = p.el('img', [6]);
	p.put(lines, a, list, b, held, c);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [a, b, c] })), 3);
	assert.deepEqual(p.writes.map(([, property]) => property).sort(), ['max-height', 'text-align-last', 'text-align-last']);
	for (const [, property, value] of p.writes) assert.ok(property === 'text-align-last' ? /^(start|end)$/.test(value) : Number.parseFloat(value) >= 16777216, `${property}: ${value}`);
});

test('to the stylesheet a marked box is the box it was, but for a plain block of the text itself, and that one stands in no box a container query asks about', () => {
	// paginate.js > THE MARK: "One kind of box does not keep its place under it: a plain block of the text with neither class nor
	// style has its space under it from a rule that asks for a block without a style attribute (css/print/_type.scss), and the
	// mark is one. Such a block is a child of the text itself and stands in no box a container query asks about, so nothing lays
	// the page out while it is marked."
	const p = page();
	const a = p.el('img', [2]);
	const b = p.el('img', [4]);
	p.put(p.el('p', [1, 2], [p.text([1, 2])]), a, p.el('ul', [3, 4], [p.el('li', [3]), p.el('li', [4])]), b);
	relayBroken(p.ctx, p.api, p.since({ boxes: [a, b] }));
	const marks = p.writes.map(([, property, value, priority]) => `${property}: ${value} !${priority};`);
	assert.deepEqual(marks, ['text-align-last: start !important;', 'max-height: 16777216px !important;']);

	const { doc, html, text } = docsPage(fakeWindow());
	html.setAttribute('data-pe', '');
	const words = () => h(doc, 'p', {}, 'Words.');
	const plain = () => h(doc, 'div', {}, words());
	const listing = h(doc, 'div', { class: 'language-py theme-code-block' }, h(doc, 'pre', {}, h(doc, 'code', {}, 'x = 1')));
	const own = plain();
	const item = h(doc, 'li', {}, plain());
	const quote = h(doc, 'blockquote', {}, plain());
	const more = h(doc, 'details', { open: '' }, h(doc, 'summary', {}, 'More'), plain());
	const others = [words(), h(doc, 'div', { class: 'card' }, words()), h(doc, 'div', { style: 'color: red' }, words()), h(doc, 'section', {}, words()), listing, quote, more];
	for (const box of [own, ...others, h(doc, 'ul', {}, item), words()]) text.appendChild(box);
	/** What the stylesheet says of the place of a box and of what follows it, line by line: the lines that are other ones under a mark. */
	const moved = (box, mark, properties) => {
		const placed = () => [box, box.nextElementSibling].filter(Boolean).flatMap((one) => properties.map((property) => `${one.localName} ${property}: ${said(one, property)}`));
		const before = placed();
		const was = box.getAttribute('style');
		box.setAttribute('style', `${was ? `${was}; ` : ''}${mark}`);
		const under = placed();
		if (was === null) box.removeAttribute('style');
		else box.setAttribute('style', was);
		return under.filter((line, at) => line !== before[at]);
	};
	for (const mark of marks) assert.deepEqual(moved(own, mark, ['margin-top', 'margin-bottom', 'padding-top', 'padding-bottom', 'break-inside', 'height']), ['div margin-bottom: null'], 'the space under it, and nothing else');
	for (const box of [...others, item, ...[item, quote, more].map((one) => one.children.at(-1))]) {
		assert.deepEqual(moved(box, marks[1], ['margin-top', 'margin-bottom']), [], `${box.localName} in ${box.parentElement.localName}`);
	}
	// (no rule for a box without a style attribute speaks of any other: each names a child of the text; and where a rule asks for
	// words in one, the marks do not hold them)
	const sheets = readdirSync(STYLES).map((file) => readFileSync(new URL(file, STYLES), 'utf8').replace(/\/\*[^]*?\*\//g, '')).join('\n');
	const without = PARTIALS.flatMap((file) => rulesOf(file)).flatMap(({ selector }) => notsOf(selector)).filter((one) => letGo(one).some((gone) => gone.includes('[style]'))).map(({ before }) => before);
	assert.ok(without.length > 0 && without.every((before) => / \.theme-doc-markdown > [\w-]+$/.test(before)), without.join('\n'));
	const worded = Array.from(sheets.matchAll(/\[style\W?=\s*(['"]?)(.*?)\1\]/g), ([, , asked]) => asked);
	assert.ok(worded.length > 0);
	assert.deepEqual(worded.filter((asked) => marks.some((mark) => mark.includes(asked))), []);
	// (a container: a listing is one, the text and what holds it are none)
	assert.equal(said(listing, 'container-type'), 'inline-size');
	for (let box = text; box; box = box.parentElement) assert.equal(said(box, 'container-type'), null, box.localName);
});

test('the style is read while the mark is in force: a change undone unread is none to the browser', () => {
	const p = page();
	const lines = p.el('p', [3, 4], [p.text([3, 4])]);
	const img = p.el('img', [4]);
	p.put(lines, img);
	const seen = []; // what the style attribute said at each read of a property of the box's style
	lines.computed = new Proxy(lines.computed, {
		get: (style, key) => {
			if (lines.attr !== null) seen.push(lines.attr);
			return style[key];
		},
	});
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 1);
	assert.ok(seen.length > 0, 'a property of the style is asked for between the change and its undoing');
	assert.match(seen[seen.length - 1], /text-align-last: start/);
	assert.equal(lines.attr, null);
});

// (Every question about a style comes before the first change and the styles are put back only after they
// have all been read: a question between two changes is one more layout of a page that holds lengths in
// container units, as every page with a fitted listing or formula does.)
test('all the boxes of one look are asked about first, changed together, and only then put back: the page is laid out once for them', () => {
	const p = page();
	const lines = p.el('p', [3, 4], [p.text([3, 4])]);
	const list = p.el('ul', [5, 6], [p.el('li', [5]), p.el('li', [6])]);
	const quote = p.el('blockquote', [7, 8], [p.el('p', [7]), p.el('p', [8])]);
	const images = [4, 6, 8].map((col) => p.el('img', [col]));
	p.put(lines, images[0], list, images[1], quote, images[2]);
	const events = [];
	const { getComputedStyle } = p.ctx.win;
	p.ctx.win.getComputedStyle = (node) => {
		events.push('ask');
		return getComputedStyle(node);
	};
	for (const el of [lines, list, quote]) {
		const { setProperty } = el.style;
		el.style.setProperty = (...given) => {
			events.push('change');
			setProperty(...given);
		};
		const { removeAttribute } = el;
		el.removeAttribute = (key) => {
			events.push('back');
			removeAttribute(key);
		};
	}
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: images })), 3);
	const order = events.slice(events.indexOf('change')).join(' ');
	assert.equal(order, 'change change change ask ask ask back back back');
	assert.deepEqual([lines.attr, list.attr, quote.attr], [null, null, null]);
});

test('the innermost box broken at the edge is the one marked', () => {
	const p = page();
	const inner = p.el('p', [3, 4], [p.text([3, 4])]);
	const list = p.el('ul', [2, 3, 4], [p.el('li', [2, 3]), p.el('li', [3, 4], [p.el('p', [3]), inner])]);
	const img = p.el('img', [4]);
	p.put(list, img);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 1);
	assert.deepEqual(p.writes, [['p', 'text-align-last', 'start', 'important']]);
	assert.equal(inner.attr, null);
});

test('the innermost box broken at the edge is found through boxes that only hold their children', () => {
	// (a card that keeps its answer in two boxes without a box of their own: the list in them is the one broken)
	const build = (display) => {
		const p = page();
		const list = p.el('ul', [2, 3], [p.el('li', [2]), p.el('li', [3])]);
		const card = p.el('article', [2, 3], [p.el('h3', [2]), p.el('div', [], [p.el('div', [], [p.el('p', [2]), list], { display })], { display })]);
		const img = p.el('img', [3]);
		p.put(card, img);
		assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 1);
		return p.writes;
	};
	assert.deepEqual(build('contents'), [['ul', 'max-height', '16777216px', 'important']]);
	// (a box that draws nothing, with something in it all the same, is no such box: what holds it answers, as before)
	assert.deepEqual(build('none'), [['article', 'max-height', '16777216px', 'important']]);
});

test('a line of a box that only holds its children, broken at the edge, has the box around it marked', () => {
	const p = page();
	const lines = p.el('p', [2, 3], [p.text([2, 3])]);
	const card = p.el('article', [2, 3], [p.el('div', [], [lines, p.el('span', [], [], { display: 'none' })], { display: 'contents' })]);
	const img = p.el('img', [3]);
	p.put(card, img);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 1);
	assert.deepEqual(p.writes, [['p', 'text-align-last', 'start', 'important']]);
});

test('a child set in the line that runs over the edge is marked itself', () => {
	const p = page();
	const strong = p.el('strong', [3, 4], [p.text([3, 4])], { display: 'inline' });
	const item = p.el('li', [3, 4], [strong, p.el('div', [4], [p.el('img', [4])])]);
	p.put(item);
	const img = item.lastChild.lastChild;
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 1);
	assert.deepEqual(p.writes, [['strong', 'text-align-last', 'start', 'important']]);
});

test('the text of the box that holds the node, broken before it, has that box marked', () => {
	const p = page();
	const frame = p.el('div', [4], [p.el('img', [4])]);
	const item = p.el('li', [3, 4], [p.text([3, 4]), frame]);
	p.put(item);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [frame.lastChild] })), 1);
	assert.deepEqual(p.writes, [['li', 'text-align-last', 'start', 'important']], 'the inherited property reaches the nameless box around the text');
});

test('an edge between two boxes: nothing is broken and nothing is written', () => {
	const p = page();
	const img = p.el('img', [4]);
	p.put(p.el('p', [2, 3], [p.text([2, 3])]), img);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 0);
	assert.deepEqual(p.writes, []);
});

test('what stands whole on the column of what follows is passed, back to the box that is broken', () => {
	const p = page();
	const lines = p.el('p', [3, 4], [p.text([3, 4])]);
	const img = p.el('img', [4]);
	p.put(lines, p.el('p', [4], [p.text([4])]), p.el('h3', [4]), p.text([], '\n  '), img);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 1);
	assert.deepEqual(p.writes, [['p', 'text-align-last', 'start', 'important']]);
	assert.equal(lines.attr, null);
});

test('a box out of the flow, one that draws nothing and one that only holds its children are no stop', () => {
	const p = page();
	const lines = p.el('p', [3, 4], [p.text([3, 4])]);
	const img = p.el('img', [4]);
	p.put(
		p.el('div', [], [lines], { display: 'contents' }),
		p.el('aside', [1], [], { position: 'absolute' }),
		p.el('span', [], [], { display: 'none' }),
		img,
	);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 1);
	assert.deepEqual(p.writes, [['p', 'text-align-last', 'start', 'important']]);
});

test('a box beside the node that begins on its column and runs on is passed; one that ends before it stops the look', () => {
	const p = page();
	const before = p.el('p', [2, 3], [p.text([2, 3])]);
	const img = p.el('img', [4]);
	const row = p.el('tr', [3, 4, 5], [p.el('td', [3]), p.el('td', [4, 5]), p.el('td', [4], [img])]);
	p.put(before, row);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 0, 'the first cell ends on the column before: an edge lies between');
	assert.deepEqual(p.writes, []);
});

test('a text that changed is looked back from like a box', () => {
	const p = page();
	const lines = p.el('p', [3, 4], [p.text([3, 4])]);
	const number = p.text([4], '12');
	const holder = p.el('span', [4], [number], { display: 'inline' });
	p.put(lines, p.el('p', [4], [p.text([4]), holder]));
	assert.equal(relayBroken(p.ctx, p.api, p.since({ texts: [number], alone: [holder] })), 1);
	assert.deepEqual(p.writes, [['p', 'text-align-last', 'start', 'important']]);
});

test('a node taken out of the page: the look starts from what followed it, or from the end of what held it', () => {
	const p = page();
	const lines = p.el('p', [3, 4], [p.text([3, 4])]);
	const gone = p.el('img', [4]);
	gone.isConnected = false;
	const after = p.el('p', [4], [p.text([4])]);
	p.put(lines, after);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [gone], after: [after], alone: [p.body] })), 1);
	assert.deepEqual(p.writes, [['p', 'text-align-last', 'start', 'important']]);

	const q = page();
	const last = q.el('p', [3, 4], [q.text([3, 4])]);
	const holder = q.el('div', [3, 4], [q.el('p', [3]), last]);
	const out = q.el('img', [4]);
	out.isConnected = false;
	q.put(holder);
	assert.equal(relayBroken(q.ctx, q.api, q.since({ boxes: [out], alone: [holder] })), 1);
	assert.deepEqual(q.writes, [['p', 'text-align-last', 'start', 'important']]);
});

test('two nodes with the same way back have it looked at once', () => {
	const p = page();
	const lines = p.el('p', [3, 4], [p.text([3, 4])]);
	const a = p.el('img', [4]);
	const b = p.el('img', [4]);
	const between = Array.from({ length: 20 }, () => p.el('p', [4]));
	p.put(lines, ...between, a, b);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [b, a] })), 1);
	assert.deepEqual(p.writes, [['p', 'text-align-last', 'start', 'important']]);
	assert.ok(p.reads.style < 40, `the twenty boxes between are asked about once, not twice (${p.reads.style} style reads)`);
});

test('a look back that finds no answer says so, and nothing is written', () => {
	const p = page();
	const img = p.el('img', [4]);
	p.put(p.el('p', [3, 4], [p.text([3, 4])]), ...Array.from({ length: 120 }, () => p.el('p', [4])), img);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), null);
	assert.deepEqual(p.writes, []);
});

test('the first thing of the page, and a node with no box, are no trouble', () => {
	const p = page();
	const img = p.el('img', [1]);
	p.put(img);
	assert.equal(relayBroken(p.ctx, p.api, p.since({ boxes: [img] })), 0);

	const q = page();
	const lines = q.el('p', [3, 4], [q.text([3, 4])]);
	const hidden = q.el('img', []);
	q.put(lines, hidden);
	assert.equal(relayBroken(q.ctx, q.api, q.since({ boxes: [hidden] })), 1, 'what follows it starts where the box before it ends');
	assert.deepEqual(q.writes, [['p', 'text-align-last', 'start', 'important']]);
});
