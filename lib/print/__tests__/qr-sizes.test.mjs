/**
 * qr-sizes.test.mjs: the printed sizes of the edition's QR codes, and the facts they were settled on. The codes
 * were read back from real PDFs (headless print to PDF, renderings at 300, 150, 100 and 72 dpi, the Mac's own
 * barcode reader, clean and after damage that stands for a phone camera on paper: blur, a turn, a tilt, noise,
 * lowered contrast). After moderate damage, codes with READS_FROM_PX pixels a module or more read 1,885 times in
 * 1,888 (at 150, 100 and 72 dpi; the three misses, title codes at 3.05 and 3.41 pixels, read when framed a few
 * pixels otherwise), and smaller ones 470 times in 3,120, whatever the level, version or ground. So a code is as
 * large as its own address needs for modules of that width on the dark sheet's plate, whose four modules of quiet
 * zone make the modules smallest (../qr/address.js). Run with `npm run test:shared`.
 *
 * WHAT THE SITE'S MARK COSTS
 *   Read back once more when every card's code got the mark: ten pages of the main site and of the lab, each on the
 *   light sheet and on the dark one, 85 codes a tone (10 title blocks; 75 cards: videos, a sound, frames, documents,
 *   tables, animations, editors), and the same pages with the plain codes the cards had before. Read / tried:
 *                                   marked: white  plate      plain cards: white  plate
 *     300 dpi, clean                     85/85      85/85                  85/85      85/85
 *     300 dpi, moderate or heavy         680/680    680/680                680/680    680/680
 *     150 dpi, clean                     85/85      85/85                  85/85      85/85
 *     150 dpi, moderate                  338/340    336/340                340/340    337/340
 *     100 dpi, clean                     85/85      85/85                  85/85      85/85
 *     72 dpi, clean                      68/85      44/85                  84/85      42/85
 *   No reading was wrong (12,240 in all). What is lost is reserve: at 150 dpi after heavy damage 54 and 16 of 340 are
 *   read, against 76 and 19 (the short address of a video had modules of 4.78 pixels as a plain code, and has 4.06).
 *   Where a spot of the code is worn or stained the mark's levels help: 20 addresses on the plate, a disc over the code
 *   at each of four places clear of its corner squares, 150 dpi, moderate, read of 320: a disc of 0.18 of the width
 *   marked at H 303 and at Q 305, plain at L 319; of 0.24 of it 301, 304 and 286; of 0.3 of it 295, 264 and 58.
 *
 * H OR Q, IN A BOX OF ONE SIZE
 *   The same address at both levels, drawn as large as its box: H has more modules, so narrower ones.
 *     clean paper   58 addresses. 300 dpi: every one read at both. 150 dpi, moderate: H 229 of 232, Q 232. 72 dpi,
 *                   clean: H 31 of 58, Q 49.
 *     a spot on it  30 addresses, six places, 300 and 150 dpi, clean and moderate. Read of 1,440 with 6 hundredths of
 *                   the code under the spot: H 1,431, Q 1,421; with 9: 1,407 and 1,231; with 12: 1,355 and 868; with
 *                   15: 1,170 and 305.
 *   So a card's code stands at H wherever that costs its card no height (../qr/address.js, THE RULE).
 *
 * HOW TO CHANGE IT
 *   A new size, level, quiet zone or mark share is read back first, the same way, on the plate too, where the
 *   modules are smallest; then the
 *   numbers below change together with the stylesheet (_furniture.scss, _tokens.scss), forms/frame.js and
 *   qr/address.js. The longest addresses are counted afresh when a page of the main site gets a longer one.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { encode } from '../qr/encode.js';
import { MARK_SHARE, MARK_SHARE_MAX, QUIET_ON_PLATE, markArea } from '../qr/draw.js';
import { MODULE_IN, codeTo, inchesFor } from '../qr/address.js';
import { CODE_PLACE, EDITOR_PLACE, GRID_PLACE, NOTED_GRID_PLACE } from '../forms/frame.js';
import { formsView } from './formsPage.mjs';

/** The title block's code (level H with the site's mark, or M without), in inches. */
const TITLE_IN = 1.16;

/** The box of a card's code at the least, and the widest code of a card there is (on the dark sheet, its plate), in inches. */
const CARD_LEAST_IN = 0.86;
const CARD_MOST_IN = 1.24;

/** The codes a card may have, by their versions: the longest address of each in bytes, with the site's mark and without. */
const LONGEST = { marked: [34, 44, 58, 64, 74, 86, 108, 130, 151], plain: [32, 53, 78, 106, 134, 154, 192, 230, 271] };

/** The room between the title and the code: the header's right padding is the code plus this. */
const TITLE_GAP_IN = 0.23;

/** Measured: the module size, in pixels at 150 dpi, from which the codes read after moderate damage (see above). */
const READS_FROM_PX = 2.85;
const DPI = 150;

/** The quiet zone on the dark sheet's plate, in modules (draw.js): the standard's four on each side. */
const PLATE_QUIET = 4;

/** The longest addresses of the main site's lab build, in bytes: a page's (title block) and a spot's (cards; opened with a slash at its page's end). */
const LONGEST_PAGE = 87;
const LONGEST_SPOT = 106;

const stylesheet = (name) => fs.readFileSync(new URL(`../../../css/print/${name}`, import.meta.url), 'utf8');

/** The declarations of the rule whose selector list ends with `selector`. */
function ruleOf(text, selector) {
	const at = text.indexOf(`${selector} {`);
	assert.ok(at >= 0, `${selector} has a rule`);
	return text.slice(at + selector.length + 2, text.indexOf('}', at));
}

/** A length in inches from a declaration of a rule, or null. */
function inches(body, property) {
	const found = new RegExp(`(?:^|[;\\s])${property}:\\s*(?:0 0 )?([\\d.]+)in\\b`).exec(body);
	return found ? Number(found[1]) : null;
}

/** An address of `bytes` bytes on a neutral host: the version depends on the length alone (byte mode). */
const addressOf = (bytes) => {
	const start = 'https://example.com/docs/';
	return start + 'a'.repeat(bytes - start.length);
};

/** Pixels a module at `dpi` for a code `inchesWide` across, quiet zone included, on the plate. */
const modulePx = (matrix, inchesWide, dpi = DPI) => (inchesWide * dpi) / (matrix.size + 2 * PLATE_QUIET);

/** Pixels a module at 150 dpi of a code as it is drawn: the picture's box is as many of its units wide, a module each. */
const drawnPx = (svg) => (Number.parseFloat(svg.getAttribute('width')) * DPI) / Number(svg.getAttribute('viewBox').split(' ')[2]);

/** A context for an enter with these options, on a site with a mark or without. */
function contextFor(options, mark) {
	const view = formsView();
	if (mark) view.contextFor().cache.set('qr:mark', { address: 'data:image/svg+xml;base64,TUFSSw==', making: null });
	return view.contextFor(options);
}

test('the stylesheet prints the title block\'s code at the size settled, and the title keeps clear of it', () => {
	const text = stylesheet('_furniture.scss');
	assert.equal(inches(ruleOf(text, 'html[data-pe] .pe-mast-qr'), 'width'), TITLE_IN);
	const svg = ruleOf(text, 'html[data-pe] .pe-mast-qr svg');
	assert.deepEqual([inches(svg, 'width'), inches(svg, 'height')], [TITLE_IN, TITLE_IN]);
	const header = ruleOf(text, 'html[data-pe] header[data-pe-head]');
	assert.equal(Math.round(inches(header, 'padding-right') * 100), Math.round((TITLE_IN + TITLE_GAP_IN) * 100));
});

test('cards print their codes at the size settled, the engine and the stylesheet alike: a larger code tells its box', () => {
	const tokens = stylesheet('_tokens.scss');
	assert.equal(inches(tokens, '--pe-qr'), CARD_LEAST_IN);
	assert.deepEqual([CODE_PLACE.least, CODE_PLACE.most], [CARD_LEAST_IN, CARD_MOST_IN]);
	const text = stylesheet('_paper-forms.scss');
	assert.match(ruleOf(text, 'html[data-pe] .pe-online-qr'), /flex: 0 0 var\(--pe-qr\);/);
	assert.match(ruleOf(text, 'html[data-pe] .pe-online-qr svg'), /width: var\(--pe-qr\); height: var\(--pe-qr\);/);
	assert.match(ruleOf(text, 'html[data-pe] .pe-video-poster::before'), /height: calc\(var\(--pe-qr\) \+ 14pt\);/, 'a still is as high as its card');
	assert.equal(/\.pe-(?:online|mast)-qr[^{}]*\{[^{}]*[\d.]+in/.test(text), false, 'no card has a size of its own there');
});

test('the padding a code is drawn over is the padding the stylesheet gives its line: over the code, under it and at its right', () => {
	const text = stylesheet('_paper-forms.scss');
	const paddingOf = (selector) => /padding: ([^;]+);/.exec(ruleOf(text, selector))[1].split(' ').map(Number.parseFloat);
	const inPoints = ({ room, beside }) => [room, beside].map((length) => Math.round(length * 72 * 1000) / 1000);
	assert.deepEqual([paddingOf('html[data-pe] .pe-online').slice(0, 3), inPoints(CODE_PLACE)], [[7, 8, 7], [7, 8]]);
	assert.deepEqual([paddingOf('html[data-pe] .pe-editor .pe-online').slice(0, 3), inPoints(EDITOR_PLACE)], [[5, 8, 5], [5, 8]]);
	assert.deepEqual([paddingOf('html[data-pe] .pe-grid .pe-online:has(svg[overflow])'), inPoints(GRID_PLACE)], [[5, 0], [5, 0]]);
	// (of the gap under a grid, not beside it: a margin is not printed at the end of a sheet, and what was drawn over it was cut)
	assert.equal(ruleOf(text, 'html[data-pe] .pe-grid:has(.pe-online-qr svg[overflow])').trim(), 'margin-bottom: calc(var(--pe-gap) - 5pt);');
	// (a code that its box holds has nothing to keep clear of: a site with plain codes prints its tables as it did)
	assert.deepEqual([paddingOf('html[data-pe] .pe-grid .pe-online'), /margin: ([^;]+);/.exec(ruleOf(text, 'html[data-pe] .pe-grid'))[1]], [[5, 0, 0], '2pt 0 var(--pe-gap)']);
	const gaps = [...stylesheet('_tokens.scss').matchAll(/--pe-gap: ([\d.]+)pt/g)].map(([, points]) => Number(points));
	assert.ok(gaps.length > 0 && Math.min(...gaps) > 5, `${gaps}: every gap holds them`);
});

test('beside the line that says how many of a grid\'s rows are printed a code may rise as high as that line is, with the space over it, and the line\'s own words keep clear of it', () => {
	const note = ruleOf(stylesheet('_tables.scss'), 'html[data-pe] .theme-doc-markdown .pe-grid-more');
	const [, over] = /margin: ([\d.]+)pt 0 0 !important;/.exec(note);
	const [, size, leading] = /font: 400 ([\d.]+)pt\/([\d.]+) /.exec(note);
	assert.ok(Math.abs((NOTED_GRID_PLACE.room + NOTED_GRID_PLACE.above) * 72 - (Number(over) + Number(size) * Number(leading))) < 1e-6);
	assert.equal(ruleOf(stylesheet('_paper-forms.scss'), 'html[data-pe] .pe-grid .pe-grid-more + .pe-online:has(svg[overflow])').trim(), 'padding: 0 0 5pt;', 'the card has no room of its own over the code there');
	assert.deepEqual({ ...NOTED_GRID_PLACE, above: undefined }, { ...GRID_PLACE, above: undefined });
	assert.ok(inches(note, 'padding-right') >= CARD_MOST_IN, 'the widest code there is');
	// The two are one box that no sheet's edge cuts, a box in a line: siteBoxes.test.mjs.
});

test('on the dark sheet the stylesheet\'s ground is for a code that fills its box: one drawn over its edges has a plate of its own, and half a pixel of that ground stood out beside it', () => {
	const grounds = stylesheet('_tones.scss').split('\n').filter((line) => line.includes('.pe-online-qr') && line.includes('background'));
	assert.deepEqual(grounds, ['html[data-pe][data-pe-tone=\'dark\'] .pe-online-qr svg:not([overflow]) { background: var(--pe-qr-plate); border-radius: 2pt; }']);
	const overflowOf = (mark, place) => codeTo(contextFor({ tone: 'dark' }, mark), addressOf(LONGEST_SPOT), place, 'QR').svg.getAttribute('overflow');
	for (const place of [CODE_PLACE, EDITOR_PLACE, GRID_PLACE, NOTED_GRID_PLACE]) assert.deepEqual([true, false].map((mark) => overflowOf(mark, place)), ['visible', null]);
});

test('no code is printed with modules too narrow to be read, on the plate either; the largest is a version 10', () => {
	assert.deepEqual([MODULE_IN * DPI, QUIET_ON_PLATE], [READS_FROM_PX, PLATE_QUIET]);
	for (const [kind, lengths] of Object.entries(LONGEST)) for (const tone of ['light', 'dark']) {
		const ctx = contextFor({ tone }, kind === 'marked');
		for (const place of [CODE_PLACE, EDITOR_PLACE, GRID_PLACE, NOTED_GRID_PLACE]) for (const bytes of lengths) {
			const { svg, version, marked } = codeTo(ctx, addressOf(bytes), place, 'QR');
			assert.equal(marked, kind === 'marked', `${bytes} bytes`);
			assert.ok(drawnPx(svg) >= READS_FROM_PX - 1e-3, `version ${version}, ${kind}, ${tone}: ${drawnPx(svg).toFixed(3)} px a module`);
		}
	}
	assert.equal(inchesFor(10), CARD_MOST_IN);
});

test('the longest page address: version 9 at level H with room for the mark, and modules that read after damage', () => {
	const text = addressOf(LONGEST_PAGE);
	assert.equal(Buffer.byteLength(text), LONGEST_PAGE);
	const marked = encode(text, 'H');
	assert.deepEqual([marked.level, marked.version, marked.size], ['H', 9, 53]);
	const area = markArea(marked, MARK_SHARE);
	assert.ok(area !== null && area.side <= marked.markSide, 'the mark fits the room the version spares');
	assert.deepEqual([MARK_SHARE, MARK_SHARE_MAX], [0.22, 0.3], 'the shares the read-back used');
	assert.ok(modulePx(marked, TITLE_IN) >= READS_FROM_PX, `${modulePx(marked, TITLE_IN).toFixed(2)} px a module at ${DPI} dpi`);
	// the six pages read back carry versions 5 to 8 at H: all have more room than this
	const plain = encode(text, 'M');
	assert.deepEqual([plain.version, plain.markSide], [6, 0], 'without the mark: level M, no room for one');
	assert.ok(modulePx(plain, TITLE_IN) > modulePx(marked, TITLE_IN));
});

test('the longest spot address: with the mark version 8 at level Q, in a box 0.08in larger than the least, without it version 5 at level L', () => {
	const text = addressOf(LONGEST_SPOT);
	const marked = codeTo(contextFor({ tone: 'dark' }, true), text, CODE_PLACE, 'QR');
	assert.deepEqual([marked.level, marked.version, marked.inches, marked.marked], ['Q', 8, 0.94, true]);
	const matrix = encode(text, 'Q');
	assert.equal(matrix.version, 8);
	assert.ok(markArea(matrix, MARK_SHARE).side <= matrix.markSide, 'the mark fits the room the version spares');
	assert.ok(drawnPx(marked.svg) >= READS_FROM_PX, `${drawnPx(marked.svg).toFixed(2)} px a module at ${DPI} dpi`);
	const plain = codeTo(contextFor({ tone: 'dark' }, false), text, CODE_PLACE, 'QR');
	assert.deepEqual([plain.level, plain.version, plain.inches, plain.marked], ['L', 5, CARD_LEAST_IN, false]);
	const card = encode(text, 'L');
	assert.ok(modulePx(card, plain.inches) >= READS_FROM_PX, `${modulePx(card, plain.inches).toFixed(2)} px a module at ${DPI} dpi`);
	// what the read-back found at the sizes before: under the measure on the plate
	assert.ok(modulePx(card, 0.62) < READS_FROM_PX && modulePx(encode(addressOf(LONGEST_PAGE), 'H'), 0.82) < READS_FROM_PX);
});
