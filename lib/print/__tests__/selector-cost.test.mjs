/**
 * selector-cost.test.mjs: the print styles (shared/css/print/) hold no selector the browser would try on every
 * element of the page for the sake of a few. A page of formulas has 160 000 elements, and its style is reckoned
 * several times while it is dressed and counted, so one such selector costs milliseconds each time (_print.scss
 * says how a browser files its rules: WHAT A SELECTOR COSTS). The styles are read as text here; what a selector
 * matches is for a real page. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A rule for a piece of the theme with a made-up class name (docItemCol_x1y2) names its tag, in the writing
 *   PART shows. A piece that is a <span> gains nothing by it (formulas are made of spans): its name goes in SPANS.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const FOLDER = new URL('../../../css/print/', import.meta.url);

/** The theme's pieces that are spans, asked for by their class name alone. */
const SPANS = ['codeLineNumber', 'codeLineContent', 'admonitionIcon'];

/** How a piece of the theme is asked for: only elements of its tag are tried, and the selector weighs what `[class*='name']` does. */
const PART = /^:where\([a-z]+\):not\(:not\(\[class\*='[\w-]+'\]\)\)/;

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

/** The last part of a selector: what stands after its last combinator outside every bracket. */
function lastOf(selector) {
	let depth = 0;
	let from = 0;
	for (let at = 0; at < selector.length; at += 1) {
		if ('(['.includes(selector[at])) depth += 1;
		else if (')]'.includes(selector[at])) depth -= 1;
		else if (depth === 0 && /[\s>+~]/.test(selector[at])) from = at + 1;
	}
	return selector.slice(from);
}

/** Every selector of the print styles: { file, selector, last }. */
function selectors() {
	const out = [];
	for (const file of readdirSync(FOLDER).filter((name) => name.endsWith('.scss'))) {
		const css = readFileSync(new URL(file, FOLDER), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/url\("[^"]*"\)/g, 'url()');
		for (const [, head] of css.matchAll(/([^{};]+)\{/g)) {
			if (head.trim().startsWith('@')) continue;
			for (const selector of listOf(head)) out.push({ file, selector, last: lastOf(selector) });
		}
	}
	return out;
}

/** A compound without what stands in the brackets of its functions: its own tag, names and attributes. */
const own = (compound) => compound.replace(/\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, '');

/** The selector a compound holds that is one :where() and nothing else; null for any other. */
function whole(compound) {
	const inner = /^:where\(([^]*)\)$/.exec(compound);
	const [one, ...more] = inner ? listOf(inner[1]) : [];
	return one && !more.length && own(compound) === ':where' ? one : null;
}

/**
 * What a browser files a rule under, by its last compound: an id or a class, else its last attribute, else its tag;
 * '*' where it has none of them and every element is tried. A selector written whole inside :where(), so that it
 * weighs nothing, is filed by its own last part (measured: 200 such rules on a page of 120 000 elements took 64 ms,
 * as many as with none; filed under nothing they took 900).
 */
function filedUnder(compound) {
	const inner = whole(compound);
	if (inner) return filedUnder(lastOf(inner));
	const text = own(compound);
	const names = text.replace(/\[[^\]]*\]/g, '');
	if (/[.#]/.test(names)) return 'name';
	const attributes = [...text.matchAll(/\[([\w-]+)/g)].map(([, name]) => name);
	if (attributes.length) return attributes.pop();
	return /^[a-z]/.test(names) || PART.test(compound) ? 'tag' : '*';
}

test('no print rule is tried on every element with a class: a piece of the theme is asked for by its tag as well', () => {
	const all = selectors();
	assert.ok(all.length > 500, 'the styles were read');
	const costly = all.filter(({ last }) => filedUnder(last) === 'class' && !SPANS.some((name) => last.includes(`'${name}'`)));
	assert.deepEqual(costly.map(({ file, selector }) => `${file}: ${selector}`), []);
	assert.ok(all.filter(({ last }) => PART.test(last)).length >= 16, 'the writing is in use');
});

test('no print rule asks every element what it holds: a :has() stands on an element with a name, an attribute or a tag', () => {
	const costly = selectors().filter(({ last }) => /:has\(/.test(last) && ['*', 'class'].includes(filedUnder(last)));
	assert.deepEqual(costly.map(({ file, selector }) => `${file}: ${selector}`), []);
});

test('the filing the two tests above reckon with', () => {
	const cases = {
		'.pe-card': 'name',
		'#__docusaurus': 'name',
		"[class*='docRoot']": 'class',
		"main[class*='docMainContainer']": 'class',
		"[class*='trigger_'][aria-expanded]": 'aria-expanded',
		"main:not(:not([class*='docMainContainer']))": 'tag',
		":where(div):not(:not([class*='docRoot']))": 'tag',
		'li:last-child': 'tag',
		':has(> .pe-video)': '*',
		'*::before': '*',
		':where(html[data-pe] .theme-doc-markdown [data-pe-empty])': 'data-pe-empty',
		':where(main .markdown)': 'name',
		':where(ul, ol)': '*',
	};
	for (const [compound, under] of Object.entries(cases)) assert.equal(filedUnder(compound), under, compound);
});
