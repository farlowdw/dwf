/**
 * qr-draw.test.mjs: the QR picture (../qr/draw.js). It carries its final size and its quiet zone; its path holds
 * exactly the dark modules; the dark sheet's plate brings the standard's quiet zone; a code may be drawn over the
 * edges of its box; a label is said and no label hides it; the mark sits on whole modules in the middle, never takes
 * more room than the code can spare and goes on the levels Q and H only; drawElement() builds the same picture; a
 * failed encode draws nothing. Which code gets the mark, and how large it is printed: qr-address.test.mjs. Run with
 * `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new option of draw() gets its case here. The fake document below has only what drawElement() calls.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { encode } from '../qr/encode.js';
import { MARK_SHARE, MARK_SHARE_MAX, draw, drawElement, markArea } from '../qr/draw.js';

const ADDRESS = 'https://example.com/docs/software/sql/window-functions#frame-units-exploration';
const MARK = 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E';

/** The attributes of the first element of a name in some markup, as an object. */
function attributesOf(markup, name) {
	const tag = markup.match(new RegExp(`<${name}\\b([^>]*?)/?>`));
	if (!tag) return null;
	return Object.fromEntries([...tag[1].matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]));
}

/** The modules a path paints, as 'x,y' strings in the picture's own units (quiet zone included). */
function painted(markup) {
	const cells = new Set();
	for (const [, x, y, width] of attributesOf(markup, 'path').d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) {
		for (let i = 0; i < Number(width); i++) cells.add(`${Number(x) + i},${y}`);
	}
	return cells;
}

/** The dark modules of a matrix as 'x,y' strings, moved by the quiet zone. */
function darkOf(matrix, quiet, skip = () => false) {
	const cells = new Set();
	matrix.modules.forEach((row, y) => row.forEach((dark, x) => dark && !skip(x, y) && cells.add(`${x + quiet},${y + quiet}`)));
	return cells;
}

test('the picture carries its size, a quiet zone of one module and one path of exactly the dark modules', () => {
	const matrix = encode(ADDRESS, 'M');
	const svg = draw({ matrix, size: '0.82in' });
	const root = attributesOf(svg, 'svg');
	assert.equal(root.width, '0.82in');
	assert.equal(root.height, '0.82in');
	assert.equal(root.viewBox, `0 0 ${matrix.size + 2} ${matrix.size + 2}`);
	assert.equal(root['shape-rendering'], 'crispEdges');
	assert.equal(root.xmlns, 'http://www.w3.org/2000/svg');
	assert.deepEqual(attributesOf(svg, 'rect'), { width: String(matrix.size + 2), height: String(matrix.size + 2), fill: '#fff' });
	assert.equal(svg.match(/<path\b/g).length, 1);
	assert.deepEqual(painted(svg), darkOf(matrix, 1));
	assert.equal(attributesOf(svg, 'image'), null);
});

test('on the dark sheet\'s plate: four modules of quiet zone on a white plate with rounded corners', () => {
	const matrix = encode(ADDRESS, 'L');
	const svg = draw({ matrix, size: '0.5in', plate: true });
	assert.equal(attributesOf(svg, 'svg').viewBox, `0 0 ${matrix.size + 8} ${matrix.size + 8}`);
	assert.deepEqual(attributesOf(svg, 'rect'), { width: String(matrix.size + 8), height: String(matrix.size + 8), fill: '#fff', rx: '2' });
	assert.deepEqual(painted(svg), darkOf(matrix, 4));
});

test('a code drawn over the edges of its box: the box keeps its size, what is drawn reaches over it as far as was asked, and to the right by as much', () => {
	const matrix = encode(ADDRESS, 'Q');
	const whole = matrix.size + 8;
	const plain = draw({ matrix, size: '1in', plate: true });
	assert.equal(attributesOf(plain, 'svg').overflow, undefined, 'a code that fills its box is cut by nothing');
	const svg = draw({ matrix, size: '1in', plate: true, over: { across: 1.25, right: 0.05 } });
	const root = attributesOf(svg, 'svg');
	assert.deepEqual([root.width, root.height, root.overflow], ['1in', '1in', 'visible']);
	const [left, top, across, down] = root.viewBox.split(' ').map(Number);
	assert.equal(across, down);
	assert.ok(Math.abs(whole / across - 1.25) < 1e-4, 'the plate is a quarter wider than the box');
	assert.ok(Math.abs(top / across - 0.125) < 1e-4, 'by an eighth over its upper edge');
	assert.ok(Math.abs((whole - top - down) / down - 0.125) < 1e-4, 'and under its lower one');
	assert.ok(Math.abs((whole - left - across) / across - 0.175) < 1e-4, 'and a twentieth further to the right');
	const rest = (text) => text.replace(/^<svg[^>]*>/, '');
	assert.equal(rest(svg), rest(plain), 'what is drawn is the same');
	const raised = draw({ matrix, size: '1in', plate: true, over: { across: 1.25, right: 0.05, up: 0.1 } });
	const [sameLeft, lower, sameAcross] = attributesOf(raised, 'svg').viewBox.split(' ').map(Number);
	assert.deepEqual([sameLeft, sameAcross], [left, across]);
	assert.ok(Math.abs((lower - top) / down - 0.1) < 1e-4, 'and a tenth further up, when that is asked for');
	assert.equal(rest(raised), rest(plain));
});

test('a label is said, escaped; without one the picture is hidden from screen readers', () => {
	const matrix = encode(ADDRESS, 'M');
	const said = attributesOf(draw({ matrix, size: '1in', label: 'Open "A & B" <here>' }), 'svg');
	assert.equal(said.role, 'img');
	assert.equal(said['aria-label'], 'Open &quot;A &amp; B&quot; &lt;here&gt;');
	assert.equal(said['aria-hidden'], undefined);
	const hidden = attributesOf(draw({ matrix, size: '1in' }), 'svg');
	assert.equal(hidden['aria-hidden'], 'true');
	assert.equal(hidden.role, undefined);
	assert.equal(hidden['aria-label'], undefined);
});

for (const level of ['H', 'Q']) test(`the mark at level ${level} sits on a square of whole modules in the middle, and every other dark module is drawn`, () => {
	const matrix = encode(ADDRESS, level);
	const svg = draw({ matrix, size: '0.82in', mark: { href: MARK, share: 0.22 } });
	const area = markArea(matrix, 0.22);
	assert.ok(Number.isInteger(area.start) && Number.isInteger(area.side), 'whole modules');
	assert.equal(area.side % 2, 1, 'odd, so it centres on the middle module');
	assert.equal(2 * area.start + area.side, matrix.size, 'centred');
	assert.ok(area.side >= area.width + 1, 'half a module to spare on each side');
	assert.ok(area.side <= matrix.markSide, 'no more room than the code can spare');
	assert.equal(area.width, 0.22 * matrix.size);
	const inside = (i) => i >= area.start && i < area.start + area.side;
	assert.deepEqual(painted(svg), darkOf(matrix, 1, (x, y) => inside(x) && inside(y)));
	const image = attributesOf(svg, 'image');
	assert.equal(image.href, MARK);
	assert.ok(Math.abs(Number(image.width) - area.width) < 0.001, "the mark's width");
	assert.equal(Number(image.height), Number(image.width));
	assert.ok(Math.abs(Number(image.x) - (1 + (matrix.size - area.width) / 2)) < 0.001, 'centred on the code');
	assert.equal(image.y, image.x);
	assert.equal(image.preserveAspectRatio, 'xMidYMid meet');
});

test('the mark never takes more room than the code can spare, and goes on no level below Q', () => {
	const matrix = encode(ADDRESS, 'H');
	const wide = markArea(matrix, 0.6);
	assert.equal(wide.side, matrix.markSide, 'the square stops at the room');
	assert.equal(wide.width, matrix.markSide - 1, 'and the mark shrinks to fit it');
	assert.equal(markArea(matrix, MARK_SHARE).width, MARK_SHARE * matrix.size, 'the usual share fits this address');
	const roomy = encode('https://example.com/'.padEnd(270, 'a'), 'H'); // version 17: room for a wide square
	assert.equal(roomy.version, 17);
	assert.ok(roomy.markSide > Math.ceil(MARK_SHARE_MAX * roomy.size + 1));
	assert.equal(markArea(roomy, 0.6).width, MARK_SHARE_MAX * roomy.size, 'never wider than MARK_SHARE_MAX');
	assert.equal(markArea(matrix, 0), null);
	assert.equal(markArea(matrix, undefined), null);
	for (const level of ['L', 'M']) {
		const plain = encode(ADDRESS, level);
		assert.equal(markArea(plain, 0.22), null, `at level ${level} there is no room`);
		const svg = draw({ matrix: plain, size: '0.82in', mark: { href: MARK, share: 0.22 } });
		assert.equal(attributesOf(svg, 'image'), null);
		assert.deepEqual(painted(svg), darkOf(plain, 1), `a code at level ${level} stays whole`);
	}
	assert.equal(attributesOf(draw({ matrix, size: '1in', mark: { share: 0.22 } }), 'image'), null, 'no picture, no mark');
	const usual = attributesOf(draw({ matrix, size: '1in', mark: { href: MARK } }), 'image');
	assert.ok(Math.abs(Number(usual.width) - MARK_SHARE * matrix.size) < 0.001, 'MARK_SHARE when no share is named');
});

test('drawElement builds the same picture as draw, detached', () => {
	/** A document with only what drawElement calls; its elements write themselves out as draw() does. */
	const doc = {
		createElementNS(ns, name) {
			const attributes = [];
			const children = [];
			return {
				ns,
				name,
				setAttribute: (key, value) => attributes.push([key, value]),
				appendChild: (child) => children.push(child),
				get markup() {
					const text = attributes.map(([key, value]) => ` ${key}="${value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')}"`).join('');
					return children.length ? `<${name}${text}>${children.map((child) => child.markup).join('')}</${name}>` : `<${name}${text}/>`;
				},
			};
		},
	};
	const options = { matrix: encode(ADDRESS, 'H'), size: '0.82in', over: { across: 1.1, right: 0.01 }, plate: true, mark: { href: MARK, share: 0.22 }, label: 'A "code"' };
	const svg = drawElement(doc, options);
	assert.equal(svg.ns, 'http://www.w3.org/2000/svg');
	assert.equal(svg.markup, draw(options).replace(' xmlns="http://www.w3.org/2000/svg"', ''));
});

test('a failed encode draws nothing', () => {
	const failed = encode('x'.repeat(3000), 'H');
	assert.equal(failed.error, 'too-long');
	assert.equal(draw({ matrix: failed, size: '1in' }), '');
	assert.equal(drawElement({}, { matrix: failed, size: '1in' }), null);
	assert.equal(draw(), '');
	assert.equal(draw({}), '');
});
