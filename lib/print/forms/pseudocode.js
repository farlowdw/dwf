/**
 * forms/pseudocode.js: the paper form of a block of pseudocode. The library that draws one comes from
 * outside the site, so when the page prints a block stands on it in one of two ways:
 *   drawn      (selectors.js: embeds.pseudocode) paper needs nothing of the engine for it: the
 *              stylesheet alone sets it for the sheet (_code.scss), and the measure keeps a short block
 *              whole. This form passes it over;
 *   undrawn    (undrawn.pseudocodeSource; offline always, online until the library has come) the page
 *              shows the block's source as the browser draws a bare <pre>: no name on it, a frame left
 *              open where a sheet cuts it, long lines wrapped as they fall. On paper the source becomes a
 *              listing like the site's own (forms/editor.js > listing), so it gets what every listing
 *              gets: its language as the legend, type that fits its longest line, a frame closed on
 *              each sheet, clean cuts.
 * With the source goes the box its component put it in, when that box holds nothing else: a library that
 * comes while the edition is up draws its block in there, and would print it beside the listing. There is
 * no ready(): a print does not wait for an outside host, and a block drawn by then needs nothing.
 * The shape every paper form has is written out in forms/frame.js.
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc.css:968-997   the prototype has rules only, for a drawn block; there is no script part
 *   print-poc.js:929        one of the boxes kept whole when short (measure/boxes.js)
 *
 * HOW TO CHANGE IT
 *   A drawn block's look on paper: the stylesheet. A source's: that of every listing (_code.scss,
 *   fit/code.js). The language it is named by: SOURCE_LANGUAGE. To change when this form runs among
 *   the forms: `order`. A site switches it off with `forms: { pseudocode: false }`.
 */

import { isOurs } from '../page.js';
import { listing } from './editor.js';
import { make, standIn } from './frame.js';

/** The language a block's source is written in, as a code block names it: fit/code.js prints it as the listing's legend. */
const SOURCE_LANGUAGE = 'latex';

/** A block's source as its lines, without the empty lines around it. */
function linesOf(source) {
	return source.textContent.replace(/^\s*\n/, '').trimEnd().split('\n');
}

/** What leaves the sheet with a source: the box around it when that holds nothing else, else the source alone. */
function holderOf(ctx, source) {
	const holder = source.parentElement;
	return holder !== ctx.text && holder.children.length === 1 && holder.textContent.trim() === source.textContent.trim() ? holder : source;
}

export default {
	id: 'pseudocode',
	order: 50,

	find(ctx) {
		return Array.from(ctx.text.querySelectorAll(ctx.sel.undrawn.pseudocodeSource)).filter((source) => !isOurs(source) && !source.closest('[data-pe-hide]') && source.textContent.trim() !== '');
	},

	apply(source, ctx) {
		const lines = linesOf(source).map((line) => make(ctx.doc, 'span', ctx.sel.hooks.docusaurus.codeLineClass, [line, '\n']));
		standIn(ctx, holderOf(ctx, source), listing(ctx, { title: '', lang: SOURCE_LANGUAGE, legend: '', lines }));
	},

	facts(source) {
		return { what: 'source as a listing', lines: linesOf(source).length };
	},
};
