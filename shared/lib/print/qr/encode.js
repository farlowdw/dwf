/**
 * qr/encode.js: turns a text into the modules of a QR code (ISO/IEC 18004), so that a printed page can lead
 * its reader back to the live page: the title block's code and the small codes on the paper forms' cards.
 * Pure: no DOM, no window, nothing fetched. draw.js makes the picture. Tests: ../__tests__/qr-encode.test.mjs.
 *
 * WHAT IT MAKES
 *   encode(text, level) -> { modules, size, version, level, mask, markSide }
 *     modules[y][x] is true for a dark module: size x size modules, without the quiet zone (draw.js adds it).
 *     level is 'L', 'M', 'Q' or 'H' (about 7, 15, 25 or 30% of the code may be lost and still read; 'M' when
 *     left out). version is the smallest of the 40 that holds the text. mask is the one of the eight that the
 *     standard's four penalty rules score lowest; a tie goes to the lower number.
 *     markSide is the side, in modules, of the largest square in the middle that a mark may cover (draw.js):
 *     at the levels Q and H only (0 below them), never more than MARK_BUDGET of what any block can correct, and
 *     clear of the finders and the format information. Which codewords a square covers depends on the version, not
 *     on the text: at version 13 and level H a square a third as wide as the code covers 12 codewords of a block
 *     that can correct 11.
 *   versionFor(text, level) -> the version encode() would take, without making the code, or null when none holds the
 *     text. byteCapacity(version, level) -> the bytes a version holds.
 *   Byte mode only: an address is short, and the other modes would save little. The text goes in as UTF-8 with
 *   no ECI header, which readers guess; an address in its percent-encoded form (what `new URL(x).href` gives)
 *   is plain ASCII, which every reader reads the same.
 *   Nothing here throws. A text no version holds at that level, an unknown level and anything but a string give
 *   { error: 'too-long' | 'bad-level' | 'not-text', ... } with no modules: the caller prints the address alone.
 *
 * HOW TO CHANGE IT
 *   ECC_BLOCKS and ALIGNMENT are typed from the standard's tables 9 and E.1; everything else is computed (the
 *   capacities, the Reed-Solomon divisors, the format and version information with their BCH codes). A change
 *   to a table, a mask or the penalty is proven the way the first version was: every version at every level
 *   drawn large and read back by a real reader, the text it gives equal to the text put in. The matrices in
 *   ../__tests__/fixtures/qr-prototype.json were drawn by the print edition's first encoder for levels L and M;
 *   a change that alters them is read back the same way before that file is written again from encode().
 */

/** The four error-correction levels, in the order of the columns of ECC_BLOCKS. */
export const LEVELS = Object.freeze(['L', 'M', 'Q', 'H']);

/** The levels a mark may be laid over. Below them half of what a block can correct is too little for one of the usual size (draw.js, MARK_SHARE). */
const MARK_LEVELS = Object.freeze(['Q', 'H']);

/** The two bits each level writes into the format information. */
const LEVEL_BITS = Object.freeze({ L: 0b01, M: 0b00, Q: 0b11, H: 0b10 });

/** The largest version: 177 x 177 modules. */
const MAX_VERSION = 40;

/**
 * The share of what a block can correct that a mark may cost. Half leaves the other half for a worn or coarse
 * print: about what level M gives a code that carries no mark.
 */
const MARK_BUDGET = 0.5;

/** Modules from each edge that hold the finders, their separators and the format information. */
const CORNER = 9;

/**
 * For versions 1 to 40, one pair per level in LEVELS: [error-correction codewords in each block, blocks].
 * The standard's table 9. When the codewords do not split evenly, the last blocks hold one data codeword more.
 */
const ECC_BLOCKS = [
	// L         M          Q          H
	[[7, 1], [10, 1], [13, 1], [17, 1]], // 1
	[[10, 1], [16, 1], [22, 1], [28, 1]], // 2
	[[15, 1], [26, 1], [18, 2], [22, 2]], // 3
	[[20, 1], [18, 2], [26, 2], [16, 4]], // 4
	[[26, 1], [24, 2], [18, 4], [22, 4]], // 5
	[[18, 2], [16, 4], [24, 4], [28, 4]], // 6
	[[20, 2], [18, 4], [18, 6], [26, 5]], // 7
	[[24, 2], [22, 4], [22, 6], [26, 6]], // 8
	[[30, 2], [22, 5], [20, 8], [24, 8]], // 9
	[[18, 4], [26, 5], [24, 8], [28, 8]], // 10
	[[20, 4], [30, 5], [28, 8], [24, 11]], // 11
	[[24, 4], [22, 8], [26, 10], [28, 11]], // 12
	[[26, 4], [22, 9], [24, 12], [22, 16]], // 13
	[[30, 4], [24, 9], [20, 16], [24, 16]], // 14
	[[22, 6], [24, 10], [30, 12], [24, 18]], // 15
	[[24, 6], [28, 10], [24, 17], [30, 16]], // 16
	[[28, 6], [28, 11], [28, 16], [28, 19]], // 17
	[[30, 6], [26, 13], [28, 18], [28, 21]], // 18
	[[28, 7], [26, 14], [26, 21], [26, 25]], // 19
	[[28, 8], [26, 16], [30, 20], [28, 25]], // 20
	[[28, 8], [26, 17], [28, 23], [30, 25]], // 21
	[[28, 9], [28, 17], [30, 23], [24, 34]], // 22
	[[30, 9], [28, 18], [30, 25], [30, 30]], // 23
	[[30, 10], [28, 20], [30, 27], [30, 32]], // 24
	[[26, 12], [28, 21], [30, 29], [30, 35]], // 25
	[[28, 12], [28, 23], [28, 34], [30, 37]], // 26
	[[30, 12], [28, 25], [30, 34], [30, 40]], // 27
	[[30, 13], [28, 26], [30, 35], [30, 42]], // 28
	[[30, 14], [28, 28], [30, 38], [30, 45]], // 29
	[[30, 15], [28, 29], [30, 40], [30, 48]], // 30
	[[30, 16], [28, 31], [30, 43], [30, 51]], // 31
	[[30, 17], [28, 33], [30, 45], [30, 54]], // 32
	[[30, 18], [28, 35], [30, 48], [30, 57]], // 33
	[[30, 19], [28, 37], [30, 51], [30, 60]], // 34
	[[30, 19], [28, 38], [30, 53], [30, 63]], // 35
	[[30, 20], [28, 40], [30, 56], [30, 66]], // 36
	[[30, 21], [28, 43], [30, 59], [30, 70]], // 37
	[[30, 22], [28, 45], [30, 62], [30, 74]], // 38
	[[30, 24], [28, 47], [30, 65], [30, 77]], // 39
	[[30, 25], [28, 49], [30, 68], [30, 81]], // 40
];

/** The centres of the alignment patterns, the same list for rows and columns, for versions 1 to 40 (table E.1). */
const ALIGNMENT = [
	[], // 1
	[6, 18], // 2
	[6, 22], // 3
	[6, 26], // 4
	[6, 30], // 5
	[6, 34], // 6
	[6, 22, 38], // 7
	[6, 24, 42], // 8
	[6, 26, 46], // 9
	[6, 28, 50], // 10
	[6, 30, 54], // 11
	[6, 32, 58], // 12
	[6, 34, 62], // 13
	[6, 26, 46, 66], // 14
	[6, 26, 48, 70], // 15
	[6, 26, 50, 74], // 16
	[6, 30, 54, 78], // 17
	[6, 30, 56, 82], // 18
	[6, 30, 58, 86], // 19
	[6, 34, 62, 90], // 20
	[6, 28, 50, 72, 94], // 21
	[6, 26, 50, 74, 98], // 22
	[6, 30, 54, 78, 102], // 23
	[6, 28, 54, 80, 106], // 24
	[6, 32, 58, 84, 110], // 25
	[6, 30, 58, 86, 114], // 26
	[6, 34, 62, 90, 118], // 27
	[6, 26, 50, 74, 98, 122], // 28
	[6, 30, 54, 78, 102, 126], // 29
	[6, 26, 52, 78, 104, 130], // 30
	[6, 30, 56, 82, 108, 134], // 31
	[6, 34, 60, 86, 112, 138], // 32
	[6, 30, 58, 86, 114, 142], // 33
	[6, 34, 62, 90, 118, 146], // 34
	[6, 30, 54, 78, 102, 126, 150], // 35
	[6, 24, 50, 76, 102, 128, 154], // 36
	[6, 28, 54, 80, 106, 132, 158], // 37
	[6, 32, 58, 84, 110, 136, 162], // 38
	[6, 26, 54, 82, 110, 138, 166], // 39
	[6, 30, 58, 86, 114, 142, 170], // 40
].map((centres) => Object.freeze(centres));

/** The eight masks: true where a module that holds data is flipped. x is the column, y the row. */
const MASKS = [
	(x, y) => (x + y) % 2 === 0,
	(x, y) => y % 2 === 0,
	(x, y) => x % 3 === 0,
	(x, y) => (x + y) % 3 === 0,
	(x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
	(x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
	(x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
	(x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** A finder pattern seen across its middle: dark, light, three dark, light, dark. */
const FINDER_LIKE = [true, false, true, true, true, false, true];

/** The side of a version's symbol, in modules. */
const sideOf = (version) => 4 * version + 17;

/** The centres of a version's alignment patterns (the same list for rows and columns). */
export function alignmentCentres(version) {
	return ALIGNMENT[version - 1];
}

/**
 * The modules a version leaves for codewords once its function patterns are drawn: the three finders with their
 * separators (64 each), the two timing patterns, the format information and the dark module (31), the alignment
 * patterns (25 each, less the 5 that each one on a timing pattern shares with it) and the version information.
 */
function codewordModules(version) {
	const side = sideOf(version);
	const n = ALIGNMENT[version - 1].length;
	const alignment = n === 0 ? 0 : 25 * (n * n - 3) - 5 * 2 * (n - 2);
	return side * side - 3 * 64 - 2 * (side - 16) - 31 - alignment - (version >= 7 ? 2 * 18 : 0);
}

/** [error-correction codewords in each block, blocks] for a version and level. */
const eccOf = (version, level) => ECC_BLOCKS[version - 1][LEVELS.indexOf(level)];

/** The data codewords a version holds at a level: all its codewords less the error correction. */
function dataCodewords(version, level) {
	const [ecc, blocks] = eccOf(version, level);
	return Math.floor(codewordModules(version) / 8) - ecc * blocks;
}

/** The bits of the character count in byte mode: 8 up to version 9, then 16. */
const countBits = (version) => (version <= 9 ? 8 : 16);

/** The longest text, in UTF-8 bytes, that a version holds at a level (the 4 bits of the mode and the count first). */
export function byteCapacity(version, level) {
	return Math.floor((dataCodewords(version, level) * 8 - 4 - countBits(version)) / 8);
}

/** The data codewords: byte mode, the count, the bytes, the terminator, then padding up to the version's capacity. */
function dataPart(bytes, version, level) {
	const capacity = dataCodewords(version, level) * 8;
	const bits = [];
	const put = (value, length) => {
		for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
	};
	put(0b0100, 4);
	put(bytes.length, countBits(version));
	for (const byte of bytes) put(byte, 8);
	put(0, Math.min(4, capacity - bits.length));
	put(0, (8 - (bits.length % 8)) % 8);
	for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) put(pad, 8);
	const codewords = [];
	for (let i = 0; i < bits.length; i += 8) codewords.push(bits.slice(i, i + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
	return codewords;
}

/** Multiplies two numbers in GF(256) with the standard's polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d). */
function gfMultiply(x, y) {
	let z = 0;
	for (let i = 7; i >= 0; i--) {
		z = (z << 1) ^ ((z >>> 7) * 0x11d);
		z ^= ((y >>> i) & 1) * x;
	}
	return z;
}

/** The Reed-Solomon generator polynomial of a degree, (x - 1)(x - 2)(x - 4)..., without its leading 1. */
function rsDivisor(degree) {
	const result = new Array(degree).fill(0);
	result[degree - 1] = 1;
	let root = 1;
	for (let i = 0; i < degree; i++) {
		for (let j = 0; j < degree; j++) {
			result[j] = gfMultiply(result[j], root);
			if (j + 1 < degree) result[j] ^= result[j + 1];
		}
		root = gfMultiply(root, 0x02);
	}
	return result;
}

/** A block's error-correction codewords: the remainder of its polynomial divided by the generator. */
function rsRemainder(data, divisor) {
	const result = new Array(divisor.length).fill(0);
	for (const byte of data) {
		const factor = byte ^ result.shift();
		result.push(0);
		divisor.forEach((coefficient, i) => {
			result[i] ^= gfMultiply(coefficient, factor);
		});
	}
	return result;
}

/**
 * Splits the data into the level's blocks, adds each block's error correction, and interleaves them all:
 * { codewords, blockOf }, blockOf[i] being the block codeword i belongs to.
 */
function interleaved(data, version, level) {
	const [ecc, blocks] = eccOf(version, level);
	const total = Math.floor(codewordModules(version) / 8);
	const shortBlocks = blocks - (total % blocks);
	const shortData = Math.floor(total / blocks) - ecc;
	const divisor = rsDivisor(ecc);
	const parts = [];
	for (let i = 0, start = 0; i < blocks; i++) {
		const block = data.slice(start, start + shortData + (i < shortBlocks ? 0 : 1));
		start += block.length;
		parts.push({ data: block, ecc: rsRemainder(block, divisor) });
	}
	const codewords = [];
	const blockOf = [];
	const take = (codeword, block) => {
		codewords.push(codeword);
		blockOf.push(block);
	};
	for (let i = 0; i <= shortData; i++) {
		parts.forEach((part, b) => {
			if (i < part.data.length) take(part.data[i], b); // a short block has no codeword at shortData
		});
	}
	for (let i = 0; i < ecc; i++) parts.forEach((part, b) => take(part.ecc[i], b));
	return { codewords, blockOf };
}

/** The 15 bits of format information for a level and mask: 5 data bits, their BCH(15,5) code, the standard's XOR. */
export function formatBits(level, mask) {
	const data = (LEVEL_BITS[level] << 3) | mask;
	let rem = data;
	for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
	return ((data << 10) | rem) ^ 0x5412;
}

/** The 18 bits of version information (versions 7 and up): the version and its BCH(18,6) code. */
export function versionBits(version) {
	let rem = version;
	for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
	return (version << 12) | rem;
}

/** Sets a module of a function pattern, which the data and the masks leave alone. */
function setFixed(grid, x, y, dark) {
	grid.dark[y][x] = dark;
	grid.fixed[y][x] = true;
}

/** Writes the format information twice: around the top-left finder, and split between the other two. */
function drawFormat(grid, level, mask) {
	const { size } = grid;
	const bits = formatBits(level, mask);
	const bit = (i) => ((bits >>> i) & 1) === 1;
	for (let i = 0; i <= 5; i++) setFixed(grid, 8, i, bit(i));
	setFixed(grid, 8, 7, bit(6));
	setFixed(grid, 8, 8, bit(7));
	setFixed(grid, 7, 8, bit(8));
	for (let i = 9; i < 15; i++) setFixed(grid, 14 - i, 8, bit(i));
	for (let i = 0; i < 8; i++) setFixed(grid, size - 1 - i, 8, bit(i));
	for (let i = 8; i < 15; i++) setFixed(grid, 8, size - 15 + i, bit(i));
	setFixed(grid, 8, size - 8, true); // the dark module
}

/** Writes the version information twice, beside the top-right and the bottom-left finders (versions 7 and up). */
function drawVersion(grid, version) {
	if (version < 7) return;
	const bits = versionBits(version);
	for (let i = 0; i < 18; i++) {
		const dark = ((bits >>> i) & 1) === 1;
		const across = grid.size - 11 + (i % 3);
		const down = Math.floor(i / 3);
		setFixed(grid, across, down, dark);
		setFixed(grid, down, across, dark);
	}
}

/** The function patterns: timing, the finders with their separators, alignment, format and version information. */
function drawFunctionPatterns(grid, version, level) {
	const { size } = grid;
	for (let i = 0; i < size; i++) {
		setFixed(grid, 6, i, i % 2 === 0);
		setFixed(grid, i, 6, i % 2 === 0);
	}
	for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
		for (let dy = -4; dy <= 4; dy++) {
			for (let dx = -4; dx <= 4; dx++) {
				const ring = Math.max(Math.abs(dx), Math.abs(dy));
				const x = cx + dx;
				const y = cy + dy;
				if (x >= 0 && x < size && y >= 0 && y < size) setFixed(grid, x, y, ring !== 2 && ring !== 4);
			}
		}
	}
	const centres = ALIGNMENT[version - 1];
	const last = centres.length - 1;
	centres.forEach((cy, i) => centres.forEach((cx, j) => {
		if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return; // on a finder
		for (let dy = -2; dy <= 2; dy++) {
			for (let dx = -2; dx <= 2; dx++) setFixed(grid, cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
		}
	}));
	drawFormat(grid, level, 0); // reserves the format modules; each mask writes its own
	drawVersion(grid, version);
}

/**
 * Writes the codewords' bits into the modules no function pattern holds, two columns at a time in a zigzag,
 * and notes in grid.owner which codeword each module holds (-1 for the rest).
 */
function placeCodewords(grid, codewords) {
	const { size } = grid;
	grid.owner = Array.from({ length: size }, () => new Array(size).fill(-1));
	let bit = 0;
	for (let right = size - 1; right >= 1; right -= 2) {
		if (right === 6) right = 5; // the vertical timing pattern's column holds no data
		const upward = ((right + 1) & 2) === 0;
		for (let step = 0; step < size; step++) {
			const y = upward ? size - 1 - step : step;
			for (const x of [right, right - 1]) {
				if (grid.fixed[y][x] || bit >= codewords.length * 8) continue;
				grid.dark[y][x] = ((codewords[bit >>> 3] >>> (7 - (bit & 7))) & 1) === 1;
				grid.owner[y][x] = bit >>> 3;
				bit++;
			}
		}
	}
}

/**
 * The side of the largest square in the middle that a mark may cover (see markSide in the header): the square
 * grows two modules at a time while no block has more codewords under it than MARK_BUDGET of what it can correct.
 */
function markRoom(grid, blockOf, ecc) {
	const { size, owner } = grid;
	const budget = Math.floor(Math.floor(ecc / 2) * MARK_BUDGET);
	let room = 0;
	for (let side = 1; side <= size - 2 * CORNER; side += 2) {
		const start = (size - side) / 2;
		const lost = new Map(); // block -> the codewords of it under the square
		for (let y = start; y < start + side; y++) {
			for (let x = start; x < start + side; x++) {
				const codeword = owner[y][x];
				if (codeword < 0) continue;
				if (!lost.has(blockOf[codeword])) lost.set(blockOf[codeword], new Set());
				lost.get(blockOf[codeword]).add(codeword);
			}
		}
		if ([...lost.values()].some((codewords) => codewords.size > budget)) break;
		room = side;
	}
	return room;
}

/** Flips the data modules a mask names; applying it twice puts them back. */
function applyMask(grid, mask) {
	for (let y = 0; y < grid.size; y++) {
		for (let x = 0; x < grid.size; x++) {
			if (!grid.fixed[y][x] && MASKS[mask](x, y)) grid.dark[y][x] = !grid.dark[y][x];
		}
	}
}

/** Penalty rule 1 on one line: 3 for a run of five modules of one colour, and 1 for each module more. */
function runPenalty(line) {
	let score = 0;
	let run = 1;
	for (let i = 1; i <= line.length; i++) {
		if (i < line.length && line[i] === line[i - 1]) {
			run++;
			continue;
		}
		if (run >= 5) score += run - 2;
		run = 1;
	}
	return score;
}

/**
 * Penalty rule 3 on one line: 40 for a finder look-alike with four light modules before it, and 40 more with four
 * light modules after it. Beyond the edge counts as light, as the quiet zone is. This is the prototype's reading of
 * the rule. Some encoders count whole runs in the ratio 1:1:3:1:1 at any scale instead, and so pick another mask
 * for about a third of texts; both codes read, as a reader takes the mask from the format information.
 */
function finderPenalty(line) {
	const light = (i) => i < 0 || i >= line.length || !line[i];
	let score = 0;
	for (let i = 0; i + FINDER_LIKE.length <= line.length; i++) {
		if (!FINDER_LIKE.every((dark, k) => line[i + k] === dark)) continue;
		if (light(i - 1) && light(i - 2) && light(i - 3) && light(i - 4)) score += 40;
		if (light(i + 7) && light(i + 8) && light(i + 9) && light(i + 10)) score += 40;
	}
	return score;
}

/** The four penalty rules over a whole symbol; the mask with the lowest total is the one kept. */
function penalty(dark) {
	const size = dark.length;
	const columns = dark.map((_, x) => dark.map((row) => row[x]));
	let score = 0;
	for (const line of dark.concat(columns)) score += runPenalty(line) + finderPenalty(line);
	// Rule 2: 3 for each 2 x 2 square of one colour.
	for (let y = 0; y + 1 < size; y++) {
		for (let x = 0; x + 1 < size; x++) {
			const colour = dark[y][x];
			if (colour === dark[y][x + 1] && colour === dark[y + 1][x] && colour === dark[y + 1][x + 1]) score += 3;
		}
	}
	// Rule 4: 10 for each step of 5% that the share of dark modules lies away from half.
	const total = size * size;
	const darkCount = dark.reduce((count, row) => count + row.filter(Boolean).length, 0);
	return score + 10 * (Math.ceil(Math.abs(darkCount * 20 - total * 10) / total) - 1);
}

/** The smallest version that holds a number of bytes at a level, or null. */
function versionHolding(bytes, level) {
	let version = 1;
	while (version <= MAX_VERSION && byteCapacity(version, level) < bytes) version++;
	return version > MAX_VERSION ? null : version;
}

/** The version encode() takes for a text at a level, or null when it takes none. */
export function versionFor(text, level) {
	return typeof text === 'string' && LEVELS.includes(level) ? versionHolding(new TextEncoder().encode(text).length, level) : null;
}

/** The modules of a QR code for a text at a level, or { error } when there can be none (see the header). */
export function encode(text, level = 'M') {
	if (typeof text !== 'string') return { error: 'not-text' };
	if (!LEVELS.includes(level)) return { error: 'bad-level', level: String(level) };
	const bytes = new TextEncoder().encode(text);
	const version = versionHolding(bytes.length, level);
	if (version === null) return { error: 'too-long', level, bytes: bytes.length, capacity: byteCapacity(MAX_VERSION, level) };
	const grid = { size: sideOf(version) };
	grid.dark = Array.from({ length: grid.size }, () => new Array(grid.size).fill(false));
	grid.fixed = Array.from({ length: grid.size }, () => new Array(grid.size).fill(false));
	drawFunctionPatterns(grid, version, level);
	const { codewords, blockOf } = interleaved(dataPart(bytes, version, level), version, level);
	placeCodewords(grid, codewords);
	const markSide = MARK_LEVELS.includes(level) ? markRoom(grid, blockOf, eccOf(version, level)[0]) : 0;
	let mask = 0;
	let lowest = Infinity;
	for (let candidate = 0; candidate < MASKS.length; candidate++) {
		applyMask(grid, candidate);
		drawFormat(grid, level, candidate);
		const score = penalty(grid.dark);
		if (score < lowest) {
			lowest = score;
			mask = candidate;
		}
		applyMask(grid, candidate);
	}
	applyMask(grid, mask);
	drawFormat(grid, level, mask);
	return { modules: grid.dark, size: grid.size, version, level, mask, markSide };
}
