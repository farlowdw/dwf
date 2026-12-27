/**
 * siteBoxes.test.mjs: the boxes of a site's own components (../measure/siteBoxes.js) and their judging
 * (../measure/boxes.js) on a fake page whose styles and sizes this file sets by hand: what draws a box and what
 * does not, the parts of a card and the marks each gets, what is left alone, one reading of the page before
 * the first mark, the log by kind, the page given back to the letter; and that the stylesheet has a rule for every
 * mark. What the marks do to a sheet's foot is proven in a real browser. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new part or limit is a case here with the smallest box that shows it. piece() makes an element with its style
 *   and its size; a height that is not given is the sum of the children's with the padding and the border.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { keepWhole } from '../measure/boxes.js';
import { heightOf, outlineOf, readSite, SITE, usedColumns, writeSite } from '../measure/siteBoxes.js';
import { said as winning, spaceOf } from './cascade.mjs';
import { docsPage, fakeWindow, h, pageText } from './fakeDom.mjs';
import { formsView } from './formsPage.mjs';
import { letGo, notsOf, rulesOf, said } from './printCss.mjs';

const WHITE = Object.freeze({ r: 255, g: 255, b: 255, a: 1 });
const CLEAR = 'rgba(0, 0, 0, 0)';
const LINE = 'rgb(200, 206, 214)';
const ACROSS = 660;

/** The display of a tag where the test gives none. */
const DISPLAY = { span: 'inline', a: 'inline', b: 'inline', button: 'inline-block', li: 'list-item' };

/** A computed style in full: `edge` is every border's width, `pad` the four paddings. */
function styleOf(tag, { edge = 0, sides = null, pad = [0, 0, 0, 0], fill = CLEAR, margin = 0, ...rest } = {}) {
	const [top, right, bottom, left] = sides || [edge, edge, edge, edge];
	const line = (wide) => ({ Width: `${wide}px`, Style: wide > 0 ? 'solid' : 'none', Color: LINE });
	const out = {
		display: DISPLAY[tag] || 'block',
		position: 'static',
		backgroundColor: fill,
		backgroundImage: 'none',
		boxShadow: 'none',
		marginTop: '0px',
		marginBottom: `${margin}px`,
		columnCount: 'auto',
		columnWidth: 'auto',
		columnGap: 'normal',
		fontSize: '13px',
		listStyleType: 'disc',
		getPropertyValue: () => '',
	};
	for (const [side, wide] of Object.entries({ Top: top, Right: right, Bottom: bottom, Left: left })) for (const [key, value] of Object.entries(line(wide))) out[`border${side}${key}`] = value;
	['Top', 'Right', 'Bottom', 'Left'].forEach((side, at) => {
		out[`padding${side}`] = `${pad[at]}px`;
	});
	return { ...out, ...rest };
}

/**
 * A page of blocks: build(piece) gives the blocks, piece(tag, class, look, ...children) one element with its look
 * (styleOf's words, `tall` and `wide` its size in px). `asked`: the elements whose style was read, in order.
 */
function boxPage(build) {
	const styles = new Map();
	const view = formsView({ styles, build: (doc) => build((tag, className, look = {}, ...children) => {
		const { tall, wide = ACROSS, ...style } = look;
		const element = h(doc, tag, className ? { class: className } : {}, ...children);
		styles.set(element, styleOf(tag, style));
		const pad = style.pad || [0, 0, 0, 0];
		const kids = children.filter((child) => typeof child !== 'string');
		const height = tall === undefined ? kids.reduce((sum, kid) => sum + kid.offsetHeight, 0) + pad[0] + pad[2] + 2 * (style.edge || 0) : tall;
		Object.assign(element, { offsetHeight: height, offsetWidth: wide, clientWidth: wide });
		element.getBoundingClientRect = () => ({ height, width: wide, left: 0, top: 0, bottom: height });
		return element;
	}) });
	const asked = [];
	view.win.getComputedStyle = (element) => {
		asked.push(element);
		if (element.style.getPropertyValue('display') === 'none') return { ...styleOf(element.localName), display: 'none', color: 'rgb(255, 255, 255)', marginLeft: /pushed/.test(element.className) ? 'auto' : '0px' };
		return styles.get(element) || styleOf(element.localName);
	};
	// (what an element holds: its children under each other, from its upper padding on)
	view.doc.createRange = () => {
		let bottom = 0;
		return {
			selectNodeContents(element) {
				const { paddingTop, borderTopWidth } = styles.get(element);
				bottom = Array.from(element.children).reduce((sum, child) => sum + child.offsetHeight, Number.parseFloat(paddingTop) + Number.parseFloat(borderTopWidth));
			},
			getBoundingClientRect: () => ({ bottom }),
		};
	};
	// (the page's own blocks, around those a test builds, take no room)
	for (const element of view.text.querySelectorAll('*')) if (!element.getBoundingClientRect) element.getBoundingClientRect = () => ({ height: 0, width: 0, left: 0, top: 0, bottom: 0 });
	view.text.offsetWidth = ACROSS;
	view.text.getBoundingClientRect = () => ({ width: ACROSS, height: 5000, left: 0, top: 0 });
	return { ...view, asked, styles };
}

/** The marks of this file's own on the page: { class of the element: 'mark=value mark' }. */
function marksOn(view) {
	const names = Object.values(SITE).filter((name) => name.startsWith('data-'));
	const out = {};
	for (const element of view.text.querySelectorAll('*')) {
		const own = names.filter((name) => element.hasAttribute(name)).map((name) => `${name.replace('data-pe-', '')}${element.getAttribute(name) ? `=${element.getAttribute(name)}` : ''}`);
		if (own.length) out[element.className || element.localName] = own.join(' ');
	}
	return out;
}

/** A card as a deck draws one: a label bar, the answer in a wrapper that only wraps, and with `tags` the closing row. */
function card(piece, { tags = false, blocks = null, tall = undefined } = {}) {
	const body = piece('div', 'body', { pad: [2, 0, 0, 0] }, ...(blocks || [piece('p', 'first', { tall: 20, margin: 12 }, 'Alpha beta.'), piece('p', 'last', { tall: 20, margin: 12 }, 'Gamma.')]));
	const wrap = piece('div', 'collapse', {}, piece('div', 'flexed', { display: 'flex' }, piece('div', 'item', {}, body)));
	const bar = piece('div', 'bar', { display: 'flex', tall: 36 }, piece('span', 'label', {}, 'Label'), piece('button', 'toggle', { tall: 20 }, 'Hide every answer of this deck, on this page and on all the others of the same kind there are'));
	const row = tags ? [piece('footer', 'row', { display: 'flex', tall: 50, pad: [12, 0, 0, 0], sides: [1, 0, 0, 0] }, piece('ul', 'tags pushed', { display: 'flex', tall: 24, listStyleType: 'none' }, piece('li', '', {}, 'Tag')))] : [];
	return piece('article', 'card', { edge: 1, pad: [12, 20, 16, 20], tall }, bar, wrap, ...row);
}

/** Reads the page and marks it. */
function run(view, isKnown = () => false) {
	const ctx = view.contextFor({});
	const plan = readSite(ctx, ACROSS, isKnown);
	return { ctx, plan, counts: writeSite(ctx, plan) };
}

test('what draws a box: a frame, a bar at one side, a tint that shows, a shadow; a rule above a section draws none', () => {
	const drawn = (look, ground = WHITE) => outlineOf(styleOf('div', look), ground).drawn;
	assert.equal(drawn({ edge: 1 }), 'frame');
	assert.equal(drawn({ sides: [1, 0, 1, 0] }), 'frame', 'a line above and one below');
	assert.equal(drawn({ sides: [0, 0, 0, 3] }), 'bar');
	assert.equal(drawn({ sides: [0, 0, 0, 1] }), null, 'a hairline at one side parts two columns');
	assert.equal(drawn({ sides: [1, 0, 0, 0] }), null, 'a rule above a section');
	assert.equal(drawn({ fill: 'rgb(243, 245, 247)' }), 'tint');
	assert.equal(drawn({ fill: 'rgb(255, 255, 255)' }), null, 'white on the white sheet');
	assert.equal(drawn({ fill: 'rgb(255, 255, 255)' }, { r: 230, g: 236, b: 242, a: 1 }), 'tint', 'white on a tint');
	assert.equal(drawn({ boxShadow: 'rgba(0, 0, 0, 0.2) 0px 2px 6px 0px' }), 'shadow');
	assert.equal(drawn({ boxShadow: 'rgba(0, 0, 0, 0) 0px 0px 0px 0px' }), null, 'a shadow that is switched off');
	assert.equal(drawn({ edge: 1, boxShadow: 'rgb(0, 0, 0) 0px 2px 6px 0px' }), 'frame', 'the frame is what a reader sees on paper');
	assert.equal(drawn({ backgroundImage: 'linear-gradient(red, blue)' }), 'tint');
	assert.equal(drawn({}), null);
});

test('usedColumns: how many columns a set has room for', () => {
	const columns = (columnCount, columnWidth, columnGap, width) => usedColumns({ columnCount, columnWidth, columnGap, fontSize: '13px' }, width);
	assert.equal(columns('1', '200px', '24px', 660), 1);
	assert.equal(columns('auto', '200px', '24px', 660), 3);
	assert.equal(columns('2', '200px', '24px', 660), 2);
	assert.equal(columns('3', '400px', '24px', 660), 1, 'three asked for, one fits');
	assert.equal(columns('2', 'auto', 'normal', 660), 2);
	assert.equal(columns('auto', 'auto', 'normal', 660), 0, 'no columns at all');
});

test('a card: its label announces what follows, its wrapper is a plain block, its last block carries the floor', () => {
	const view = boxPage((piece) => [card(piece)]);
	const before = pageText(view.doc);
	const { ctx, plan } = run(view);
	assert.deepEqual(plan.boxes.map(({ el, drawn }) => [el.className, drawn]), [['card', 'frame']]);
	assert.deepEqual(marksOn(view), {
		card: 'site-box=floor',
		bar: 'box-head',
		flexed: 'plain',
		first: 'box-head=first',
		last: 'box-end=line',
	});
	const last = view.text.querySelector('.last');
	assert.equal(last.style.getPropertyValue(SITE.floorProperty), '12px', 'the 16 px of padding: 4 stay, 12 are its margin');
	// (bar 36, padding 2, two paragraphs of 20, the card's paddings 12 and 16, two borders)
	assert.equal(Math.round(plan.boxes[0].share * ACROSS), 108 - 12, 'judged without the 12 px of margin the last block had: they are no longer there');
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a box is judged by the height it will have: what its marks take away of it, and of a box inside it, is not counted', () => {
	const view = boxPage((piece) => {
		const words = (name) => piece('p', name, { tall: 80, margin: 12 }, 'Words.');
		const row = (look) => piece('footer', 'row', { display: 'flex', tall: 50, marginTop: '14px' }, piece('ul', 'tags', { display: 'flex', tall: 24, margin: 12, ...look }, piece('li', '', { margin: 3 }, 'Tag')));
		const wrapped = (...blocks) => piece('div', '', { display: 'flex' }, piece('div', '', {}, ...blocks));
		const box = (name, ...blocks) => piece('div', name, { edge: 1, pad: [8, 8, 16, 8], tall: 300 }, ...blocks);
		return [
			box('tagged', wrapped(words('')), row({ listStyleType: 'none' })),
			box('plainly', words(''), row({ listStyleType: 'none' })),
			box('listed', wrapped(words('')), piece('footer', 'close', { tall: 50 }, piece('ul', '', { tall: 24, margin: 12 }, piece('li', '', { margin: 3 }, 'A thing')))),
			box('asking', piece('div', 'question', { fill: 'rgb(243, 245, 247)', pad: [12, 16, 24, 16], tall: 90 }, words('')), words('')),
		];
	});
	const { plan } = run(view);
	const heights = Object.fromEntries(plan.boxes.map(({ el, share }) => [el.className, Math.round(share * ACROSS)]));
	assert.deepEqual(heights, {
		tagged: 300 - 15 - 12, // the list's margin and its item's; the space under the words falls into the row's
		plainly: 300 - 15, // no wrapper kept the two apart
		listed: 300, // a list with markers is a list; no space above its footer
		asking: 300 - 12 - 12, // its own last block's margin, and the question's
		question: 90 - 12,
	});
});

test('a box in a row is as high as what it holds, not as the row stretches it; one under another keeps its height', () => {
	const words = (piece) => piece('p', '', { tall: 40, margin: 10 }, 'Words.');
	const view = boxPage((piece) => [
		piece('div', 'pair', { display: 'grid', tall: 900 }, piece('div', 'beside', { edge: 1, pad: [8, 8, 8, 8], tall: 900 }, words(piece)), piece('div', 'column', { tall: 900, wide: 200 }, 'Videos.')),
		piece('div', 'alone', { edge: 1, pad: [8, 8, 8, 8], tall: 900 }, words(piece)),
	]);
	const { ctx } = run(view);
	assert.equal(heightOf(ctx, view.text.querySelector('.beside')), 1 + 8 + 40 + 10 + 8 + 1);
	assert.equal(heightOf(ctx, view.text.querySelector('.alone')), 900);
	const { boxes } = readSite(ctx, ACROSS, () => false);
	assert.deepEqual(boxes.map(({ el, share }) => [el.className, Math.round(share * ACROSS)]), [['beside', 68 - 10], ['alone', 900 - 10]], '(less the last block\'s margin, which the floor takes)');
});

test('a list that closes a box ends with its last item: neither that item nor its last block has a space of its own under it', () => {
	const view = boxPage((piece) => [piece('div', 'box', { edge: 1, pad: [8, 8, 16, 8] },
		piece('p', '', { tall: 60 }, 'Words.'),
		piece('ul', 'things', { tall: 90, margin: 12 }, piece('li', 'one', { margin: 3 }, 'Alpha.'), piece('li', 'two', { margin: 3 }, piece('p', 'before', { margin: 5 }, 'Beta.'), piece('p', 'after', { margin: 5 }, 'Gamma.'))))]);
	run(view);
	assert.deepEqual(marksOn(view), { box: 'site-box=floor', things: 'box-end', two: 'box-inner', after: 'box-inner' });
});

test('a last block of one line is found in its wrapper as a long one is, and the space under it is the same', () => {
	const view = boxPage((piece) => [card(piece, { blocks: [piece('p', 'only', { tall: 20, margin: 12 }, 'Alpha.')] })]);
	run(view);
	assert.deepEqual(marksOn(view), { card: 'site-box=floor', bar: 'box-head', flexed: 'plain', only: 'box-end=line' });
});

test('a card with a closing row: the row carries the floor, and nothing stands between it and the blocks', () => {
	const view = boxPage((piece) => [card(piece, { tags: true })]);
	const before = pageText(view.doc);
	const { ctx } = run(view);
	assert.deepEqual(marksOn(view), {
		card: 'site-box=floor',
		bar: 'box-head',
		collapse: 'plain=through',
		flexed: 'plain=through',
		item: 'plain=through',
		body: 'plain=through',
		first: 'box-head=first',
		row: 'box-row box-end',
		'tags pushed': 'box-list=end',
	});
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a label whose bar keeps room for a control is told, where the control is not on paper, and the box judged without it', () => {
	const page = (look = {}, asked = false) => boxPage((piece) => [piece('div', 'box', { edge: 1, pad: [8, 8, 8, 8], tall: 200 },
		...(asked ? [piece('p', 'asked', { tall: 60 }, 'A question.')] : []),
		piece('div', 'bar', { display: 'flex', tall: 40, pad: [2, 0, 2, 0], ...look }, piece('span', 'label', { display: 'block', tall: 18 }, 'Answer'), piece('button', 'control', { display: 'block', tall: 31 }, 'Hide')),
		piece('p', 'words', { tall: 140 }, 'Words.'))]);
	const heightOn = (view) => Math.round(run(view).plan.boxes[0].share * ACROSS);
	const printed = page();
	assert.equal(heightOn(printed), 200, 'the control is printed too, and has 36 px of room for its 31');
	assert.equal(marksOn(printed).bar, 'box-head site-columns');
	const rule = { type: 1, selectorText: '.control', style: { getPropertyValue: (name) => (name === 'display' ? 'none' : '') } };
	const without = (look, asked) => {
		const view = page(look, asked);
		view.doc.styleSheets = [{ cssRules: [{ type: 4, media: { mediaText: 'print' }, cssRules: [rule] }] }];
		view.win.matchMedia = () => ({ matches: false });
		return view;
	};
	const view = without({});
	assert.equal(heightOn(view), 200 - 18 + 5, 'only the label is: 36 px for 18, and 5 stay under it');
	assert.equal(marksOn(view).bar, 'box-head=label');
	const under = without({}, true);
	assert.equal(heightOn(under), 200 - 18 + 5 + 5, 'under another block of the box 5 stand over it too');
	assert.equal(marksOn(under).bar, 'box-head=label');
	const strip = without({ fill: 'rgb(230, 234, 240)' });
	assert.equal(heightOn(strip), 200, 'a tinted strip keeps the height it was drawn with');
	assert.equal(marksOn(strip).bar, 'box-head');
});

test('a list of two or three items right before the closing row may be parted; a longer one, and one with no row after it, keeps its own rule', () => {
	for (const [count, tags, mark] of [[2, true, 'box-loose'], [3, true, 'box-loose'], [4, true, undefined], [2, false, 'box-end']]) {
		const view = boxPage((piece) => {
			const items = Array.from({ length: count }, (_, at) => piece('li', `item-${at}`, { tall: 40 }, 'Words.'));
			return [card(piece, { tags, blocks: [piece('p', 'lead', { tall: 60, margin: 12 }, 'Words:'), piece('ul', 'things', { margin: 12 }, ...items)] })];
		});
		run(view);
		assert.equal(marksOn(view).things, mark, `${count} items, ${tags ? 'a row' : 'no row'} after them`);
	}
});

test('a short footer closes a card with a paragraph in it too; a strip that holds one is a part like any other', () => {
	for (const [tag, marks] of [['footer', 'box-row box-end'], ['div', 'box-end']]) {
		const view = boxPage((piece) => [piece('article', 'card', { edge: 1, pad: [12, 20, 16, 20] },
			piece('p', 'answer', { tall: 100, margin: 12 }, 'Alpha beta.'),
			piece(tag, 'close', { display: 'flex', tall: 46 }, piece('div', 'source', { tall: 33, wide: 400 }, piece('p', '', { tall: 21, margin: 12 }, 'A made-up book.')), piece('div', 'day', { tall: 21, wide: 100 }, 'A day')))]);
		run(view);
		assert.equal(marksOn(view).close, marks, tag);
	}
});

test('a container that carries something keeps its box: a link\'s end, words of its own, a margin, a padding', () => {
	for (const [change, message] of [
		[(body, styles, doc) => {
			body.setAttribute('id', 'the part');
			body.parentElement.setAttribute('id', 'no-link-leads-here');
			doc.body.appendChild(h(doc, 'a', { href: '/docs/sample#the%20part' }, 'there'));
		}, 'a link leads to it'],
		[(body, styles) => styles.set(body, styleOf('div', { pad: [10, 0, 0, 0] })), 'a padding above'],
		[(body, styles) => styles.set(body, styleOf('div', { position: 'relative' })), 'what is placed in it'],
		[(body, styles, doc) => body.appendChild(doc.createTextNode('Words of its own.')), 'words of its own'],
	]) {
		const view = boxPage((piece) => [card(piece, { tags: true })]);
		change(view.text.querySelector('.body'), view.styles, view.doc);
		run(view);
		const marks = marksOn(view);
		assert.equal(marks.body, undefined, message);
		assert.equal(marks.item, 'plain=through', message);
	}
});

test('what the site leaves out on paper is no last block, no wrapper and no box; what it prints is, a row of buttons too', () => {
	const page = () => boxPage((piece) => [
		piece('div', 'index', { edge: 1, pad: [8, 16, 8, 16] },
			piece('div', 'summary', { display: 'flex', tall: 44 }, piece('span', '', {}, '12 things')),
			piece('nav', 'list', { tall: 300, sides: [1, 0, 0, 0] }, piece('ol', 'entries', { tall: 290, columnCount: '1', columnWidth: '200px', columnGap: '24px' }, piece('li', 'entry', { tall: 290 }, 'One'))),
			piece('div', 'fold', { display: 'flex', tall: 30 }, piece('button', '', { tall: 20 }, 'Show all'))),
		piece('div', 'bench', { display: 'flex', tall: 200 }, piece('div', '', { tall: 200 }, 'Words.')),
		piece('div', 'tool', { edge: 1, tall: 100 }, 'Words.'),
	]);
	const printed = page();
	run(printed);
	assert.deepEqual(marksOn(printed), { index: 'site-box=floor', summary: 'box-head', entries: 'one-column', fold: 'box-row box-end', bench: 'plain', tool: 'site-box' });

	const view = page();
	const hide = (selectorText, value = 'none') => ({ type: 1, selectorText, style: { getPropertyValue: (name) => (name === 'display' ? value : '') } });
	const media = (mediaText, ...cssRules) => ({ type: 4, media: { mediaText }, cssRules });
	view.doc.styleSheets = [{ cssRules: [media('print', hide('.fold, .bench'), hide('.tool'), hide('.entries', 'block'), hide('&:is(')), media('screen', hide('.index')), hide('.summary')] }];
	view.win.matchMedia = (query) => ({ matches: query === 'screen' });
	const { plan } = run(view);
	assert.deepEqual(plan.boxes.map(({ el, share }) => [el.className, Math.round(share * ACROSS)]), [['index', 392 - 30]], 'judged without what is not printed');
	assert.deepEqual(marksOn(view), { index: 'site-box=floor', summary: 'box-head', entries: 'box-end one-column' }, 'a rule above the list changes nothing at its foot: the list itself carries the floor');
});

test('the first lines of a box stay with what follows them, up to two lines and a half, under a label up to one; a last block of one line is told, unless it opens the box too', () => {
	const view = boxPage((piece) => {
		const box = (name, ...blocks) => piece('div', name, { edge: 1, pad: [8, 8, 8, 8] }, ...blocks);
		const words = (name, tall) => piece('p', name, { tall, margin: 12 }, 'Words.');
		const bar = (name) => piece('div', name, { display: 'flex', tall: 36 }, piece('span', '', {}, 'Answer'));
		return [
			box('lines', words('one', 20), words('two', 20), words('three', 100)),
			box('long', words('paragraph', 60), words('after', 20)),
			box('single', words('only', 20)),
			box('pictured', words('lead', 20), piece('div', 'picture', { tall: 400 })),
			box('listed', piece('ul', 'items', { tall: 80 }, piece('li', 'item', { tall: 80 }, 'Words.')), words('close', 100)),
			box('asking', piece('div', 'question', { fill: 'rgb(243, 245, 247)', pad: [12, 16, 24, 16] }, words('asked', 20)), bar('bar'), words('answer', 100)),
			box('named', bar('name'), words('pair', 40), words('rest', 100)),
			box('titled', bar('title'), words('line', 20), words('others', 100)),
			box('nameless', words('couple', 40), words('remainder', 100)),
		];
	});
	run(view);
	assert.deepEqual(marksOn(view), {
		lines: 'site-box=floor', one: 'box-head=first', two: 'box-head=first', three: 'box-end',
		long: 'site-box=floor', after: 'box-end=line',
		single: 'site-box=floor', only: 'box-end',
		pictured: 'site-box=floor', lead: 'box-head=first', picture: 'box-end',
		listed: 'site-box=floor', close: 'box-end',
		asking: 'site-box=floor', question: 'site-box=floor box-head=first', asked: 'box-end', bar: 'box-head', answer: 'box-end',
		named: 'site-box=floor', name: 'box-head', rest: 'box-end',
		titled: 'site-box=floor', title: 'box-head', line: 'box-head=first', others: 'box-end',
		nameless: 'site-box=floor', couple: 'box-head=first', remainder: 'box-end',
	}, 'a box of one line at the top is the first line too, and a box all the same');
});

test('the line that opens a box stays with it: what stands right under the control asks for it, and nothing else does', () => {
	const view = boxPage((piece) => {
		const opener = (name) => {
			const made = piece('span', name, {}, 'Answer');
			made.setAttribute('aria-expanded', 'true');
			return made;
		};
		const boxed = (name) => piece('div', `${name}-panel`, { display: 'grid', tall: 80 }, piece('div', `${name}-clip`, { tall: 80 }, piece('div', name, { edge: 1, pad: [2, 8, 2, 8], tall: 80 }, piece('p', '', { tall: 60, margin: 12 }, 'Words.'))));
		return [
			piece('div', 'asked', {}, opener('trigger'), ' ', piece('span', 'gone', { display: 'none' }, 'Not shown.'), boxed('shown')),
			piece('div', 'headed', {}, piece('h3', 'title', { tall: 24 }, opener('fold')), boxed('folded')),
			piece('div', 'told', {}, opener('early'), 'and more words', boxed('later')),
			piece('div', 'plain', {}, piece('p', 'words', { tall: 20 }, 'Words.'), boxed('free')),
		];
	});
	run(view);
	const marks = marksOn(view);
	assert.deepEqual(Object.keys(marks).filter((name) => marks[name].includes('box-under')), ['shown-panel', 'folded-panel']);
});

test('a kind known by name is not found here, but its first lines stay with what follows them too', () => {
	const words = (piece, name, tall) => piece('p', name, { tall, margin: 12 }, 'Words.');
	const view = boxPage((piece) => [
		piece('blockquote', '', { sides: [0, 0, 0, 3] }, words(piece, 'one', 20), words(piece, 'two', 200)),
		piece('div', 'note', { fill: 'rgb(243, 245, 247)' }, piece('div', 'heading', { tall: 14 }, 'Note'), piece('div', 'content', {}, words(piece, 'title', 20), words(piece, 'said', 200))),
	]);
	const { plan } = run(view, (element) => element.matches('blockquote, .note'));
	assert.deepEqual(plan.boxes, []);
	assert.deepEqual(marksOn(view), { one: 'box-head=first', heading: 'box-head=first', title: 'box-head=first' });
});

test('the names of a set\'s tabs over a panel are that box\'s label: two lines of the panel stay with them, a block of its own kind asks for itself', () => {
	const words = (piece, name, tall) => piece('p', name, { tall, margin: 12 }, 'Words.');
	const panel = (piece, name, ...blocks) => piece('div', `panel ${name}`, { sides: [0, 0, 0, 2], pad: [0, 0, 0, 13] }, piece('div', `pe-tabs-strip ${name}`, { display: 'flex', tall: 19 }, 'One Two'), ...blocks);
	const view = boxPage((piece) => [
		panel(piece, 'lines', words(piece, 'one', 20), words(piece, 'rest', 200)),
		panel(piece, 'pair', words(piece, 'two', 40), words(piece, 'more', 200)),
		panel(piece, 'listing', piece('pre', 'code', { tall: 300 }, 'x')),
		panel(piece, 'bare', 'Bare words, in no paragraph.'),
	]);
	const { plan } = run(view, (element) => element.matches('.panel'));
	assert.deepEqual(plan.boxes, []);
	const heads = Object.fromEntries(Object.entries(marksOn(view)).map(([name, marks]) => [name.replace('pe-tabs-strip', 'strip'), marks.split(' ').find((mark) => mark.startsWith('box-head'))]));
	assert.deepEqual(heads, { 'strip lines': 'box-head', one: 'box-head=first', 'strip pair': 'box-head', 'strip listing': 'box-head', 'strip bare': 'box-head' });
});

test('a tinted block inside a card is a box of its own; a tinted title strip belongs to its box', () => {
	const view = boxPage((piece) => [
		piece('article', 'card', { edge: 1, pad: [12, 20, 16, 20] },
			piece('div', 'question', { fill: 'rgb(243, 245, 247)', pad: [12, 16, 12, 16], margin: 8 }, piece('p', 'asked', { tall: 60, margin: 12 }, 'Which?')),
			piece('div', 'answer', { tall: 200 }, 'Words.')),
		piece('div', 'window', { edge: 1 },
			piece('div', 'strip', { display: 'flex', tall: 40, fill: 'rgb(235, 237, 240)', pad: [8, 8, 8, 8] }, piece('span', '', {}, 'https://example.test')),
			piece('div', 'pane', { fill: 'rgb(250, 250, 250)', pad: [16, 16, 16, 16] }, piece('p', 'said', { tall: 100, margin: 12 }, 'Words.'))),
	]);
	const { plan } = run(view);
	assert.deepEqual(plan.boxes.map(({ el, drawn }) => `${el.className} ${drawn}`), ['card frame', 'question tint', 'window frame', 'pane tint']);
	assert.deepEqual(marksOn(view), {
		card: 'site-box=floor',
		question: 'site-box=floor',
		asked: 'box-end',
		answer: 'box-end',
		window: 'site-box',
		strip: 'box-head',
		pane: 'site-box=floor',
		said: 'box-end',
	});
});

test('a box without a padding of its own: the container inside it that has one gives the floor, if no colour sets it off', () => {
	const view = boxPage((piece) => [
		piece('div', 'window', { edge: 1 },
			piece('div', 'strip', { display: 'flex', tall: 40, fill: 'rgb(235, 237, 240)' }, piece('span', '', {}, 'https://example.test')),
			piece('div', 'pane', { fill: 'rgb(255, 255, 255)', pad: [16, 16, 16, 16] },
				piece('div', 'group', { margin: 12 }, piece('p', 'said', { tall: 100, margin: 12 }, 'Words.')))),
		piece('div', 'bare', { edge: 1 }, piece('p', 'flush', { tall: 100, margin: 12 }, 'Words.')),
	]);
	const { ctx } = run(view);
	assert.deepEqual(marksOn(view), {
		window: 'site-box',
		strip: 'box-head',
		pane: 'box-inner=floor',
		group: 'box-inner',
		said: 'box-end',
		bare: 'site-box',
	}, 'white on the white sheet is no box of its own; a box with no padding at all has no floor to move');
	assert.equal(view.text.querySelector('.said').style.getPropertyValue(SITE.floorProperty), '12px');
	ctx.ledger.restore();
});

test('a card that only its shadow drew is told, and a box that sets its parts side by side keeps its own way', () => {
	const view = boxPage((piece) => [piece('div', 'grid', { display: 'grid', tall: 210 },
		piece('div', 'tile', { display: 'flex', tall: 200, wide: 320, pad: [20, 20, 20, 20], boxShadow: 'rgba(0, 0, 0, 0.2) 0px 2px 6px 0px', fill: 'rgb(255, 255, 255)' }, piece('p', 'words', { tall: 60, margin: 12 }, 'Words.'), piece('div', 'more', { display: 'flex', tall: 30 }, 'More')),
		piece('div', 'other', { tall: 200, wide: 320 }, 'Words.'))]);
	run(view);
	assert.deepEqual(marksOn(view), { tile: 'site-box=shadow site-columns' });
});

test('a row of several parts at the head of a box is told: nothing in it may ask for the box to stay with the block before it', () => {
	const strip = (piece, name, ...parts) => piece('div', name, { display: 'flex', tall: 40 }, ...parts.map((part) => piece('div', part, { tall: 24 }, 'x')));
	const words = (piece) => piece('p', '', { tall: 60, margin: 12 }, 'Words.');
	const view = boxPage((piece) => [
		piece('div', 'window', { edge: 1 }, strip(piece, 'strip', 'dots', 'address', 'menu'), piece('div', 'pane', {}, words(piece), strip(piece, 'tools', 'one', 'two'))),
		piece('div', 'single', { edge: 1 }, strip(piece, 'title', 'name'), words(piece)),
		piece('details', 'known', {}, piece('summary', 'control', { display: 'flex', tall: 24 }, piece('div', 'sign', { tall: 24 }, '+'), piece('div', 'name', { tall: 24 }, 'More')), words(piece)),
		piece('div', 'stacked', { edge: 1, display: 'flex' }, piece('p', 'upper', { tall: 60 }, 'Words.'), piece('p', 'lower', { tall: 60 }, 'Words.')),
		piece('blockquote', '', {}, piece('div', 'pair', { display: 'grid', tall: 100 }, piece('div', 'left', { tall: 100 }, 'Left.'), piece('div', 'right', { tall: 100 }, strip(piece, 'deep', 'one', 'two'))), words(piece)),
	]);
	view.text.querySelector('.lower').getBoundingClientRect = () => ({ height: 60, width: ACROSS, left: 0, top: 60, bottom: 120 });
	run(view, (element) => element.matches('blockquote, details'));
	const rows = Object.entries(marksOn(view)).filter(([, marks]) => marks.includes('site-columns')).map(([name]) => name);
	assert.deepEqual(rows, ['strip', 'control', 'pair', 'deep'], '(a strip further down asks nothing of the box, one of a single part has none to ask, and parts that stand under each other are no row)');
});

test('what is no box of the site\'s: a kind known by name, the engine\'s own, what is left out, a listing, a chip, a small or a narrow thing', () => {
	const framed = { edge: 1, pad: [10, 10, 10, 10], tall: 100 };
	const view = boxPage((piece) => [
		piece('div', 'known', framed, piece('div', 'inside', framed, 'A box inside a known one.')),
		piece('div', 'pe-card', framed, 'Made by the engine.'),
		piece('div', 'theme-code-block', framed, 'code'),
		piece('p', 'para', framed, 'A paragraph with a frame.'),
		piece('div', 'chip', { ...framed, display: 'inline-flex' }, 'Chip'),
		piece('div', 'line', { ...framed, tall: 20 }, 'One line.'),
		piece('div', 'badge', { ...framed, wide: 60 }, 'Badge'),
		piece('div', 'hidden', { ...framed, display: 'none' }, 'Hidden.'),
		piece('div', 'afloat', { ...framed, position: 'absolute' }, 'Placed.'),
		piece('div', 'skipped', framed, 'Left out.'),
	]);
	view.text.querySelector('.skipped').setAttribute('data-pe-skip', '');
	const { plan } = run(view, (element) => element.matches('.known'));
	assert.deepEqual(plan.boxes.map(({ el }) => el.className), ['inside']);
});

test('a wrapper is a plain block only when its one item fills it; a row of several like it is no closing row', () => {
	const view = boxPage((piece) => [
		piece('div', 'filled', { display: 'grid', tall: 200 }, piece('div', 'item', { tall: 200 }, 'Words.')),
		piece('div', 'centred', { display: 'flex', tall: 200 }, piece('div', 'item', { tall: 200, wide: 300 }, 'Words.')),
		piece('div', 'pair', { display: 'flex', tall: 200 }, piece('div', 'item', { tall: 200 }, 'One.'), piece('div', 'item', { tall: 200 }, 'Two.')),
		piece('div', 'low', { display: 'flex', tall: 40 }, piece('div', 'item', { tall: 40 }, 'Words.')),
		piece('div', 'portrait', { display: 'flex', tall: 200 }, piece('img', 'face', { tall: 200 })),
		piece('div', 'table', { edge: 1 }, piece('div', 'cells', { display: 'flex', tall: 24 }, 'One'), piece('div', 'cells', { display: 'flex', tall: 24 }, 'Two'), piece('div', 'cells', { display: 'flex', tall: 24 }, 'Three')),
	]);
	run(view);
	assert.deepEqual(marksOn(view), { filled: 'plain', table: 'site-box', cells: 'box-head=first' }, '(its first rows are its first lines, like any others)');
});

test('a set of columns: with room for one it is none, with room for more it is told, the engine\'s own is left as it is', () => {
	const set = { tall: 200, columnCount: '2', columnWidth: '200px', columnGap: '24px' };
	const view = boxPage((piece) => [piece('ol', 'narrow', { ...set, wide: 300 }, piece('li', '', {}, 'One')), piece('ol', 'roomy', set, piece('li', '', {}, 'One')), piece('ul', 'engine', set, piece('li', '', {}, 'One'))]);
	view.text.querySelector('.engine').setAttribute('data-pe-cols', '2');
	run(view);
	assert.deepEqual(marksOn(view), { narrow: 'one-column', roomy: 'site-columns' });
});

test('the page is read before it is marked, each element\'s style once', () => {
	const view = boxPage((piece) => Array.from({ length: 6 }, (_, at) => card(piece, { tags: at % 2 === 0 })));
	const ctx = view.contextFor({});
	const text = view.text;
	view.asked.length = 0;
	let changes = 0;
	ctx.ledger.watch(() => {
		changes += 1;
	});
	const plan = readSite(ctx, ACROSS, () => false);
	const ofText = view.asked.filter((element) => text.contains(element));
	assert.equal(new Set(ofText).size, ofText.length, 'no element is asked for its style twice');
	assert.equal(marksOn(view).card, undefined, 'nothing is marked yet');
	const reads = view.asked.length;
	writeSite(ctx, plan);
	assert.equal(view.asked.length, reads, 'nothing is read while the marks are written');
	assert.ok(changes > 0);
	ctx.ledger.restore();
});

/** Runs the whole piece on a page: the context it ran with. */
function judge(view, options = {}) {
	const ctx = view.contextFor(options);
	// (the short pieces of running text are measure/keeps.js's, found by a selector the fake page cannot read)
	const all = view.text.querySelectorAll.bind(view.text);
	view.text.querySelectorAll = (selector) => (selector.startsWith(':is(p') ? [] : all(selector));
	keepWhole.apply(ctx);
	return ctx;
}

test('a listing taller than a sheet opens the places told as its head\'s; one that a sheet holds keeps them', () => {
	// (a Letter sheet's text area is 879 px of a column of 663: 875 px of this page's 660. fit/code.js has told the places.)
	const HOLDS = ['', '', 'head', 'head', 'head', null, 'soft', ''];
	// (`made`: the fake page has a listing of its own)
	const listing = (piece, tall) => piece('div', 'theme-code-block made', { tall }, ...HOLDS.map(() => piece('span', 'token-line', { tall: 14 }, 'x')));
	const view = boxPage((piece) => [listing(piece, 900), listing(piece, 870), listing(piece, 900), listing(piece, 200)]);
	const [over, under, plain, short] = view.text.querySelectorAll('.made');
	const mark = (block, holds) => Array.from(block.querySelectorAll('.token-line')).forEach((line, at) => {
		if (holds[at] !== null) line.setAttribute('data-pe-hold', holds[at]);
	});
	for (const block of [over, under, short]) mark(block, HOLDS);
	mark(plain, ['', '', '', '', '', null, 'soft', '']);
	const before = pageText(view.doc);
	const ctx = judge(view, { paper: 'letter' });
	const holds = (block) => Array.from(block.querySelectorAll('.token-line')).map((line) => line.getAttribute('data-pe-hold'));
	assert.deepEqual(holds(over), ['', '', null, null, null, null, 'soft', ''], 'taller than a sheet: it is cut wherever it stands, and may begin with three lines');
	assert.deepEqual(holds(under), HOLDS, 'a sheet holds it: it keeps its six, and may stand whole on the next sheet');
	assert.deepEqual(holds(plain), ['', '', '', '', '', null, 'soft', ''], 'no place told: nothing to open');
	assert.deepEqual([holds(short), short.hasAttribute('data-pe-short')], [HOLDS, true], 'a short one is held whole');
	const step = view.log.read().steps.find((entry) => entry.data && entry.data.piece === 'boxes');
	assert.deepEqual(step.data.marks.filter((entry) => entry.mark === 'data-pe-hold'), [{ el: ctx.log.el(over), mark: 'data-pe-hold', why: "1.364 of the column's width is over a sheet's 1.326: 3 places at its head opened" }]);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before, 'given back to the letter');

	// (the paper in force: an A4 sheet's text area is taller for its width)
	const a4 = boxPage((piece) => [listing(piece, 900)]);
	const [block] = a4.text.querySelectorAll('.made');
	mark(block, HOLDS);
	judge(a4, { paper: 'a4' });
	assert.deepEqual(holds(block), HOLDS, '900 px of 660 are no A4 sheet');
});

test('keepWhole judges the site\'s boxes with the kinds it knows by name, and logs them by kind', () => {
	const view = boxPage((piece) => [card(piece), card(piece, { tall: 700 }), piece('blockquote', 'said', { tall: 100 }, 'Words.')]);
	const before = pageText(view.doc);
	const ctx = judge(view);
	const [short, long] = view.text.querySelectorAll('.card');
	assert.deepEqual([short.hasAttribute('data-pe-whole'), short.hasAttribute('data-pe-tall')], [true, false]);
	assert.deepEqual([long.hasAttribute('data-pe-whole'), long.hasAttribute('data-pe-tall')], [false, true]);
	assert.equal(view.text.querySelector('.said').hasAttribute('data-pe-whole'), true);
	const step = view.log.read().steps.find((entry) => entry.data && entry.data.piece === 'site-boxes');
	assert.deepEqual(step.data.kinds, [{ kind: 'article.card', drawn: 'frame', whole: 1, tall: 1 }]);
	assert.equal(keepWhole.facts(ctx).site, 2);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a table may break from a quarter of a sheet on, any other box from a third', () => {
	const view = boxPage((piece) => [
		piece('table', 'low', { tall: 200 }),
		piece('table', 'high', { tall: 260 }),
		piece('blockquote', 'said', { tall: 260 }, 'Words.'),
		piece('div', 'framed', { edge: 1, tall: 260 }, 'Words.'),
		piece('div', 'long', { edge: 1, tall: 320 }, 'Words.'),
	]);
	judge(view);
	const whole = ['low', 'high', 'said', 'framed', 'long'].filter((name) => view.text.querySelector(`.${name}`).hasAttribute('data-pe-whole'));
	assert.deepEqual(whole, ['low', 'said', 'framed'], 'a sheet holds 875 px at this width');
});

test('of the edition\'s own figures a grid\'s is judged, a table with a card: a long one may break; a short one gets no mark, for nothing may let it break, not a hole either', () => {
	const view = boxPage((piece) => [
		piece('figure', 'pe-grid low', { tall: 270 }, piece('table', '', { tall: 160 })),
		piece('figure', 'pe-grid long', { tall: 420 }, piece('table', '', { tall: 310 })),
		piece('figure', 'pe-anim', { tall: 420 }, piece('img', '', { tall: 400 })),
	]);
	const figures = view.text.querySelectorAll('figure');
	for (const figure of figures) figure.setAttribute('data-pe-gen', '');
	judge(view);
	const markOf = (element) => ['data-pe-whole', 'data-pe-tall'].filter((name) => element.hasAttribute(name)).join(' ');
	assert.deepEqual(figures.map(markOf), ['', 'data-pe-tall', '']);
	const sheet = readFileSync(new URL('../../../css/print/_paper-forms.scss', import.meta.url), 'utf8');
	assert.match(sheet, /^html\[data-pe\] \.pe-grid \{[^}]*break-inside: avoid; \}$/m);
	assert.match(sheet, /^html\[data-pe\] \.pe-grid\[data-pe-tall\] \{ break-inside: auto; \}$/m);
	// A long one's card stands on no sheet without a row: no break before it, and nothing in it to break instead (a box in a line).
	assert.match(sheet, /^html\[data-pe\] \.pe-grid > table \{ break-after: avoid; \}$/m);
	assert.match(sheet, /^html\[data-pe\] \.pe-grid-foot \{ display: inline-block; width: 100%; vertical-align: top; \}$/m);
});

test('in a box held whole the first block in flow that is no first child is marked: what it asks would tie the box to the block before', () => {
	const view = boxPage((piece) => [
		// (a table's first row behind the columns the edition gave it)
		piece('table', 'columns', { tall: 200 }, piece('colgroup', 'widths', { tall: 0 }), piece('tr', 'row-one', { tall: 100 }), piece('tr', 'row-two', { tall: 100 })),
		// (behind what is off paper, and behind an absolute badge and a float: each time the next block is the first in flow)
		piece('blockquote', 'hidden-first', {}, piece('div', 'off', { display: 'none', tall: 0 }, 'Off.'), piece('p', 'after-off', { tall: 40 }, 'Alpha.'), piece('p', 'third', { tall: 40 }, 'Beta.')),
		piece('blockquote', 'badge-first', {}, piece('div', 'badge', { position: 'absolute', tall: 0 }, 'New.'), piece('div', 'floated', { float: 'left', tall: 0 }, 'Aside.'), piece('div', 'after-badge', {}, piece('p', 'inner-first', { tall: 40 }, 'Gamma.'))),
		// (the chain goes down through first blocks: here the second level has something off paper first)
		piece('blockquote', 'deep', {}, piece('div', 'outer', {}, piece('div', 'off-deep', { display: 'none', tall: 0 }, 'Off.'), piece('ul', 'after-deep', { tall: 60 }))),
		// (nothing to mark: a first child in flow; words first; an inline box first; a box that may break)
		piece('blockquote', 'plain', {}, piece('p', 'plain-first', { tall: 40 }, 'Delta.'), piece('p', 'plain-second', { tall: 40 }, 'Epsilon.')),
		piece('blockquote', 'words', { tall: 80 }, 'Words first.', piece('div', 'off-words', { display: 'none', tall: 0 }, 'Off.'), piece('p', 'after-words', { tall: 40 }, 'Zeta.')),
		piece('blockquote', 'inline', { tall: 80 }, piece('div', 'off-inline', { display: 'none', tall: 0 }, 'Off.'), piece('span', 'in-line', { tall: 20 }, 'Eta.'), piece('p', 'after-inline', { tall: 40 }, 'Theta.')),
		piece('blockquote', 'long', { tall: 700 }, piece('div', 'off-long', { display: 'none', tall: 0 }, 'Off.'), piece('p', 'after-long', { tall: 40 }, 'Iota.')),
	]);
	const before = pageText(view.doc);
	const ctx = judge(view);
	const marked = Array.from(view.text.querySelectorAll('[data-pe-foremost]')).map((element) => element.className);
	assert.deepEqual(marked, ['row-one', 'after-off', 'after-badge', 'after-deep']);
	const step = view.log.read().steps.find((entry) => entry.data && entry.data.piece === 'foremost');
	assert.deepEqual(step.data, { piece: 'foremost', 'data-pe-foremost': 4 });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
	// the stylesheet: the mark and a block behind a table's columns are let go by the rule that asks for no break before
	// (the one rule of the boxes' partial that every block of a whole box has: nested in the list of its blocks, so it opens with an &)
	const [asks, ...more] = rulesOf('_boxes.scss').filter((rule) => /^&:not\(/.test(rule.selector) && (said(rule, 'break-before') || {}).value === 'avoid');
	assert.ok(asks && !more.length);
	const [gone, ...others] = notsOf(asks.selector).map(letGo);
	assert.equal(others.length, 0);
	for (const one of [':first-child', '[data-pe-foremost]', 'colgroup + *']) assert.ok(gone.includes(one), `${one} is let go: ${gone.join(' | ')}`);
});

test('every mark has its rule in the stylesheet, and the stylesheet reads no other of this family', () => {
	const sheet = readFileSync(new URL('../../../css/print/_boxes.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	for (const name of Object.values(SITE)) assert.ok(sheet.includes(name), `no rule reads ${name}`);
	// (the engine's judging of a box, its first block in flow, its short listings, its own columns, and the frame of a box a sheet
	// cuts with blank under its last block: measure/breaks.js > boxEnds; and the reader's choice of where a main section begins, which
	// <html> carries: a main heading in a box begins no sheet)
	const known = new Set([...Object.values(SITE), 'data-pe-whole', 'data-pe-tall', 'data-pe-foremost', 'data-pe-short', 'data-pe-cols', 'data-pe-boxed', 'data-pe-box-look', 'data-pe-breaks', 'data-pe-after']);
	for (const name of sheet.match(/data-pe-[a-z-]+/g)) assert.ok(known.has(name), `${name} is not a mark of siteBoxes.js`);
});

/** What the stylesheet gives a main heading that stands after a paragraph: right in the text, or (`whole`) in a box that is kept whole. `sections`: each main section on a new sheet; `marks`: the heading's own. */
function mainHeading({ whole, sections, marks = {}, before = 'p' }) {
	const { doc, text } = docsPage(fakeWindow());
	doc.documentElement.setAttribute('data-pe', '');
	if (sections) doc.documentElement.setAttribute('data-pe-breaks', 'section');
	const box = whole ? text.appendChild(h(doc, 'div', { class: 'theme-admonition', 'data-pe-whole': '' })) : text;
	if (before) box.appendChild(h(doc, before, {}, 'One.'));
	const heading = box.appendChild(h(doc, 'h2', marks, 'Two'));
	box.appendChild(h(doc, 'p', {}, 'Three.'));
	return { over: spaceOf(heading, 'top'), breaks: winning(heading, 'break-before') };
}

test('a main heading in a box that is kept whole begins no sheet and keeps the margin over it, also where each main section begins a sheet', () => {
	// ("that rule takes a main heading's margin off, for it opens a sheet. This one opens none (a made note: 0 px over it, where
	//  a third-level heading beside it had 16)", _boxes.scss)
	const plain = mainHeading({ whole: false, sections: false });
	assert.ok(plain.over > 6, `over a main heading: ${plain.over}pt`);
	assert.deepEqual(mainHeading({ whole: false, sections: true }), { over: 0, breaks: 'page' }, 'right in the text it opens its sheet');
	for (const sections of [false, true]) assert.deepEqual(mainHeading({ whole: true, sections }), { over: plain.over, breaks: 'avoid' }, `in the box, ${sections ? 'each section on a new sheet' : 'sections as they fall'}`);
	for (const marks of [{ 'data-pe-num': '' }, { 'data-pe-top': '' }, { 'data-pe-before': 'bare', 'data-pe-bare': '' }]) {
		assert.deepEqual(mainHeading({ whole: true, sections: true, marks }), mainHeading({ whole: true, sections: false, marks }), JSON.stringify(marks));
	}
	// (the first thing in the box: the sheet begins with the box, and there is nothing over the heading in it)
	assert.deepEqual(mainHeading({ whole: true, sections: true, before: null }), { over: 0, breaks: 'page' });
});

test('a main heading right under one that has nothing under it closes up to it in such a box as well, with each main section on a new sheet too', () => {
	// ("Such headings one after another are set as that list: the entries close up", _headings.scss)
	const marks = { 'data-pe-after': 'bare' };
	const text = mainHeading({ whole: false, sections: true, marks, before: 'h2' });
	const loose = mainHeading({ whole: true, sections: false, marks, before: 'h2' });
	assert.equal(text.over, loose.over, 'as in the text');
	assert.equal(mainHeading({ whole: true, sections: true, marks, before: 'h2' }).over, loose.over);
});
