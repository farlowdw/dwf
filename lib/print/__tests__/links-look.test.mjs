/**
 * links-look.test.mjs: the list of link addresses on its sheet. The engine reckons how many characters a line of it holds,
 * and how much room a key's letter takes (../furniture/links.js > SHEET, KEY_ROOM); the stylesheet sets that line and that
 * letter (css/print/_furniture.scss, .pe-end), and the face they are set in is a file of its own. The same sizes stand in
 * all three, and a change of one without the others fails here. Then what the comments over those rules promise: where a
 * turned line hangs, the space over each entry, the columns, where a list may break, the inks. The lists are made by the
 * engine on a page of its own and read with cascade.mjs, so a rule counts where it wins, wherever it is written. The list's
 * own limits are links-cases.test.mjs's. Run with `node --test` on this file.
 *
 * HOW TO CHANGE IT
 *   No size of a line stands here: one that is changed in the stylesheet and in SHEET together passes. A part that is new
 *   in a line goes into holdsBy(), one that is new in a key's box into boxOf(). Another face for the addresses: advanceOf()
 *   finds its file by css/custom.scss. What is a matter of taste (an ink, a hairline, the space under the head) is asked
 *   against what stands beside it, never as a number: "lighter than the address", "closer than in one column".
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';
import links, { linkNumbers, setting } from '../furniture/links.js';
import { endSection } from '../furniture/references.js';
import { textArea } from '../measure/constants.js';
import { rootAttributes } from '../options.js';
import { points, said, spaceOf } from './cascade.mjs';
import { h } from './fakeDom.mjs';
import { applyAll, furnitureView } from './furniturePage.mjs';
import { rulesFor } from './sheetRules.mjs';

const SHARED = new URL('../../../', import.meta.url);

/** `many` addresses that print as `length` characters each and share no beginning. */
const of = (length, many = 1, name = 'h') => Array.from({ length: many }, (_, at) => `${name}${at}.test/`.padEnd(length, 'x'));

/** `many` addresses that begin with `begin` and go on for `rest` characters. */
const from = (begin, many, rest) => Array.from({ length: many }, (_, at) => begin + String(at).padStart(rest, 'p'));

/** The list at the end of a page with links to these addresses, the page dressed as the frame dresses it. `side`: its side margins, in inches. */
function listOf(addresses, { side = 0.8, ...options } = {}) {
	const view = furnitureView({
		styles: (element) => (element.localName === 'html' ? { '--pe-margin-side': `${side}in` } : {}),
		build: (doc) => addresses.map((words) => h(doc, 'p', {}, h(doc, 'a', { href: `https://${words}` }, 'a link'))),
	});
	// (the sample page's own outside link leads to the site here)
	view.text.querySelector('a[href^="http"]').setAttribute('href', '/docs/other');
	const ctx = view.contextFor({ links: 'notes', ...options });
	view.html.setAttribute('data-pe', 'on');
	for (const [name, value] of rootAttributes(ctx.options)) view.html.setAttribute(name, value);
	applyAll(ctx, [linkNumbers, links]);
	const end = view.text.querySelector('.pe-end');
	return { view, options: ctx.options, end, list: end.querySelector('ol'), lines: end.querySelectorAll('ol > li') };
}

/** The lists there are: in one column as every short one, in columns, under keys in columns, and under keys in one column. */
const PLAIN = listOf(of(20, 3));
const COLUMNS = listOf(of(36, 20));
const KEYED = listOf(from('docs.test/a-long-way-down/to-the-pages/', 50, 6));
const KEYED_ONE = listOf(from(`docs.test/${'a-long-way-down/'.repeat(3)}`, 50, 60));

/** The size of an element's type in pt: a share of what it stands in, up to a size of its own. */
function typeOf(element, how) {
	const is = said(element, 'font-size', how);
	const share = /^([\d.]+)em$/.exec(is || '');
	if (is !== null && !share) return points(is);
	return (share ? Number(share[1]) : 1) * typeOf(element.parentElement, how);
}

/** The first name of a list of faces. */
const faceIn = (value) => /'([^']+)'/.exec(value)[1];

/**
 * How wide every sign of a face is, as a share of its size: read from the file the sites serve for it (css/custom.scss).
 * A WOFF2 file is a list of the font's tables, then all of them packed as one. It throws for a face whose signs differ in width.
 */
function advanceOf(face, weight) {
	const own = Array.from(readFileSync(new URL('css/custom.scss', SHARED), 'utf8').matchAll(/@font-face\s*\{([^}]*)\}/g), ([, body]) => body)
		.find((body) => body.includes(`font-family: '${face}';`) && new RegExp(`font-weight: ${weight};`).test(body));
	assert.ok(own, `css/custom.scss has ${face} in ${weight}`);
	const file = readFileSync(new URL(`static${/url\('([^']+\.woff2)'\)/.exec(own)[1]}`, SHARED));
	let at = 48;
	const number = () => {
		let n = 0;
		for (;;) {
			const byte = file[at];
			at += 1;
			n = n * 128 + (byte & 127);
			if (byte < 128) return n;
		}
	};
	let start = 0;
	const starts = new Map();
	for (let left = file.readUInt16BE(12); left > 0; left -= 1) {
		const flags = file[at];
		at += flags % 64 === 63 ? 5 : 1; // (a table whose name is none of the known ones says it)
		const length = number();
		// (a table packed in a form of its own says that form's length too; the outlines and their places, 10 and 11, always but for a 3)
		const packed = [10, 11].includes(flags % 64) ? flags >> 6 !== 3 : flags >> 6 !== 0;
		starts.set(flags % 64, start);
		start += packed ? number() : length;
	}
	const tables = brotliDecompressSync(file.subarray(at, at + file.readUInt32BE(20)));
	const [head, hhea, post] = [1, 2, 7].map((name) => starts.get(name));
	assert.notEqual(tables.readUInt32BE(post + 12), 0, `${face}: every sign as wide as the next`);
	return tables.readUInt16BE(hhea + 10) / tables.readUInt16BE(head + 18);
}

// ---------------------------------------------------------------- what a line holds

/** How many characters of an address a line of a list in `columns` columns holds, by what the stylesheet says of its parts. */
function holdsBy({ list, lines: [line] }, { size, face, across }) {
	const how = { size, face };
	const number = line.querySelector('b');
	const address = line.querySelector('.pe-addr');
	const [, basis] = /^0 0 ([\d.]+)em$/.exec(said(number, 'flex', how));
	const beside = Number(basis) * typeOf(number, how) + points(said(line, 'gap', how));
	const sign = typeOf(address, how) * advanceOf(faceIn(said(line.querySelector('.pe-url'), 'font-family', how)), 'normal');
	const between = points(said(list, 'column-gap', how));
	return (columns) => Math.floor(((across - (columns - 1) * between) / columns - beside) / sign);
}

test('a line is reckoned to hold what the stylesheet makes room for: on each paper, at each size of the type, in either face, with any margins, in one, two and three columns', () => {
	// (How many characters the engine reckons is seen in how it sets a list. Twelve addresses as long as a line of three
	// columns stand in three, one character more and they stand in two; so with two and one. For one column: of four, two
	// short, one of two lines and one of three in two columns, the list may give for a last sheet where the last does not
	// fit a line of one column either: it saves a row then, and not before.)
	const setAs = (addresses, how) => {
		const { list } = listOf(addresses, how);
		return `${list.getAttribute('data-pe-end-cols') || 1}${list.hasAttribute('data-pe-end-may') ? ', may give' : ''}`;
	};
	let asked = 0;
	// (the classic face is set a twentieth larger than the site's own at one choice of size: a line of it holds fewer)
	for (const face of ['classic', 'site']) {
		for (const size of ['s', 'm', 'l']) {
			for (const paper of ['letter', 'a4']) {
				for (const side of [0.5, 0.62, 0.7, 0.8, 0.93, 1.1]) {
					const how = { size, paper, side, face };
					const { options } = listOf(of(20), how);
					assert.equal(options.face, face);
					const holds = holdsBy(COLUMNS, { size, face, across: points(`${textArea(options, { top: 1, side, bottom: 1 }).w}px`) });
					const [one, two, three] = [1, 2, 3].map(holds);
					const last = (length) => [...of(12, 2), ...of(two + 1, 1, 'i'), ...of(length, 1, 'j')];
					const seen = [three, three + 1, two, two + 1].map((length) => setAs(of(length, 12), how).slice(0, 1)).concat([one, one + 1].map((length) => setAs(last(length), how)));
					assert.deepEqual(seen, ['3', '2', '2', '1', '1', '1, may give'], `${face}, size ${size}, ${paper}, margins of ${side}in: ${one}, ${two} and ${three} characters`);
					asked += 1;
				}
			}
		}
	}
	assert.equal(asked, 72);
});

// ---------------------------------------------------------------- a key and what hangs under it

/** A key's box, by the stylesheet: its width in shares of the line's type without its edges (its letter, the padding on both sides, the space after it), and the px its two edges take as paper lays them out: a whole one each, at the least. */
function boxOf(key) {
	const [, weight, type, face] = /^(\d+) ([\d.]+)em\/[\d.]+ (.+)$/.exec(said(key, 'font'));
	const [, padding] = /padding: [\d.]+em ([\d.]+)em;/.exec(rulesFor('.pe-end b.pe-key'));
	const [, after] = /^([\d.]+)em$/.exec(said(key, 'margin-right'));
	const edge = points(said(key, 'border-top-width')) / points('1px');
	return { em: (advanceOf(faceIn(face), weight) + 2 * Number(padding) + Number(after)) * Number(type), px: 2 * Math.max(1, Math.floor(edge)) };
}

test('a turned line under a key hangs at the address\'s first sign: by the width of the key\'s box and the space after it, to the px', () => {
	for (const { lines } of [KEYED, KEYED_ONE]) {
		const words = lines[0].querySelector('.pe-end-words');
		const { em, px } = boxOf(words.querySelector('.pe-key'));
		const [, ...hang] = /^calc\(([\d.]+)em \+ ([\d.]+)px\)$/.exec(said(words, 'padding-left'));
		const [, ...back] = /^calc\(-([\d.]+)em - ([\d.]+)px\)$/.exec(said(words, 'text-indent'));
		assert.ok(Math.abs(Number(hang[0]) - em) < 0.0001, `it hangs by ${hang[0]}em, the box takes ${em}em`);
		assert.equal(Number(hang[1]), px, 'the box\'s two edges');
		assert.deepEqual(back, hang, 'and the first line is drawn back by as much, so that the key stands under the keys of the other lines');
		// (both are reckoned in the size of the entry's own type)
		assert.equal(typeOf(words), typeOf(lines[0]));
	}
	// (an address that stands whole beside them does not hang, and none does in a list without keys)
	const mixed = listOf([...from('docs.test/a-long-way-down/to-the-pages/', 50, 6), 'other.test/a']);
	for (const { lines } of [mixed, COLUMNS, PLAIN]) assert.deepEqual([said(lines.at(-1).querySelector('.pe-end-words'), 'padding-left'), said(lines.at(-1).querySelector('.pe-end-words'), 'text-indent')], [null, null]);
});

test('a key\'s letter is as wide as any other, in the addresses\' own face and ink, and part of the line it begins', () => {
	const [line] = KEYED.lines;
	const address = line.querySelector('.pe-url');
	const face = said(address, 'font-family');
	for (const one of [line, KEYED.end.querySelector('.pe-end-key')].map((entry) => entry.querySelector('.pe-key'))) {
		assert.ok(said(one, 'font').endsWith(` ${face}`), said(one, 'font'));
		assert.equal(said(one, 'color'), said(address, 'color'));
		assert.equal(said(one, 'display'), null, 'no block of its own: a line would end between it and its words');
		// (it is smaller than the signs beside it, and raised a little to stand in the middle of them)
		const [, raised] = /^([\d.]+)em$/.exec(said(one, 'vertical-align'));
		assert.ok(typeOf(line.querySelector('.pe-addr')) > typeOf(line) * Number(/ ([\d.]+)em\//.exec(said(one, 'font'))[1]) && Number(raised) > 0 && Number(raised) < 0.2);
	}
	assert.equal(advanceOf(faceIn(face), 'normal'), advanceOf(faceIn(face), '600'));
});

test('the room a key is reckoned to take in its line is what its box takes, in whole characters of the address', () => {
	// (what is reckoned: how much shorter than a line of three columns the rest of an address may be, to stand on one of them)
	const HOLDS = (columns) => [99, 45, 27][columns - 1];
	const rests = Array.from({ length: 25 }, (_, at) => 27 - at);
	const room = 27 - rests.find((rest) => setting(from(`${'k'.repeat(44)}.test/`, 50, rest), HOLDS).columns === 3);
	const key = KEYED.lines[0].querySelector('.pe-key');
	const { em, px } = boxOf(key);
	for (const size of ['s', 'm', 'l']) {
		const how = { size };
		const sign = typeOf(KEYED.lines[0].querySelector('.pe-addr'), how) * advanceOf(faceIn(said(KEYED.lines[0].querySelector('.pe-url'), 'font-family', how)), 'normal');
		const takes = (em * typeOf(KEYED.lines[0], how) + points(`${px}px`)) / sign;
		assert.equal(Math.ceil(takes), room, `size ${size}: ${takes.toFixed(2)} characters`);
	}
});

test('the keys over the list are set as its lines are, and a long one breaks; they stand apart from one another and, over a hairline, from the list', () => {
	const keys = KEYED.end.querySelector('.pe-end-keys');
	const line = keys.querySelector('.pe-end-key');
	for (const size of ['s', 'm', 'l']) {
		assert.equal(typeOf(line, { size }), typeOf(KEYED.lines[0], { size }));
		assert.equal(typeOf(line.querySelector('.pe-url'), { size }), typeOf(KEYED.lines[0].querySelector('.pe-url'), { size }));
	}
	assert.equal(said(line.querySelector('.pe-url'), 'font-family'), said(KEYED.lines[0].querySelector('.pe-url'), 'font-family'));
	assert.equal(said(line, 'overflow-wrap'), 'anywhere');
	assert.ok(spaceOf(line, 'bottom') > 0 && points(said(keys, 'padding-bottom')) > 0 && points(said(keys, 'border-bottom-width')) > 0 && spaceOf(keys, 'bottom') > 0);
	// (a letter stands in a box: over the list, and in each of its lines)
	for (const key of [line, KEYED.lines[0]].map((one) => one.querySelector('.pe-key'))) assert.ok(points(said(key, 'border-top-width')) > 0 && points(said(key, 'border-radius')) > 0);
});

// ---------------------------------------------------------------- the lines of the list

test('no edge of a key\'s box lies on a sheet\'s edge: where a list has keys or columns, the space between two entries stands over each one and none under it', () => {
	for (const density of ['regular', 'compact']) {
		const how = { density };
		for (const [name, { lines }] of Object.entries({ COLUMNS, KEYED, KEYED_ONE })) {
			for (const line of [lines[0], lines[1], lines.at(-1)]) {
				assert.deepEqual([spaceOf(line, 'top', how), spaceOf(line, 'bottom', how)], [0, 0], `${name}: no margin, which a sheet's edge would cut off`);
				assert.ok(points(said(line, 'padding-top', how)) >= 1, `${name}: ${said(line, 'padding-top', how)} over an entry`);
			}
		}
		// (in one column under keys the entries stand as far apart as in one without)
		assert.equal(points(said(KEYED_ONE.lines[1], 'padding-top', how)), spaceOf(PLAIN.lines[1], 'bottom', how));
		assert.ok(spaceOf(PLAIN.lines[1], 'bottom', how) > 0);
	}
});

test('a list stands in as many columns as the engine wrote on it, balanced; one that may give stands in one', () => {
	assert.deepEqual([COLUMNS, listOf(of(12, 20)), KEYED].map(({ list }) => [list.getAttribute('data-pe-end-cols'), said(list, 'column-count'), said(list, 'column-fill')]), [['2', '2', 'balance'], ['3', '3', 'balance'], ['3', '3', 'balance']]);
	const may = listOf(of(12, 4));
	assert.equal(may.list.getAttribute('data-pe-end-may'), '2');
	for (const { list } of [may, PLAIN, KEYED_ONE]) assert.deepEqual([list.hasAttribute('data-pe-end-cols'), said(list, 'column-count')], [false, null]);
	assert.deepEqual([PLAIN, COLUMNS, KEYED, KEYED_ONE].map(({ end }) => end.querySelectorAll('.pe-end-key').length), [0, 0, 1, 1]);
	// (the works cited are read, not looked up: a list nobody gives a number of columns stands in one, however long, and may give nothing)
	const works = endSection(PLAIN.view.doc, 'WORKS', Array.from({ length: 30 }, (_, at) => h(PLAIN.view.doc, 'li', {}, `Work ${at + 1}`)));
	assert.deepEqual(Array.from(works.querySelector('ol').attributes), []);
});

test('a number stands on the line of its address, at the right of a column of its own; an entry is never cut, and is no item of a list of the text', () => {
	for (const { list, lines: [line] } of [PLAIN, COLUMNS, KEYED, KEYED_ONE]) {
		const number = line.querySelector('b');
		assert.deepEqual([said(line, 'display'), said(line, 'align-items'), said(line, 'break-inside')], ['flex', 'baseline', 'avoid']);
		assert.deepEqual([said(number, 'text-align'), said(number, 'font-feature-settings')], ['right', '\'tnum\'']);
		// (it is a <b>, which a browser sets bold where no rule says otherwise)
		assert.ok(Number(said(number, 'font-weight')) >= 400 && Number(said(number, 'font-weight')) < 600, `${said(number, 'font-weight')}: a number is looked for, not read`);
		// (the browser's own numbers, and the room a list of the text has for them and under it)
		assert.equal(said(list, 'list-style'), 'none');
		assert.deepEqual([spaceOf(list, 'top'), spaceOf(list, 'bottom')], [0, 0]);
		assert.match(rulesFor('.pe-end ol'), /margin: 0 !important; padding: 0 !important;/);
	}
});

/** How light an ink is, from 0 for black to 1 for white. */
const lightness = (ink) => [1, 3, 5].reduce((sum, at) => sum + parseInt(ink.slice(at, at + 2), 16), 0) / 765;

test('the list is quieter than the text: its lines stand closer, and closest in columns; an address is lighter than the text\'s words, and its number lighter than the address', () => {
	const leading = (element) => Number(said(element, 'line-height'));
	const [text, one, columns] = [PLAIN.view.text.querySelector('p'), PLAIN.lines[0], COLUMNS.lines[0]].map(leading);
	assert.ok(columns > 1.2 && columns < one && one < text, `${columns} in columns, ${one} in one column, ${text} in the text`);
	assert.deepEqual([KEYED, KEYED_ONE].map(({ lines }) => leading(lines[0])), [columns, one], 'under keys as without');
	for (const { end } of [KEYED, KEYED_ONE]) assert.equal(leading(end.querySelector('.pe-end-key')), one, 'and the keys\' own lines as those of one column');
	for (const ink of ['color', 'gray']) {
		const { view, end, lines: [line] } = listOf(from('docs.test/a-long-way-down/to-the-pages/', 50, 6), { ink });
		const inkOf = (element) => lightness(said(element, 'color'));
		const [words, address, number, key] = [view.text, line.querySelector('.pe-url'), line.querySelector('b'), end.querySelector('.pe-end-key .pe-url')].map(inkOf);
		assert.ok(words < address && address < number && number < 0.55, `${ink}: ${[words, address, number].map((is) => is.toFixed(2)).join(' < ')}`);
		assert.equal(key, address, 'what a key stands for is printed as the address it begins');
	}
});

test('the head of a list keeps two entries under it and the last entry keeps the one before; a short list of links may leave its first with the head, so that its last sheet can be saved', () => {
	const held = (line) => [said(line, 'break-before'), said(line, 'break-after')];
	for (const { lines } of [COLUMNS, KEYED, KEYED_ONE]) assert.deepEqual([lines[0], lines[1], lines.at(-1)].map(held), [['avoid', 'avoid'], [null, null], ['avoid', null]]);
	assert.deepEqual(PLAIN.lines.map(held), [['avoid', 'auto'], [null, null], ['avoid', null]], 'three links');
	// (no list of links is held whole, however short)
	for (const many of [1, 2, 6, 7]) assert.equal(said(listOf(of(20, many)).end, 'break-inside'), null, `${many} links`);
	// (the keys are read with the list: never parted, and never the last thing on a sheet)
	const keys = KEYED.end.querySelector('.pe-end-keys');
	assert.deepEqual([said(keys, 'break-inside'), said(keys, 'break-after')], ['avoid', 'avoid']);
});

test('an address with no place to end a line at stays in its column, and a hyphen stays with what follows it', () => {
	const { view, lines: [line] } = listOf(from('other.test/a-', 1, 200));
	const words = line.querySelector('.pe-end-words');
	assert.deepEqual([said(words, 'flex'), said(words, 'min-width'), said(words, 'overflow-wrap')], ['1', '0', 'anywhere']);
	assert.equal(said(line.querySelector('.pe-addr .pe-nobr'), 'white-space'), 'nowrap');
	// (the address says so itself as well: one that is printed in the text, in a card or under the title has nothing around it that does)
	const inText = h(view.doc, 'span', { class: 'pe-addr' }, 'x'.repeat(200));
	view.text.querySelector('p').appendChild(inText);
	for (const address of [inText, line.querySelector('.pe-addr')]) assert.match(String(said(address, 'overflow-wrap')), /^(anywhere|break-word)$/);
});

test('the list\'s links look as the addresses did: in the list\'s own ink, upright, and with no line under them where the ink saver draws one under the text\'s', () => {
	for (const ink of ['color', 'gray']) {
		const { view, lines: [line] } = listOf(of(20, 3), { ink });
		assert.equal(view.html.getAttribute('data-pe-ink'), ink);
		const link = line.querySelector('a.pe-end-link');
		const inText = view.text.querySelector('p > a[data-pe-ref]');
		assert.equal(said(link, 'color'), 'inherit', `${ink}: the text's rule for links insists on its own ink`);
		assert.notEqual(said(inText, 'color'), 'inherit');
		assert.equal(said(link, 'text-decoration'), 'none', ink);
		assert.equal(/underline/.test(said(inText, 'text-decoration')), ink === 'gray');
		const address = line.querySelector('.pe-url');
		assert.equal(said(address, 'font-style'), 'normal');
		assert.notEqual(said(address, 'color'), said(inText, 'color'), `${ink}: an address is no link of the text`);
	}
});

test('a note\'s number stands behind the words of its link, small and raised, and makes no line higher', () => {
	const link = PLAIN.view.text.querySelector('p > a[data-pe-ref]');
	const number = (property) => said(link, property, { part: 'after' });
	assert.deepEqual([number('content'), number('vertical-align'), number('line-height')], ['attr(data-pe-ref)', 'super', '0']);
	const [, share] = /^([\d.]+)em$/.exec(number('font-size'));
	assert.ok(Number(share) > 0.5 && Number(share) < 0.75, `${share} of the text's size`);
});

test('the list begins with a rule over its head, clear of the sheet\'s edge, with room over that; after the works cited it follows closer, under a hairline', () => {
	const rule = (head) => ({ content: said(head, 'content', { part: 'before' }), display: said(head, 'display', { part: 'before' }), thick: points(said(head, 'border-top-width', { part: 'before' })), under: spaceOf(head, 'bottom', { part: 'before' }) });
	const { view, end } = listOf(of(20, 3));
	const head = end.querySelector('.pe-end-title');
	const drawn = () => [said(head, 'display', { part: 'before' }), said(head, 'border-top-color', { part: 'before' })];
	assert.equal(end.children[0].className, 'pe-end-title');
	const alone = { over: spaceOf(end, 'top'), ...rule(head) };
	assert.deepEqual([alone.content, alone.display], ['\'\'', 'block']);
	assert.ok(alone.thick > 0 && alone.under > 0 && alone.over > spaceOf(end, 'top', { density: 'compact' }) && spaceOf(end, 'top', { density: 'compact' }) > 0);
	// (a rule on a sheet's top edge is painted at the foot of the sheet before as well: a clear border holds it off)
	assert.match(rulesFor('.pe-end > .pe-end-title'), /border-top: 2pt solid transparent;/);
	assert.equal(points(said(head, 'border-top-width')), 2);
	// (the head is never left behind at a sheet's foot)
	assert.deepEqual([said(head, 'break-after'), said(head, 'break-inside')], ['avoid', 'avoid']);
	// (right under a table, which ends with a rule of its own, there is none; right under the running head's only its ink goes, and nothing moves)
	assert.deepEqual(drawn(), ['block', null]);
	end.setAttribute('data-pe-edge', '');
	assert.deepEqual([drawn(), rule(head)], [['block', 'transparent'], { content: alone.content, display: alone.display, thick: alone.thick, under: alone.under }]);
	end.removeAttribute('data-pe-edge');
	view.text.setAttribute('data-pe-closes', 'table');
	assert.equal(drawn()[0], 'none');
	view.text.removeAttribute('data-pe-closes');
	view.text.insertBefore(endSection(view.doc, 'WORKS', [h(view.doc, 'li', {}, 'A work')]), end);
	const second = { over: spaceOf(end, 'top'), ...rule(head) };
	assert.ok(second.over < alone.over && second.over > 0 && second.thick < alone.thick && second.thick > 0, JSON.stringify(second));
	assert.equal(second.under, alone.under);
});
