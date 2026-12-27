/**
 * styleBlocks.mjs: every stylesheet of the shared folder read as blocks, for the tests that ask which rules there are
 * for something and what each of them hangs on. No test itself. (Partials as plain rules, one selector at a time, with
 * what a selector weighs: printCss.mjs.)
 *
 * HOW TO CHANGE IT
 *   blocksOf() knows blocks in blocks, @-rules, and signs in quotes; not a sheet written by indents, nor a value that
 *   is put together of others (#{...}): a test that needs these reads the stylesheet the site builds.
 */

import { readdirSync, readFileSync } from 'node:fs';

const SHARED = new URL('../../../', import.meta.url);

/** A stylesheet's text without its comments. */
export const plain = (css) => css.replace(/\/\*[^]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** Every stylesheet of the shared folder: [its path in there, its text without comments]. */
export const SHEETS = readdirSync(SHARED, { recursive: true }).filter((name) => /\.s?css$/.test(name)).map((name) => [name, plain(readFileSync(new URL(name, SHARED), 'utf8'))]);

/** Text cut at the signs `isCut` names, outside brackets and quotes; the parts trimmed, none empty. */
export function cutAt(text, isCut) {
	const out = [''];
	let depth = 0;
	let quote = '';
	for (const char of text) {
		if (quote) quote = char === quote ? '' : quote;
		else if (char === '"' || char === '\'') quote = char;
		else if ('(['.includes(char)) depth += 1;
		else if (')]'.includes(char)) depth -= 1;
		if (!quote && depth === 0 && isCut(char)) out.push('');
		else out[out.length - 1] += char;
	}
	return out.map((one) => one.trim()).filter(Boolean);
}

/** The selectors of a list, one by one. */
export const selectorsOf = (head) => cutAt(head, (char) => char === ',');

/** The parts of a selector between its combinators: the last one says which element it is for. */
export const partsOf = (selector) => cutAt(selector, (char) => /[\s>+~]/.test(char));

/** The blocks of a stylesheet, those in others too: [{ head, own (its declarations), above (the heads around it) }]. */
export function blocksOf(css) {
	const found = [];
	const open = [];
	let text = '';
	let quote = '';
	for (const char of css) {
		if (quote) quote = char === quote ? '' : quote;
		else if (char === '"' || char === '\'') quote = char;
		if (quote || !'{};'.includes(char)) {
			text += char;
			continue;
		}
		if (char === '{') {
			const block = { head: text.trim().replace(/\s+/g, ' '), own: [], above: open.map((one) => one.head) };
			found.push(block);
			open.push(block);
		} else {
			if (text.trim() && open.length) open.at(-1).own.push(text.trim());
			if (char === '}') open.pop();
		}
		text = '';
	}
	return found;
}

/** The value a block gives a property, as it is written; null where it gives none (the last one where it gives several). */
export function given(block, property) {
	const values = block.own.map((one) => one.split(/\s*:\s*([^]*)/)).filter(([name]) => name === property).map(([, value]) => value);
	return values.length ? values.at(-1) : null;
}
