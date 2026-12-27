/**
 * b4c-styles.test.mjs: attacks on what the stylesheet says of tables (css/print/_tables.scss), beside the cases of
 * tables.test.mjs: a rule that is outweighed by another partial's, a mark no rule knows, a cell its author keeps on one
 * line, the parts of a formula, a piece of code set as a block, a table written in JSX, a form on a landscape sheet.
 * A case marked todo shows a fault that stands: the reason says what is seen on the sheet. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   RULES holds every rule of the print styles, with its weight as a browser reckons it ([ids, classes, tags]; :is(), :not()
 *   and :has() weigh what the heaviest they hold does, :where() nothing). touching() gives the rules that may set a
 *   property on an element of a tag (by the tag, or by no tag at all, at the end of their selector). What a rule looks
 *   like on paper no test here can say. When a fault is cured its case goes on without the todo.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { said } from './cascade.mjs';
import { h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const FOLDER = new URL('../../../css/print/', import.meta.url);
const ENGINE = new URL('../', import.meta.url);
const TEXT = 'html[data-pe] .theme-doc-markdown ';

/** Where a bracket that opens at `at` closes. */
function closing(text, at) {
	let depth = 0;
	for (let i = at; i < text.length; i += 1) {
		if ('(['.includes(text[i])) depth += 1;
		if (')]'.includes(text[i])) depth -= 1;
		if (depth === 0) return i;
	}
	return text.length;
}

/** A text cut at the characters `isCut` says yes to, outside every bracket. */
function cutAt(text, isCut) {
	const out = [''];
	for (let i = 0; i < text.length; i += 1) {
		if ('(['.includes(text[i])) {
			const end = closing(text, i);
			out[out.length - 1] += text.slice(i, end + 1);
			i = end;
		} else if (isCut(text[i])) out.push('');
		else out[out.length - 1] += text[i];
	}
	return out.map((one) => one.trim()).filter(Boolean);
}
const listOf = (selectors) => cutAt(selectors, (char) => char === ',');
const partsOf = (selector) => cutAt(selector, (char) => /[\s>+~]/.test(char));
const heavier = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

/** The weight of a selector. */
function weigh(selector) {
	const all = [0, 0, 0];
	const add = (more) => more.forEach((n, i) => { all[i] += n; });
	for (const part of partsOf(selector)) {
		for (let rest = part; rest;) {
			const [word] = /^(?:::?[\w-]+|[.#]?[\w-]+|\*|\[|.)/.exec(rest);
			let end = word.length;
			if (word === '[') {
				end = closing(rest, 0) + 1;
				add([0, 1, 0]);
			} else if (word.startsWith('#')) add([1, 0, 0]);
			else if (word.startsWith('.')) add([0, 1, 0]);
			else if (word.startsWith('::')) add([0, 0, 1]);
			else if (word.startsWith(':')) {
				const inside = rest[end] === '(' ? rest.slice(end + 1, closing(rest, end)) : null;
				if (inside !== null) end += inside.length + 2;
				if (/^:(is|not|has)$/.test(word)) add(listOf(inside).map(weigh).sort(heavier).pop());
				else if (word !== ':where') add([0, 1, 0]);
			} else if (/^\w/.test(word)) add([0, 0, 1]);
			rest = rest.slice(end);
		}
	}
	return all;
}

const RULES = readdirSync(FOLDER).filter((name) => name.endsWith('.scss')).flatMap((file) => {
	const css = readFileSync(new URL(file, FOLDER), 'utf8').replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/url\("[^"]*"\)/g, 'url()');
	return Array.from(css.matchAll(/([^{};]+)\{([^{}]*)\}/g)).flatMap(([, selectors, body], at) => (
		listOf(selectors).map((selector) => ({ file, at, selector, weight: weigh(selector), body: body.trim() }))
	));
});
/** What the table styles declare for a selector under the edition's text. */
const declared = (selector) => RULES.filter((rule) => rule.file === '_tables.scss' && rule.selector === TEXT + selector).map(({ body }) => body).join(' ');
/**
 * The rules that may set one of these properties on an element of a tag, the class names it has given. (Not those for the
 * boxes an author drew, which weigh an id: measure/siteBoxes.js goes into no table and no line of text.)
 */
const touching = (tag, properties, names = []) => RULES.filter(({ selector, body }) => {
	if (selector.includes('#pe-a') || !new RegExp(`(?:^|[;\\s])(?:${properties})\\s*:`).test(body)) return false;
	const last = partsOf(selector).pop();
	const [, inWhere, plain] = /^(?::where\(([a-z]+)\)|([a-z][\w-]*))/.exec(last) || [];
	const own = last.replace(/:(?:is|not|has|where)\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\)/g, '');
	if (/::|#/.test(own) || (inWhere || plain || tag) !== tag) return false;
	return (own.match(/\.[\w-]+/g) || []).every((name) => names.includes(name.slice(1)));
});

test('the weights are a browser\'s', () => {
	for (const [selector, weight] of [
		['html[data-pe] .a > td:last-child', [0, 3, 2]], ['a:not(#b, .c d) ::before', [1, 0, 2]], [':where(.a #b) *', [0, 0, 0]],
		['.a:is([style*=\'x:y\'], [style*=\'x: y\']) + th', [0, 2, 1]], ['table:not(:has(> thead)) > tr', [0, 0, 3]],
	]) assert.deepEqual(weigh(selector), weight, selector);
});

test('every mark the two pieces for tables put on a table, a row or a cell is known to the print styles', () => {
	const written = new Set(['fit/tables.js', 'fit/columns.js'].flatMap((file) => (
		Array.from(readFileSync(new URL(file, ENGINE), 'utf8').matchAll(/ledger\.attr\([^']*'(data-pe-[\w-]+)'/g), ([, name]) => name)
	)));
	assert.ok(written.size >= 9, `${[...written]}`);
	for (const name of written) assert.ok(RULES.some(({ selector }) => new RegExp(`\\[${name}[\\]~=]`).test(selector)), name);
});

test('no rule of another partial gives the last cell of a table its padding back, fitted or not', () => {
	for (const cell of ['td', 'th']) {
		const [own] = RULES.filter(({ selector }) => selector === `${TEXT}table ${cell}:last-child`);
		const fitted = RULES.find(({ selector }) => selector === `${TEXT}table[data-pe-fit] ${cell}:last-child`);
		for (const rule of touching(cell, 'padding|padding-right|padding-inline|padding-inline-end')) {
			if (rule === own || rule === fitted || rule.selector.includes('thead')) continue;
			const beaten = rule.selector.includes('[data-pe-fit]') ? fitted : own;
			assert.ok(heavier(beaten.weight, rule.weight) > 0, `${rule.file}: ${rule.selector}`);
		}
	}
	// (the heading row's own rule sets its top alone)
	assert.doesNotMatch(declared('table thead th'), /padding(?:-right|-inline)?:/);
});

test('the type of a heading, which its gutter after a column set flush right is counted in, is set in one place', () => {
	const sizes = touching('th', 'font-size|font').filter(({ selector }) => /\bth\b/.test(selector));
	assert.deepEqual(sizes.map(({ selector }) => selector), [`${TEXT}table thead th`]);
	const flush = ":is([style*='text-align:right'], [style*='text-align: right'])";
	const [body, head] = ['table', 'table thead'].map((table) => RULES.find(({ selector }) => selector === `${TEXT}${table} :is(th, td)${flush} + th`));
	assert.match(body.body, /^padding-left: 0\.6em !important;$/, 'a row\'s name in the body is in the type of its cells');
	assert.ok(heavier(head.weight, body.weight) > 0);
});

test('the tint of a piece of code adds nothing above and below its letters, in a cell as in the text: with a part of a px they stand off the line', () => {
	const { doc } = fakeView();
	const codeIn = (...tags) => {
		const code = h(doc, 'code', {}, 'a_name');
		h(doc, 'html', { 'data-pe': '' }, h(doc, 'div', { class: 'theme-doc-markdown' }, tags.reduceRight((inside, tag) => h(doc, tag, {}, inside), code)));
		return code;
	};
	for (const place of [['p'], ['table', 'tbody', 'tr', 'td'], ['table', 'thead', 'tr', 'th'], ['table', 'tbody', 'tr', 'td', 'ul', 'li']]) {
		const code = codeIn(...place);
		assert.deepEqual(['padding-top', 'padding-bottom'].map((side) => said(code, side)), ['0', '0'], place.join(' > '));
	}
});

test('what a formula lays over a sign is placed by one rule, in a cell and in a quotation alike, and none outweighs it', () => {
	const rules = RULES.filter(({ selector }) => /\.vbox\b/.test(selector));
	assert.deepEqual(rules.map(({ selector }) => selector), [`${TEXT}:is(table, blockquote) .katex:not(.katex-display *) .vbox`]);
	for (const rule of touching('span', 'line-height|margin|margin-block|margin-top|margin-bottom|font')) {
		if (rule === rules[0] || !/katex|\*$/.test(rule.selector)) continue;
		assert.ok(heavier(rules[0].weight, rule.weight) > 0, `${rule.file}: ${rule.selector}`);
	}
});

test('the note under a data grid\'s table has a rule that reaches it as the engine writes it, and no rule that reaches any <div> outweighs that', () => {
	// (A rule and a tag that part company say nothing: the rule asked for a <p>, the engine wrote a <div>, and the note stood in the text's type on the table's last rule.)
	const [, tag] = /make\(ctx\.doc, '([a-z]+)', 'pe-grid-more'/.exec(readFileSync(new URL('forms/grid.js', ENGINE), 'utf8'));
	const reaching = touching(tag, 'margin|font', ['pe-grid-more']).filter(({ selector }) => partsOf(selector).pop().includes('.pe-grid-more'));
	assert.equal(reaching.length, 1, 'said once');
	const [own] = reaching;
	assert.match(own.body, /^margin: 4pt 0 0 !important; font: /);
	// (a rule for the edition whose last part is a tag and no more; the print button's, for the screen, asks for no edition)
	const bare = ({ selector }) => selector.startsWith('html[data-pe]') && !/[.:[]/.test(partsOf(selector).pop());
	const others = touching(tag, 'margin|margin-top|margin-block|font|font-size|line-height').filter(bare);
	assert.deepEqual(others.filter((rule) => heavier(rule.weight, own.weight) >= 0).map(({ selector }) => selector), []);
	assert.ok(touching('p', 'margin|font-size|line-height').filter(bare).some((rule) => heavier(rule.weight, weigh('html[data-pe] .pe-grid-more')) >= 0), 'a class alone is outweighed by the text\'s own paragraphs');
});

test('a list, a paragraph and a listing that something follows in a cell have a space under them', () => {
	for (const tag of ['p', 'ul', 'ol']) assert.match(declared(`table :is(td, th) > ${tag}`), /^margin: 0 0 var\(--pe-item-p-gap\) !important;$/);
	const [gap] = RULES.filter(({ file, body }) => file === '_tokens.scss' && /--pe-item-p-gap:/.test(body)).map(({ body }) => /--pe-item-p-gap: ([\d.]+)pt/.exec(body)[1]);
	assert.ok(gap > 0);
	for (const rule of touching('ul', 'margin|margin-bottom').filter(({ selector }) => !/table|li\b/.test(selector) && /\bul$/.test(selector))) {
		const [own] = RULES.filter(({ selector }) => selector === `${TEXT}table :is(td, th) > ul`);
		assert.ok(heavier(own.weight, rule.weight) > 0 || !/!important/.test(rule.body), `${rule.file}: ${rule.selector}`);
	}
});

test('a cell that its author keeps on one line stays on it: the edition says how the lines of a cell are broken, not that they are', () => {
	for (const cell of ['td', 'th']) assert.match(declared(`table ${cell}`), /\btext-wrap-style: pretty;/);
	for (const rule of touching('td', 'text-wrap|text-wrap-mode|white-space').filter(({ selector }) => /table/.test(selector))) {
		// (but where its table has no room for that: fit/tables.js)
		assert.match(rule.selector, /table\[data-pe-rewrap\]/, `${rule.file}: ${rule.selector}`);
	}
});

test('the parts of a formula stand on one line on the sheet: where they have no leading each is set as text, not as a box', () => {
	// (Chrome sets a box with a line of its own on a whole px of the sheet, by its top. Without a leading that top is its
	// strut's, another part of a px over the line for every part of the formula: the "1)/2" of "n(n - 1)/2" was printed
	// 0.9px over the rest. A script that reads the page finds them even, so no other test here could see it.)
	const flat = RULES.filter(({ selector, body }) => partsOf(selector).pop().startsWith('.katex:') && /\bline-height: 0;/.test(body));
	assert.deepEqual(flat.map(({ selector }) => selector), [`${TEXT}:is(table, blockquote) .katex:not(.katex-display *)`]);
	const parts = RULES.filter(({ selector, body }) => partsOf(selector).pop().startsWith('.base') && /\bdisplay:/.test(body));
	for (const { selector } of flat) {
		const own = parts.find((rule) => rule.selector === `${selector} > .katex-html > .base`);
		assert.match(own ? own.body : 'no rule', /\bdisplay: inline;/);
		for (const rule of parts) assert.ok(rule === own || /\bdisplay: inline;/.test(rule.body) || heavier(own.weight, rule.weight) > 0, rule.selector);
	}
});

test('a piece of code that is a block of its own in a cell keeps its lines apart', () => {
	// (the engine tells it by how it is shown: fit/tables.js)
	assert.match(declared('table code[data-pe-block]'), /^line-height: var\(--pe-code-leading\);/);
	// (and where it does not, no rule for code in a cell prints its lines on top of each other)
	const rules = touching('code', 'line-height').filter((rule) => /\btable\b/.test(rule.selector));
	assert.ok(rules.length > 0);
	for (const { selector, body } of rules) assert.match(body, /line-height: (?:1\b|var\(|round\()/, selector);
});

test('a table to be filled in that is written in JSX has rows a pen can write in as well', () => {
	const [body, jsx] = ['> tbody > tr', '> tr'].map((rows) => declared(`table[data-pe-form] ${rows} > td`));
	assert.match(jsx, /\bheight: 21pt;/);
	assert.equal(jsx, body);
});

test('a form its reader turns to a landscape sheet has the columns that were chosen for the pen', () => {
	const fixed = RULES.filter(({ file, selector, body }) => file === '_tables.scss' && /\[data-pe-widths\]/.test(selector) && /--pe-col\b/.test(body));
	assert.ok(fixed.length > 0);
	assert.ok(fixed.some(({ selector }) => !/:not\(\.pe-land \*\)/.test(selector) || /data-pe-form/.test(selector)), fixed.map(({ selector }) => selector).join('\n'));
});
