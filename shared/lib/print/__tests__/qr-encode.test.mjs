/**
 * qr-encode.test.mjs: the QR encoder (../qr/encode.js). The same codes as the print edition's first encoder at
 * levels L and M; the standard's format and version information, and where both copies sit; the capacities and
 * the choice of version; the alignment table's shape; the room a mark may take; and a plain value, never an
 * exception, for a text too long, an unknown level or no text. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new rule in encode.js gets its case here, beside the rule it is nearest to. The tables below are the
 *   standard's (ISO/IEC 18004, tables C.1, D.1 and 7). fixtures/qr-prototype.json is described in encode.js's
 *   header. That the codes read is proven outside these tests, with a real reader, as that header says.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LEVELS, alignmentCentres, byteCapacity, encode, formatBits, versionBits, versionFor } from '../qr/encode.js';

const FIXTURE = JSON.parse(fs.readFileSync(new URL('./fixtures/qr-prototype.json', import.meta.url), 'utf8'));

/** The format information for each level, masks 0 to 7: the standard's table C.1. */
const FORMAT = {
	L: ['111011111000100', '111001011110011', '111110110101010', '111100010011101', '110011000101111', '110001100011000', '110110001000001', '110100101110110'],
	M: ['101010000010010', '101000100100101', '101111001111100', '101101101001011', '100010111111001', '100000011001110', '100111110010111', '100101010100000'],
	Q: ['011010101011111', '011000001101000', '011111100110001', '011101000000110', '010010010110100', '010000110000011', '010111011011010', '010101111101101'],
	H: ['001011010001001', '001001110111110', '001110011100111', '001100111010000', '000011101100010', '000001001010101', '000110100001100', '000100000111011'],
};

/** The version information for versions 7 to 40: the standard's table D.1. */
const VERSION = [
	0x07c94, 0x085bc, 0x09a99, 0x0a4d3, 0x0bbf6, 0x0c762, 0x0d847, 0x0e60d, 0x0f928, 0x10b78, 0x1145d, 0x12a17,
	0x13532, 0x149a6, 0x15683, 0x168c9, 0x177ec, 0x18ec4, 0x191e1, 0x1afab, 0x1b08e, 0x1cc1a, 0x1d33f, 0x1ed75,
	0x1f250, 0x209d5, 0x216f0, 0x228ba, 0x2379f, 0x24b0b, 0x2542e, 0x26a64, 0x27541, 0x28c69,
];

/** Bytes a version holds in byte mode at a level, a sample of the standard's table 7: [version, level, bytes]. */
const CAPACITY = [
	[1, 'L', 17], [1, 'M', 14], [1, 'Q', 11], [1, 'H', 7], [2, 'H', 14], [5, 'H', 44], [9, 'H', 98], [10, 'M', 213],
	[15, 'M', 412], [20, 'Q', 482], [27, 'L', 1465], [40, 'L', 2953], [40, 'M', 2331], [40, 'Q', 1663], [40, 'H', 1273],
];

/** A row of modules as the fixture writes it: hexadecimal, the first module the highest bit, padded to a digit. */
function hexRow(row) {
	const bits = row.map((dark) => (dark ? '1' : '0')).join('').padEnd(Math.ceil(row.length / 4) * 4, '0');
	return bits.match(/.{4}/g).map((nibble) => parseInt(nibble, 2).toString(16)).join('');
}

/** A text of exactly `bytes` bytes. */
const textOf = (bytes) => 'https://example.com/'.concat('a'.repeat(Math.max(0, bytes - 20))).slice(0, bytes);

/** Bits of a number, highest first, as a string of a given length. */
const bitsOf = (value, length) => value.toString(2).padStart(length, '0');

test('the same codes as the first encoder, at its two levels', () => {
	assert.ok(FIXTURE.codes.length >= 10);
	for (const { text, level, version, rows } of FIXTURE.codes) {
		const code = encode(text, level);
		assert.equal(code.version, version, `version of ${level} ${text.slice(0, 40)}`);
		assert.deepEqual(code.modules.map(hexRow), rows, `modules of ${level} v${version}`);
	}
});

test('format information: the standard\'s 15 bits for every level and mask', () => {
	for (const level of LEVELS) {
		FORMAT[level].forEach((expected, mask) => assert.equal(bitsOf(formatBits(level, mask), 15), expected, `${level} mask ${mask}`));
	}
});

test('version information: the standard\'s 18 bits for versions 7 to 40', () => {
	VERSION.forEach((expected, i) => assert.equal(versionBits(i + 7), expected, `version ${i + 7}`));
});

test('both copies of the format and version information sit where a reader looks', () => {
	for (const level of LEVELS) {
		const code = encode(textOf(byteCapacity(8, level)), level);
		const { modules: m, size } = code;
		const bit = (dark) => (dark ? '1' : '0');
		// Bit 14 first. Copy 1 runs around the top-left finder; copy 2 down the bottom-left, then along the top-right.
		let first = '';
		let second = '';
		for (let i = 14; i >= 0; i--) {
			const [x, y] = i <= 5 ? [8, i] : i === 6 ? [8, 7] : i === 7 ? [8, 8] : i === 8 ? [7, 8] : [14 - i, 8];
			first += bit(m[y][x]);
			second += bit(i <= 7 ? m[8][size - 1 - i] : m[size - 15 + i][8]);
		}
		const expected = bitsOf(formatBits(level, code.mask), 15);
		assert.equal(first, expected, `${level}: format copy 1`);
		assert.equal(second, expected, `${level}: format copy 2`);
		assert.equal(m[size - 8][8], true, `${level}: the dark module`);
		// Version information, bit 17 first: a 6 x 3 block beside the top-right finder and its mirror image.
		let topRight = '';
		let bottomLeft = '';
		for (let i = 17; i >= 0; i--) {
			topRight += bit(m[Math.floor(i / 3)][size - 11 + (i % 3)]);
			bottomLeft += bit(m[size - 11 + (i % 3)][Math.floor(i / 3)]);
		}
		assert.equal(topRight, bitsOf(versionBits(code.version), 18), `${level}: version beside the top-right finder`);
		assert.equal(bottomLeft, topRight, `${level}: version beside the bottom-left finder`);
	}
});

test('capacities: the standard\'s table 7, and the smallest version that holds the text', () => {
	for (const [version, level, bytes] of CAPACITY) assert.equal(byteCapacity(version, level), bytes, `${version}-${level}`);
	for (const level of LEVELS) {
		for (const version of [1, 6, 9, 10, 26, 27, 39]) {
			const full = encode(textOf(byteCapacity(version, level)), level);
			assert.equal(full.version, version, `${level}: full version ${version}`);
			assert.equal(full.size, 4 * version + 17);
			assert.equal(full.modules.length, full.size);
			assert.ok(full.modules.every((row) => row.length === full.size));
			assert.equal(encode(textOf(byteCapacity(version, level) + 1), level).version, version + 1, `${level}: one byte more`);
		}
	}
	// A character outside ASCII counts by its UTF-8 bytes: eight é are 16 bytes, nine are 18.
	assert.equal(encode('é'.repeat(8), 'L').version, 1);
	assert.equal(encode('é'.repeat(9), 'L').version, 2);
	assert.equal(encode('', 'M').version, 1);
});

test('alignment table: each version\'s row has the standard\'s shape', () => {
	assert.deepEqual(alignmentCentres(1), []);
	for (let version = 2; version <= 40; version++) {
		const centres = alignmentCentres(version);
		const gaps = centres.slice(1).map((centre, i) => centre - centres[i]);
		const step = gaps[gaps.length - 1];
		assert.equal(centres.length, Math.floor(version / 7) + 2, `version ${version}: how many`);
		assert.equal(centres[0], 6, `version ${version}: first`);
		assert.equal(centres[centres.length - 1], 4 * version + 17 - 7, `version ${version}: last`);
		assert.ok(centres.every((centre) => centre % 2 === 0), `version ${version}: even rows and columns`);
		assert.ok(gaps.slice(1).every((gap) => gap === step), `version ${version}: equal steps after the first`);
		// The first gap takes what is left: narrower than the others, except at version 32, where it is 2 wider.
		assert.ok(gaps[0] > 0 && (gaps[0] <= step || (version === 32 && gaps[0] === step + 2)), `version ${version}: first gap`);
	}
});

test('the room for a mark: at the levels Q and H only, odd, and clear of the finders and the format information', () => {
	for (const level of ['L', 'M']) assert.equal(encode(textOf(60), level).markSide, 0, level);
	for (const level of ['Q', 'H']) {
		for (const version of [2, 5, 6, 7, 8, 9, 10, 13, 15, 22, 40]) {
			const code = encode(textOf(byteCapacity(version, level)), level);
			const name = `version ${version} at ${level}`;
			assert.equal(code.version, version, name);
			assert.equal(code.markSide % 2, 1, `${name}: odd`);
			assert.ok(code.markSide >= 3 && code.markSide <= code.size - 18, `${name}: ${code.markSide} of ${code.size}`);
			// Which codewords a square covers depends on the version alone, so the room does too.
			assert.equal(encode(textOf(byteCapacity(version, level) - 1), level).markSide, code.markSide, `${name}: same room`);
		}
	}
	// At version 13 a third of the code's width would cost one block more than it can correct: the room is smaller.
	const thirteen = encode(textOf(byteCapacity(13, 'H')), 'H');
	assert.ok(thirteen.markSide < Math.ceil(thirteen.size / 3), `version 13: ${thirteen.markSide}`);
});

test('versionFor: the version encode() takes, without making the code; null for what it cannot take', () => {
	for (const level of LEVELS) {
		for (const bytes of [1, 28, 60, 61, 84, 104, 151, 152, 400]) assert.equal(versionFor(textOf(bytes), level), encode(textOf(bytes), level).version, `${bytes} bytes at ${level}`);
		assert.equal(versionFor(textOf(byteCapacity(40, level) + 1), level), null, `${level}: too long`);
	}
	assert.equal(versionFor('\u00e9'.repeat(8), 'L'), versionFor(textOf(16), 'L'), 'bytes are counted, not characters');
	assert.deepEqual([versionFor('a', 'X'), versionFor(undefined, 'L'), versionFor(42, 'L')], [null, null, null]);
});

test('a text too long, an unknown level and no text give a value, never an exception', () => {
	for (const level of LEVELS) {
		const most = byteCapacity(40, level);
		assert.equal(encode(textOf(most), level).version, 40, `${level}: the longest text`);
		const failed = encode(textOf(most + 1), level);
		assert.deepEqual(failed, { error: 'too-long', level, bytes: most + 1, capacity: most }, level);
		assert.equal(failed.modules, undefined);
	}
	assert.deepEqual(encode('a', 'X'), { error: 'bad-level', level: 'X' });
	assert.deepEqual(encode('a', null), { error: 'bad-level', level: 'null' });
	assert.deepEqual(encode(42), { error: 'not-text' });
	assert.deepEqual(encode(undefined), { error: 'not-text' });
	assert.equal(encode('a lone half of a pair: \ud800').version, 2, 'a broken character becomes U+FFFD, three bytes');
	assert.equal(encode('a').level, 'M', 'level M when none is named');
});
