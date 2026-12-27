/**
 * sheetRules.mjs: what the print stylesheet says to a selector, for the tests of a piece whose look or whose breaks
 * are the stylesheet's (its partials: ../../../css/print/). A selector is compared as it is written after the
 * "html[data-pe] " nearly every rule begins with, white space made plain; one that begins with "html" is taken whole
 * (a rule for one of the reader's choices, which stand on the root: "html[data-pe][data-pe-date='off'] .pe-date").
 *
 * HOW TO CHANGE IT
 *   A test that needs the order of the rules or what stands around them reads the partial itself.
 */

import { readFileSync } from 'node:fs';

/** A comma that parts two selectors: none inside an :is() or a :not(). */
const COMMA = /,(?![^(]*\))/;

/** The declarations of every rule that names `selector`, one after the other, as one text; '' where none does. */
export function rulesFor(selector, partial = '_furniture.scss') {
	const css = readFileSync(new URL(`../../../css/print/${partial}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	const plain = (text) => text.replace(/\s+/g, ' ').trim();
	const whole = selector.startsWith('html') ? selector : `html[data-pe] ${selector}`;
	return Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g))
		.filter(([, selectors]) => selectors.split(COMMA).some((one) => plain(one) === whole))
		.map(([, , body]) => plain(body))
		.join(' ');
}
