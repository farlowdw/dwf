/**
 * l3-land.test.mjs: a third look at the pieces that are turned to a landscape sheet (../measure/landscape.js and
 * css/print/_landscape.scss), at the shapes of page the tests before it do not have: a picture with a height or a
 * largest width of its own, one that a class of its page's gives its width, one under two labels; a page break that only
 * a print rule asks for; a table that something other than its rows and the caption right under them cuts; a piece the
 * page hides by the `hidden` attribute and shows on paper.
 * The common cases: landscape.test.mjs, landscapeCost.test.mjs, landscapeRoom.test.mjs, landscapePaper.test.mjs.
 * Run with `node --test shared/lib/print/__tests__/l3-land.test.mjs`.
 *
 * HOW IT WORKS
 *   drawnBox(picture, ...) reckons a turned picture's box as the browser does, from the rules of the two stylesheets that
 *   hold for it, its style and its attributes: the rules are read from the files, so that a cure in either place counts.
 *   turnedOn(blocks) lays a made-up text out by hand, upright sheets of 663 by 879 px and landscape sheets of 903 by 639,
 *   afresh for each measure, and gives what stands on each landscape sheet. A block: { name, make(doc), high } and, where it
 *   has them, { parts, foot }, what it is cut between, each { el, high, over, held }: `held`, to the next one; { asks: { screen,
 *   print } }, the breaks it asks for as the screen has it and in the print rules; { wide }, how wide a class of the page's has a
 *   picture of that height.
 *
 * HOW TO CHANGE IT
 *   A new case of this kind gets a test here, on a page laid out by hand like the ones below. A rule that is changed on
 *   purpose has its test restated, with the reason in the test's own comment.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UNIT, handOf, piecesOf, toggled, turnWide } from '../measure/landscape.js';
import { MARKS } from '../measure/marks.js';
import { settle } from '../measure/settle.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';
import { paperView } from './t2-paper.mjs';

const UPRIGHT = Object.freeze({ w: 663, h: 879 });
const LAND = Object.freeze({ w: 903, h: 639 });
/** From one sheet's left edge to the next one's. */
const PITCH = 1000;

/** The rules of a print stylesheet: [{ selectors, values }], `values` a Map from a property to { value, important }. */
function rulesOf(name) {
	const css = readFileSync(new URL(`../../../css/print/${name}.scss`, import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/\s+/g, ' ');
	return Array.from(css.matchAll(/([^{};]+)\{([^{}]*)\}/g), ([, selectors, body]) => ({
		selectors: selectors.split(/,(?![^(]*\))/).map((one) => one.trim()),
		values: new Map(body.split(';').filter((one) => one.includes(':')).map((one) => {
			const at = one.indexOf(':');
			const value = one.slice(at + 1).trim();
			return [one.slice(0, at).trim(), { value: value.replace(/\s*!important$/, ''), important: / ?!important$/.test(value) }];
		})),
	}));
}

/** The selector of a rule that holds for an element of the edition, or null. (`html[data-pe]` is true of every sheet here.) */
function holdsFor(el, selectors) {
	return selectors.find((selector) => {
		try {
			return el.matches(selector.replace(/^html\[data-pe\]\s*/, '').replace(/:not\(#pe-a\)/g, ''));
		} catch {
			return false; // (a selector the fake page cannot read is about something else)
		}
	}) || null;
}

// ---------------------------------------------------------------- a picture's box

/** A value of a stylesheet with its custom properties filled in, as the element or the nearest one above it says them. */
function filledIn(text, el) {
	const said = (name) => {
		for (let node = el; node; node = node.parentElement) if (node.style.getPropertyValue(name)) return node.style.getPropertyValue(name);
		return '';
	};
	let full = text;
	while (/var\(/.test(full)) full = full.replace(/var\(\s*(--[\w-]+)\s*(?:,((?:[^()]|\([^()]*\))*))?\)/, (all, name, other) => said(name) || (other || '').trim() || '0');
	return full;
}

/** A length or a sum of lengths of a stylesheet in px; null for `auto`, no end for `none`. `whole`: what 100% is. */
function inPx(text, el, whole) {
	const full = filledIn(text || '', el);
	if (!full || full === 'auto') return null;
	if (full === 'none') return Infinity;
	const units = { px: 1, in: 96, pt: 96 / 72, rem: 16, em: 16, '%': whole / 100 };
	const sum = full.replace(/([\d.]+)(px|in|pt|rem|em|%)?/g, (all, n, unit) => `(${Number(n) * (unit ? units[unit] : 1)})`);
	return Function(`return (${sum.replace(/\bcalc\b/g, '').replace(/\b(min|max)\b/g, 'Math.$1')});`)();
}

/** The box a picture is drawn in on its landscape sheet, [width, height] in px: `file`, its file's size. */
function drawnBox(el, file) {
	const rules = [...rulesOf('_pictures'), ...rulesOf('_landscape')].flatMap(({ selectors, values }) => {
		const selector = holdsFor(el, selectors);
		return selector ? [{ weight: (selector.match(/[.[:]/g) || []).length, values }] : [];
	}).sort((a, b) => a.weight - b.weight);
	const valueOf = (property) => {
		const own = el.style.getPropertyValue(property) ? { value: el.style.getPropertyValue(property), important: Boolean(el.style.getPropertyPriority(property)) } : null;
		const given = rules.map(({ values }) => values.get(property)).filter(Boolean);
		const strong = own && own.important ? own : given.filter((one) => one.important).pop();
		const attribute = el.getAttribute(property);
		return (strong || own || given.pop() || { value: attribute && /^\d+$/.test(attribute) ? `${attribute}px` : attribute || '' }).value;
	};
	const lengthOf = (property, whole = LAND.w) => inPx(valueOf(property), el, whole);
	const [wide, high] = [lengthOf('width'), lengthOf('height')];
	const [widest, tallest] = [lengthOf('max-width') ?? Infinity, lengthOf('max-height') ?? Infinity];
	// (`auto` with a ratio beside it: the file's own is taken, as it has one)
	const said = /^([\d.]+)(?:\s*\/\s*([\d.]+))?$/.exec(filledIn(valueOf('aspect-ratio'), el));
	const shape = said ? Number(said[1]) / Number(said[2] || 1) : file[0] / file[1];
	let box = [Math.min(wide ?? (high === null ? file[0] : high * shape), widest), high];
	if (high === null) box[1] = Math.min(box[0] / shape, tallest);
	else box[1] = Math.min(high, tallest);
	if (wide === null && high === null) box = [Math.min(box[0], box[1] * shape), box[1]];
	return /^(contain|scale-down)$/.test(valueOf('object-fit')) ? [Math.min(box[0], box[1] * shape), Math.min(box[1], box[0] / shape)] : box;
}

/** A picture of `file` px with the attributes `given`, turned, its sheet empty but for it: its box there. `maxWidth`: what its computed style says of it. */
function pictureBox({ file, given = {}, maxWidth = '100%' }) {
	const view = fakeView();
	const { doc, text, win } = view;
	const picture = h(doc, 'img', { src: '/plan.png', ...given });
	Object.assign(picture, { complete: true, naturalWidth: file[0], naturalHeight: file[1] });
	for (const block of [h(doc, 'h2', { id: 'plan' }, 'The plan'), h(doc, 'p', {}, 'Words before it.'), h(doc, 'hr', {}), h(doc, 'p', {}, picture)]) text.appendChild(block);
	const before = pageText(doc);
	win.getComputedStyle = (el) => ({ display: 'block', maxWidth: el === picture ? maxWidth : 'none', getPropertyValue: () => '' });
	const ctx = view.contextFor({ paper: 'letter', turned: ['#plan/img[1]'] });
	turnWide(ctx, (why, read) => {
		const unit = text.querySelector(`.${UNIT}`);
		const at = (top, high) => ({ left: 0, right: LAND.w, top, bottom: top + high, width: LAND.w, height: high });
		for (const el of text.querySelectorAll('*')) el.getClientRects = () => [];
		for (const el of [unit, unit.firstElementChild]) el.getClientRects = () => [at(0, LAND.h)];
		for (const el of [picture, picture.parentElement]) el.getClientRects = () => [at(0, 96)];
		return read({ W: UPRIGHT.w, H: UPRIGHT.h });
	});
	const box = drawnBox(picture, file);
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'the page is given back');
	return box;
}

/** How far a box is off a shape, as a share of it. */
const offShape = ([wide, high], [w, tall]) => Math.abs(wide / high / (w / tall) - 1);

test('a turned picture\'s box as these tests reckon it: its room, its sheet and its own width hold it, in its own shape', () => {
	const file = [1074, 643];
	for (const given of [{}, { width: '800' }, { width: '800', height: '200' }, { style: 'width: 80%' }]) assert.ok(offShape(pictureBox({ file, given }), file) < 0.001, JSON.stringify(given));
	assert.equal(pictureBox({ file, given: { width: '420' } })[0], 420);
	assert.equal(Math.round(pictureBox({ file: [1900, 700] })[0]), LAND.w);
	assert.equal(pictureBox({ file: [1900, 700], maxWidth: '420px' })[0], 420, 'one its page holds to less');
});

test('a picture given a height by its style keeps its shape where its landscape sheet is narrower than its width', { todo: 'the sheet holds its width and its height stays: 903 by 442 px for one of 1200 by 442 (css/print/_landscape.scss; upright the same, _pictures.scss)' }, () => {
	const file = [1913, 700];
	const drawn = [['width: 1200px; height: 442px', [1200, 442]], ['width: 1000px; height: 368px', [1000, 368]], ['height: 500px', file]].map(([style, shape]) => [style, pictureBox({ file, given: { style } }), shape]);
	assert.deepEqual(drawn.filter(([, box, shape]) => offShape(box, shape) > 0.01).map(([style, box]) => `${style}: drawn ${box.map(Math.round).join(' by ')} px`), []);
});

test('a picture its page lets be wider than a landscape sheet is as wide as the sheet: or the whole document is shrunk to what is wider', () => {
	// (1400px is what a computed style says of `max-width: 100vw` in a window of that width: the screen's, not the sheet's)
	const wide = ['1200px', '1400px', 'calc(100% + 200px)'].map((maxWidth) => [maxWidth, Math.round(pictureBox({ file: [1913, 700], maxWidth })[0])]);
	assert.deepEqual(wide.filter(([, px]) => px > LAND.w), [], `[what it may be, how many px wide it is] on a sheet of ${LAND.w}`);
});

// ---------------------------------------------------------------- a text laid out by hand

/** True for a block in a unit whose breaks the stylesheet takes away there. */
function asksNoMore(el) {
	return rulesOf('_landscape').some(({ selectors, values }) => values.has('break-before') && /avoid|auto/.test(values.get('break-before').value) && values.get('break-before').important && holdsFor(el, selectors));
}

/**
 * Where each block stands: a Map from an element to its boxes, and what stands on each landscape sheet ({ land }, the
 * names of the blocks that print there). A break asked for opens a sheet, whether or not anything stands on the one before
 * it, as in a browser: of the breaks a unit has of its own, one before its first block and one after its last are one with it.
 */
function layOut(text, blockOf) {
	const at = new Map();
	const land = [];
	let [col, y, tall, wide] = [0, 0, UPRIGHT.h, UPRIGHT.w];
	const over = () => {
		col += 1;
		y = 0;
	};
	const box = (top, high, from = col) => ({ left: from * PITCH, right: from * PITCH + wide, top: top + 50, bottom: top + high + 50, width: wide, height: high });
	const put = (el, one) => at.set(el, [...(at.get(el) || []), one]);
	const printed = (name) => (land[col] = land[col] || []).push(name);
	const place = (el, block, first, last) => {
		const asks = block.asks ? block.asks.print || {} : {};
		const isFree = first === undefined;
		if (asks.before && (isFree || !(first || asksNoMore(el)))) over();
		if (block.parts) {
			const parts = block.parts(el);
			for (let k = 0; k < parts.length;) {
				let to = k;
				while (to < parts.length - 1 && parts[to].held) to += 1;
				const run = parts.slice(k, to + 1);
				const high = run.reduce((sum, part) => sum + part.high, 0) + (y > 0 ? run[0].over || 0 : 0) + (to === parts.length - 1 ? block.foot || 0 : 0);
				if (y + high > tall && y > 0) over();
				y += y > 0 ? run[0].over || 0 : 0;
				for (const part of run) {
					put(part.el, box(y, part.high));
					y += part.high;
				}
				if (!isFree) printed(block.name);
				k = to + 1;
			}
			// (the piece is as tall as its own parts, what holds it as all of them and the room at its foot)
			const [own, last] = [block.piece(el), col];
			for (const holder of new Set([own, el])) {
				const inside = parts.filter((part) => holder.contains(part.el)).flatMap((part) => at.get(part.el));
				for (const left of new Set(inside.map((one) => one.left))) {
					const there = inside.filter((one) => one.left === left);
					const [from, to] = [there[0].top - 50, there[there.length - 1].bottom - 50];
					put(holder, box(from, to - from + (holder === el && left === last * PITCH ? block.foot || 0 : 0), left / PITCH));
				}
			}
			y += block.foot || 0;
		} else {
			// (a picture on a landscape sheet has the room that is left there: it goes over only where hardly any is)
			const isHeld = block.fits && !isFree;
			if (y + (isHeld ? 96 : block.high) > tall) over();
			const high = isHeld ? Math.min(block.high, tall - y - 20) : block.high;
			put(el, box(y, high));
			const drawn = block.wide ? { ...box(y, high), width: block.wide(high), right: box(y, high).left + block.wide(high) } : box(y, high);
			for (const one of el.querySelectorAll('img')) put(one, drawn);
			if (!isFree && block.high) printed(block.name);
			y += high;
		}
		if (asks.after && (isFree || !(last || asksNoMore(el)))) over();
	};
	for (const el of Array.from(text.children)) {
		if (!el.classList.contains(UNIT)) {
			if (blockOf.has(el)) place(el, blockOf.get(el));
			continue;
		}
		if (y > 0 || col === 0) over();
		[tall, wide] = [LAND.h, LAND.w];
		const from = col;
		const blocks = Array.from(el.firstElementChild.children);
		land[col] = [];
		blocks.forEach((child, k) => place(child, blockOf.get(child), k === 0, k === blocks.length - 1));
		for (let n = from; n <= col; n += 1) {
			land[n] = land[n] || [];
			for (const holder of [el, el.firstElementChild]) put(holder, box(0, LAND.h, n));
		}
		[tall, wide] = [UPRIGHT.h, UPRIGHT.w];
		over();
	}
	at.set(text, [box(0, 0.5, 0)]);
	return { at, land: land.filter(Boolean).map((names) => [...new Set(names)]) };
}

/** The pieces of these blocks, all of them turned: { land, units } (layOut's; the names of the blocks each unit holds). */
function turnedOn(blocks) {
	const view = fakeView();
	const { doc, text, win } = view;
	for (const child of Array.from(text.children)) child.remove();
	const made = blocks.map((block) => text.appendChild(block.make(doc)));
	const blockOf = new Map(made.map((el, k) => [el, blocks[k]]));
	made.forEach((el) => (el.checkVisibility = () => win.getComputedStyle(el).display !== 'none'));
	const before = pageText(doc);
	let standing = null;
	win.getComputedStyle = (el) => {
		const block = blockOf.get(el) || {};
		const asks = (block.asks || {})[standing ? 'print' : 'screen'] || {};
		const tied = standing && standing.held && standing.held.has(el);
		const { wide } = el.localName === 'img' ? blockOf.get(el.parentElement) || {} : {};
		const [box] = (standing && standing.at.get(el)) || [];
		return { width: wide ? `${box ? box.width : wide(UPRIGHT.h)}px` : 'auto', display: block.asks && !block.asks.screen && !standing ? 'none' : 'block', breakBefore: asks.before ? 'page' : 'auto', breakAfter: asks.after ? 'page' : tied ? 'avoid' : 'auto', maxWidth: 'none', overflow: 'visible', marginTop: '0px', marginBottom: '0px', lineHeight: '20px', getPropertyValue: () => '' };
	};
	doc.createRange = () => ({ selectNodeContents() {}, getClientRects: () => [] });
	const measure = (why, read) => {
		standing = layOut(text, blockOf);
		standing.held = new Set(blocks.flatMap((block, k) => (block.parts ? block.parts(made[k]).filter((part) => part.held && !block.unsaid).map((part) => part.el) : [])));
		for (const el of [text, ...text.querySelectorAll('*')]) el.getClientRects = () => (standing ? standing.at.get(el) || [] : []);
		read({ W: UPRIGHT.w, H: UPRIGHT.h, colOfX: (x) => Math.floor((x + 48) / PITCH) });
		standing = null;
		return {};
	};
	const plain = view.contextFor({ paper: 'letter' });
	turnWide(plain, measure);
	const names = piecesOf(plain).map((piece) => piece.name);
	plain.ledger.restore();
	const ctx = view.contextFor({ paper: 'letter', turned: names });
	assert.deepEqual(turnWide(ctx, measure).turned, names);
	const { land } = layOut(text, blockOf);
	const units = Array.from(text.querySelectorAll(`.${UNIT}`), (unit) => Array.from(unit.firstElementChild.children, (el) => (blockOf.get(el) || {}).name));
	ctx.ledger.restore();
	assert.equal(pageText(doc), before, 'the page is given back');
	return { land, units };
}

const words = (name = 'words', high = 200) => ({ name, high, make: (doc) => h(doc, 'p', {}, 'Some words of the text, of a few lines. '.repeat(9)) });
const heading = (name = 'heading') => ({ name, high: 40, make: (doc) => h(doc, 'h2', { id: name }, 'A heading') });
const line = (name = 'line', high = 32) => ({ name, high, make: (doc) => h(doc, 'p', { [MARKS.next]: '' }, 'What it shows, part by part:') });
/** A picture that is held to the room its landscape sheet has. */
const picture = (name = 'picture') => ({
	name, high: 340, fits: true,
	make: (doc) => h(doc, 'p', {}, Object.assign(h(doc, 'img', { src: '/plan.png' }), { complete: true, naturalWidth: 1900, naturalHeight: 700 })),
});

/** A title that is no heading (keeps.js): it stays with what it stands over. */
const label = (name) => ({ name, high: 36, make: (doc) => h(doc, 'p', { [MARKS.lead]: '' }, h(doc, 'strong', {}, 'What it is')) });
/** A picture that its landscape sheet holds by its height: 1500 by 1030 px, 663 wide upright, 903 on a landscape sheet of its own. */
const plan = () => ({ ...picture('plan'), make: (doc) => h(doc, 'p', {}, Object.assign(h(doc, 'img', { src: '/plan.png' }), { complete: true, naturalWidth: 1500, naturalHeight: 1030 })) });

// ---------------------------------------------------------------- what the titles that stay with a picture cost it

test('the heading and the line over a picture go back where they cost it its size, a label stays with it', () => {
	assert.deepEqual(turnedOn([words(), heading(), line('line', 110), label('one'), plan(), words('more')]).units, [['one', 'plan']]);
});

test('and so they do where it would be smaller than upright with them, however much the labels that stay take', { todo: 'two short labels cost the picture a tenth by themselves, and then nothing goes back: by print 530 px wide on its landscape sheet, 663 upright, 805 with the headings and the line given back (measure/landscape.js > savesSize asks for the larger of the two sizes)' }, () => {
	assert.deepEqual(turnedOn([words(), heading(), line('line', 110), label('one'), label('two'), plan(), words('more')]).units, [['one', 'two', 'plan']]);
});

/** A picture whose width a class of its page's says: its file, how tall it is where it has room, how wide at a height. */
const drawnBy = ([w, tall], high, wide) => ({ ...picture('plan'), high, wide, make: (doc) => h(doc, 'p', {}, Object.assign(h(doc, 'img', { src: '/plan.png', class: 'plan' }), { complete: true, naturalWidth: w, naturalHeight: tall })) });

test('the words over a picture that its page draws at a width of its own stay where they cost it nothing, and go back where they cost it its size', { todo: 'its size is reckoned from its file, not as it is drawn (measure/landscape.js > printedWidth, widthIn: a width in px or per cent in its style or its attribute is known, one in em or by a class is not). Of one of 2400 px drawn at 760 the words go back for nothing (they stood with it at 727eab5); of one of 700 px drawn as wide as the sheet they stay, and it is a sixth smaller for them' }, () => {
	const small = drawnBy([2400, 1400], 443, () => 760); // `width: 760px`: under 160 px of words there is room for it
	const large = drawnBy([700, 500], 645, (high) => Math.min(LAND.w, high * 1.4)); // `width: 100%`: by print 707 px wide under a heading and two lines, 864 alone
	const units = { small: turnedOn([words(), heading(), line('line', 120), small, words('more')]).units, large: turnedOn([words(), heading(), line('line', 60), large, words('more')]).units };
	assert.deepEqual(units, { small: [['heading', 'line', 'plan']], large: [['plan']] });
});

// ---------------------------------------------------------------- a break only a print rule asks for

/** The usual page break of a page's own: an empty block, not there on screen (`screen`: it is, as nothing), a break on paper. */
const pageBreak = (screen = false) => ({ name: 'break', high: 0, asks: { screen: screen ? { after: true } : null, print: { after: true } }, make: (doc) => h(doc, 'div', { class: 'page-break', ...(screen ? { [MARKS.empty]: '' } : {}) }) });

test('a page break of the page\'s own right over a piece costs it no sheet, where the screen says it too', () => {
	const got = turnedOn([words(), heading(), line(), pageBreak(true), picture(), words('more')]);
	assert.deepEqual(got.land, [['heading', 'line', 'picture']]);
});

test('a page break that only a print rule asks for leaves no landscape sheet blank and no words alone on one', { todo: 'the break is read on screen, where it is not there: the words over it go along all the same and end a landscape sheet, or it has a blank one (measure/landscape.js > asksFor, blockAbove, besideOf)' }, () => {
	const pages = {
		'between the line and its picture': [words(), heading(), line(), pageBreak(), picture(), words('more')],
		'over the heading of the picture': [words(), pageBreak(), heading(), line(), picture(), words('more')],
		'between two pieces, words on both sides': [words(), picture('one'), line('last'), pageBreak(), heading(), picture('two'), words('more')],
	};
	const holdsPiece = (names) => names.some((name) => /^(picture|one|two)$/.test(name));
	const stray = Object.entries(pages).map(([where, blocks]) => [where, turnedOn(blocks).land]).filter(([, land]) => !land.every(holdsPiece));
	assert.deepEqual(Object.fromEntries(stray), {}, 'what stands on each landscape sheet, where one has no piece');
});

// ---------------------------------------------------------------- what cuts a table

const rows = (doc, count) => Array.from({ length: count }, () => h(doc, 'tr', {}, h(doc, 'td', {}, 'one')));
const tableOf = (doc, count, ...more) => h(doc, 'table', {}, h(doc, 'tbody', {}, ...rows(doc, count)), ...more);
const rowParts = (el, high, held = () => false) => Array.from(el.querySelectorAll('tr'), (one, k) => ({ el: one, high, held: held(k) }));

/** A table of so many rows of 20 px, bare. */
const table = (count) => ({ name: 'table', make: (doc) => tableOf(doc, count), piece: (el) => el, parts: (el) => rowParts(el, 20) });
/** One with a caption of its own under its rows (caption-side: bottom), 20 px high. */
const captioned = (count) => ({ name: 'table', make: (doc) => tableOf(doc, count, h(doc, 'caption', {}, 'What it says.')), piece: (el) => el, parts: (el) => [...rowParts(el, 20), { el: el.querySelector('caption'), high: 20 }] });
/** One in a figure, a caption under it past the table's own space of 20 px. */
const inFigure = (count) => ({ name: 'table', make: (doc) => h(doc, 'figure', {}, tableOf(doc, count), h(doc, 'figcaption', {}, 'What it says.')), piece: (el) => el.firstElementChild, parts: (el) => [...rowParts(el, 20), { el: el.querySelector('figcaption'), high: 20, over: 20 }] });
/** One in a box with 10 px of room inside it at its foot; the last two rows of a table stand together. */
const inBox = (count) => ({ name: 'table', foot: 10, make: (doc) => h(doc, 'div', {}, tableOf(doc, count)), piece: (el) => el.firstElementChild, parts: (el) => rowParts(el, 20, (k) => k === count - 2) });
/** One whose first column has a cell for every four rows: a browser leaves the four on one sheet, and no style of a row says it (`unsaid`). */
const merged = (count) => ({ name: 'table', unsaid: true, make: (doc) => tableOf(doc, count), piece: (el) => el, parts: (el) => rowParts(el, 20, (k) => k % 4 < 3 && k < count - 1) });

test('a table that fills its landscape sheet has the line over it given back: with nothing but its rows to cut it', () => {
	assert.deepEqual(turnedOn([words(), line(), table(31), words('more')]), { land: [['table']], units: [['table']] });
	assert.deepEqual(turnedOn([words(), line(), table(29), words('more')]).units, [['line', 'table']], 'one that has room for it');
});

test('and so has one with a caption under it, one in a box with room of its own, and one with cells over several rows', { todo: 'the cuts are reckoned from the rows and what stands under them in a block of its own, each with its own margin over it: where the layout is cut otherwise nothing is said, and the words keep the second sheet (measure/landscape.js > savesSheet, partsOf)' }, () => {
	const one = { 'a caption of its own under its rows': captioned(30), 'a caption under it in a figure': inFigure(29), 'a box with room inside it': inBox(30), 'cells over four rows': merged(31) };
	const kept = Object.entries(one).filter(([, block]) => turnedOn([words(), line(), block, words('more')]).land.length > 1).map(([what]) => what);
	const alone = Object.entries(one).filter(([, block]) => turnedOn([words(), block, words('more')]).land.length > 1).map(([what]) => what);
	assert.deepEqual(alone, [], 'each has room on one sheet without the line');
	assert.deepEqual(kept, []);
});

// ---------------------------------------------------------------- shown on paper only, by the hidden attribute

test('a picture the page hides by the hidden attribute and shows on paper is a piece like any other', { todo: 'whatever stands in [hidden] is passed over unasked (measure/landscape.js > findPieces, UNPRINTED): it prints upright, the option does not turn it and it has no button' }, () => {
	const view = paperView([{ p: 4 }, { pic: 120, wide: 600, raster: 1900 }, { p: 3 }]);
	const { doc, win } = view;
	const el = view.block(1);
	el.setAttribute('hidden', '');
	// (the paper of these tests leaves out what has that attribute: here a print rule of the page's own shows it)
	const { hasAttribute } = el;
	el.hasAttribute = (name) => name !== 'hidden' && hasAttribute.call(el, name);
	const styleOf = win.getComputedStyle;
	const isPaper = () => doc.body.getClientRects().length > 0;
	win.getComputedStyle = (one, ...rest) => (one === el && !isPaper() ? { ...styleOf(one, ...rest), display: 'none' } : styleOf(one, ...rest));
	el.checkVisibility = isPaper;
	const stay = (options) => {
		const ctx = view.enter(options);
		const { turned } = settle(ctx, { standing: view.standing });
		const [piece] = piecesOf(ctx);
		const got = { turned, list: piece ? toggled(handOf(ctx), piece, ctx.options.wide) : null };
		ctx.ledger.restore();
		return got;
	};
	assert.deepEqual(stay({ wide: 'landscape' }).turned, ['/img[1]']);
	assert.deepEqual(stay({}).list, ['/img[1]'], 'its button turns it');
});
