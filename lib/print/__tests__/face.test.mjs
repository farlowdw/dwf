/**
 * face.test.mjs: the face the text is set in (options.js: `face`; css/print/_tokens.scss: --pe-text, --pe-head,
 * --pe-serif). The classic face is a book face of the reader's own system: no file is fetched for it, so none of
 * its names may be a face the site's styles load from a file. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   The faces a system is asked for, in order, are the value of --pe-serif. To set another part of a sheet in the
 *   text's face, give it `var(--pe-text)` and count it at USES; the edition's furniture, its labels and its
 *   listings keep their own, and a rule that names the sans must end in such a piece (LABELS for one that is a
 *   site's or a library's). A face's size: its rules in _tokens.scss, and FACE_GROWS (furniture/title.js); what
 *   they must keep is the test of the line's height below.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { DEFAULTS, OPTIONS, PRESETS, normalize, presetOf, rootAttributes, storable, withPatch, withPreset } from '../options.js';
import { BASE_PT, FACE_GROWS, basePt } from '../furniture/title.js';
import { amount, tokensOf } from './t3-paper.mjs';

const PRINT = new URL('../../../css/print/', import.meta.url);
const STYLES = new URL('../../../css/', import.meta.url);
const read = (folder, name) => readFileSync(new URL(name, folder), 'utf8');
const bare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '');
const tokens = bare(read(PRINT, '_tokens.scss'));
const valueOf = (name, text = tokens) => {
	const found = new RegExp(`${name}:\\s*([^;]+);`).exec(text);
	return found ? found[1].trim() : null;
};
const families = (value) => value.split(',').map((one) => one.trim().replace(/^['"]|['"]$/g, ''));

test('the face is one of the page\'s looks: classic by default, the site\'s own by choice', () => {
	const entry = OPTIONS.find((one) => one.key === 'face');
	assert.deepEqual([entry.values, entry.default, entry.group, entry.css, entry.perPage, Boolean(entry.visit)], [['classic', 'site'], 'classic', 'page', true, false, false]);
	assert.equal(DEFAULTS.face, 'classic');
	assert.equal(normalize({ face: 'gothic' }).face, 'classic', 'a face nobody offers is the default');
	assert.equal(Object.fromEntries(rootAttributes(normalize({ face: 'site' })))['data-pe-face'], 'site', 'the stylesheet is told by the root');
	assert.equal(storable(withPatch(DEFAULTS, { face: 'site' })).face, 'site', 'how the print looks is kept for the session');
	assert.equal(normalize({}, { face: 'site' }).face, 'site', 'a site may start from its own face');
});

test('a starting point leaves the face alone, and a face is not a change from one', () => {
	for (const id of Object.keys(PRESETS)) {
		assert.equal('face' in PRESETS[id], false, id);
		assert.equal(withPreset(id, withPatch(DEFAULTS, { face: 'site' })).face, 'site', id);
		assert.equal(presetOf(withPreset(id, withPatch(DEFAULTS, { face: 'site' }))), presetOf(withPreset(id, DEFAULTS)), id);
		assert.ok(presetOf(withPreset(id, DEFAULTS)).split('+').includes(id), id);
	}
	assert.equal(presetOf(withPatch(DEFAULTS, { face: 'site' })), 'screen');
});

test('the text and its headings are set in the face chosen; the furniture, the labels and the listings in their own', () => {
	assert.equal(valueOf('--pe-text'), 'var(--pe-sans)', 'the site\'s own where the root says nothing');
	assert.equal(valueOf('--pe-head'), 'var(--pe-sans)');
	const classic = /html\[data-pe\]\[data-pe-face='classic'\]\s*\{([^}]*)\}/.exec(tokens);
	assert.ok(classic, 'the rule of the classic face');
	assert.equal(valueOf('--pe-text', classic[1]), 'var(--pe-serif)');
	assert.equal(valueOf('--pe-head', classic[1]), 'var(--pe-serif)');
	const text = /html\[data-pe\] article:not\(\.markdown \*\)\s*\{([^}]*)\}/.exec(bare(read(PRINT, '_type.scss')));
	assert.equal(valueOf('font-family', text[1]), 'var(--pe-text)');
	const heads = bare(read(PRINT, '_headings.scss'));
	const family = /h6\s*\{\s*font-family:\s*([^;]+);/.exec(heads);
	assert.equal(family[1].trim(), 'var(--pe-head) !important');
	// (What is set in the text's face by name, and nothing else: a part that should follow the text inherits it. The
	// title of a page, which on a post stands before the text; the UI library's body text, small print and headings.)
	const USES = { '_tokens.scss': 2, '_type.scss': 1, '_headings.scss': 1, '_furniture.scss': 1, '_components.scss': 3 };
	for (const name of readdirSync(PRINT).filter((one) => one.endsWith('.scss'))) {
		const uses = bare(read(PRINT, name)).match(/var\(--pe-(?:text|head|serif)\)/g) || [];
		assert.equal(uses.length, USES[name] || 0, name);
	}
	const title = /html\[data-pe\] header\[data-pe-head\] h1\s*\{([^}]*)\}/.exec(bare(read(PRINT, '_furniture.scss')));
	assert.equal(valueOf('font-family', title[1]), 'var(--pe-head) !important', 'the title of a post, which stands before the text');
});

/** A selector list cut at the commas outside every bracket. */
function listOf(text) {
	const out = [];
	let depth = 0;
	let from = 0;
	for (let at = 0; at < text.length; at += 1) {
		if ('(['.includes(text[at])) depth += 1;
		else if (')]'.includes(text[at])) depth -= 1;
		else if (text[at] === ',' && depth === 0) {
			out.push(text.slice(from, at));
			from = at + 1;
		}
	}
	return [...out, text.slice(from)].map((one) => one.trim()).filter(Boolean);
}

/** The parts of a selector between its combinators, outside every bracket. */
function partsOf(selector) {
	const out = [];
	let depth = 0;
	let from = 0;
	for (let at = 0; at <= selector.length; at += 1) {
		const sign = selector[at];
		if (sign && '(['.includes(sign)) depth += 1;
		else if (sign && ')]'.includes(sign)) depth -= 1;
		else if (at === selector.length || (depth === 0 && /[\s>+~]/.test(sign))) {
			if (at > from) out.push(selector.slice(from, at));
			from = at + 1;
		}
	}
	return out;
}

/** What may be set in the sans though it is not a piece of the edition's own making: a label of a site or a library. */
const LABELS = ['.page-mark__box', '.MuiTypography-overline', ":where(span):not(:not([class*='overline_']))", ":where(div):not(:not([class*='codeBlockTitle']))", ":where(div):not(:not([class*='admonitionHeading']))"];

test('only the edition\'s furniture and labels name the sans: no rule sets a piece of the text in it', () => {
	const own = (part) => /\.pe-|\[data-pe-/.test(part);
	const made = (part) => /::(before|after)$/.test(part);
	const strays = [];
	let seen = 0;
	for (const name of readdirSync(PRINT).filter((one) => one.endsWith('.scss'))) {
		for (const [, head, body] of bare(read(PRINT, name)).matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
			if (head.trim().startsWith('@')) continue;
			if (!Array.from(body.matchAll(/font(?:-family)?:\s*([^;]+);/g)).some(([, value]) => value.includes('var(--pe-sans)'))) continue;
			for (const selector of listOf(head)) {
				seen += 1;
				const parts = partsOf(selector);
				const last = parts.at(-1);
				if (own(last) || made(last) || LABELS.includes(last) || (parts.length > 1 && own(parts.at(-2)))) continue;
				strays.push(`${name}: ${selector.replace(/\s+/g, ' ')}`);
			}
		}
	}
	assert.ok(seen >= 25, 'the rules were read');
	assert.deepEqual(strays, []);
	// (the filing itself)
	assert.deepEqual(partsOf("html[data-pe] .a > p:not(.b c) [x='1 2']::before"), ['html[data-pe]', '.a', 'p:not(.b c)', "[x='1 2']::before"]);
});

test('the classic face is set a twentieth larger and reads as large; a line is as high in both faces, at every size, in both densities', () => {
	const near = (one, other, most, what) => assert.ok(Math.abs(one - other) <= most, `${what}: ${one} for ${other}`);
	for (const size of ['s', 'm', 'l']) {
		for (const density of ['regular', 'compact']) {
			const site = tokensOf({ size, density, face: 'site' });
			const classic = tokensOf({ size, density, face: 'classic' });
			const px = (tokens, name) => amount(tokens.get(name));
			const what = `${size} ${density}`;
			near(px(classic, '--pe-base') / px(site, '--pe-base'), FACE_GROWS.classic, 1e-9, `${what}, the size`);
			near(px(site, '--pe-base') * 0.75, BASE_PT[size], 1e-9, `${what}, the engine's own number`);
			near(basePt({ size, face: 'classic' }), px(classic, '--pe-base') * 0.75, 1e-9, `${what}, basePt`);
			// (the height of a line of text, of a quotation and of a table, to a hundredth of a px: a sheet holds as many)
			for (const [leading, share] of [['--pe-leading', 1], ['--pe-leading-quote', 1], ['--pe-table-leading', 0.88]]) {
				near(px(classic, '--pe-base') * share * px(classic, leading), px(site, '--pe-base') * share * px(site, leading), 0.01, `${what}, ${leading}`);
			}
			// (the title is as large: its share of a larger text is smaller)
			const share = (tokens) => Number(/^([0-9.]+)em$/.exec(tokens.get('--pe-title-size'))[1]);
			near(px(classic, '--pe-base') * share(classic), px(site, '--pe-base') * share(site), 0.02, `${what}, the title`);
		}
	}
	assert.equal(basePt({ size: 'm', face: 'site' }), 10);
	assert.equal(basePt({}), 10, 'no face said: the site\'s');
	assert.equal(basePt(null), 10);
	assert.equal(basePt({ size: 'm', face: 'classic' }), 10.5);
	// (a text of whole px in the classic face at the middle size, and its line too: 14 px on 20)
	assert.equal(amount(tokensOf({ face: 'classic' }).get('--pe-base')), 14);
	assert.equal(Math.floor(14 * Number(tokensOf({ face: 'classic' }).get('--pe-leading')) * 64) / 64, 20);
});

test('a formula is set by the face: 1.12 of the sans, 1.06 of the classic face, said once', () => {
	assert.equal(tokensOf({ face: 'site' }).get('--pe-math-size'), '1.12');
	assert.equal(tokensOf({ face: 'classic' }).get('--pe-math-size'), '1.06');
	const maths = bare(read(PRINT, '_maths.scss'));
	assert.match(maths, /\.katex \{ font-size: calc\(var\(--pe-math-size\) \* 1em\);/);
	assert.equal((maths.match(/calc\(var\(--pe-base\) \* var\(--pe-math-size\)\)/g) || []).length, 3, 'the three sizes a wide formula may shrink from');
	assert.equal((bare(read(PRINT, '_landscape.scss')).match(/calc\(var\(--pe-base\) \* var\(--pe-math-size\)\)/g) || []).length, 1);
	for (const name of ['_maths.scss', '_landscape.scss']) assert.doesNotMatch(bare(read(PRINT, name)), /1\.12|1\.06/, `${name}: no size of its own`);
});

test('what has the middle weight in the sans takes the next stronger in a face of two weights', () => {
	assert.equal(tokensOf({ face: 'site' }).get('--pe-medium'), '500');
	assert.equal(tokensOf({ face: 'classic' }).get('--pe-medium'), '600');
	const rules = bare(read(PRINT, '_dropdowns-tabs.scss'));
	assert.equal((rules.match(/font-weight: var\(--pe-medium\)/g) || []).length, 3, 'a folded row, a folded line, the title of a dropdown left shut');
});

test('the figures of a table are of one width in every face', () => {
	const table = /html\[data-pe\] \.theme-doc-markdown table\s*\{([^}]*)\}/.exec(bare(read(PRINT, '_tables.scss')));
	assert.equal(valueOf('font-variant-numeric', table[1]), 'lining-nums tabular-nums');
});

test('the classic face is the reader\'s own: none of its names is a face the styles load from a file', () => {
	const serif = families(valueOf('--pe-serif'));
	assert.equal(serif.at(-1), 'serif', 'a system with none of them still sets a serif');
	assert.ok(serif.length >= 6, 'more than one system is named');
	assert.equal(new Set(serif.map((one) => one.toLowerCase())).size, serif.length);
	// (Palatino as each system names it first; a face with lining figures before one with old-style figures)
	assert.deepEqual(serif.slice(0, 3), ['pe-slash', 'Palatino Linotype', 'Palatino']);
	assert.ok(serif.indexOf('Noto Serif') < serif.indexOf('Georgia'));
	// (The first name is one sign: the slash, from faces of the reader's own system by name, never from a file.)
	const slashes = (bare(read(PRINT, '_type.scss')).match(/@font-face\s*\{[^}]*\}/g) || []).filter((block) => valueOf('font-family', block) === "'pe-slash'");
	assert.equal(slashes.length, 4, 'upright and italic, in two weights');
	for (const block of slashes) {
		assert.match(valueOf('src', block), /^local\('Palatino-[A-Za-z]+'\)$/);
		assert.equal(valueOf('unicode-range', block), 'U+2F');
	}
	assert.deepEqual(slashes.map((block) => `${valueOf('font-weight', block)} ${valueOf('font-style', block)}`).sort(), ['400 italic', '400 normal', '700 italic', '700 normal']);
	const loaded = new Set();
	const walk = (folder) => {
		for (const entry of readdirSync(folder, { withFileTypes: true })) {
			const at = new URL(entry.name + (entry.isDirectory() ? '/' : ''), folder);
			if (entry.isDirectory()) walk(at);
			else if (/\.s?css$/.test(entry.name)) {
				for (const block of bare(readFileSync(at, 'utf8')).match(/@font-face\s*\{[^}]*\}/g) || []) {
					const name = valueOf('font-family', block);
					// (a face that is asked of the system by name loads no file)
					if (name && /url\(/.test(block)) loaded.add(families(name)[0].toLowerCase());
				}
			}
		}
	};
	walk(STYLES);
	assert.ok(loaded.size > 0, 'the styles do load faces from files (the test reads them)');
	for (const name of serif) assert.equal(loaded.has(name.toLowerCase()), false, name);
});
