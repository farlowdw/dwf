/**
 * told.mjs: a test's watch on the rule the count's kept layout rests on (../measure/settle.js, measurer()):
 * between two measures the page is changed only through the ledger, which tells whoever watches BEFORE the
 * change is made. A layout that stands is taken away at that word. A change made past the ledger is made under
 * a layout that still stands: the layout then puts back what it saved, over the change, or is read stale.
 *
 * HOW TO USE IT
 *   const guard = toldGuard(ctx); call guard.measured(why) where the test's measure starts and guard.done()
 *   when the step under test has returned. Both throw at the first change nobody was told of.
 *
 * HOW TO CHANGE IT
 *   What counts as "the page" is picture(): the document's text and every inline style. When the engine
 *   starts to write something else between two measures (a property of a node, say), add it to picture()
 *   so a write of that kind past the ledger fails a test too.
 */

import assert from 'node:assert/strict';
import { pageText } from './fakeDom.mjs';

/** The page with every inline style: two equal texts mean an equal page. */
function picture(doc) {
	const styles = [];
	const walk = (node) => {
		if (node.nodeType !== 1) return;
		styles.push(node.style ? node.style.cssText : '');
		for (const child of node.childNodes) walk(child);
	};
	walk(doc.documentElement);
	return `${pageText(doc)}\n${styles.join('|')}`;
}

/** Watches ctx.ledger and ctx.doc from now on. */
export function toldGuard(ctx) {
	let last = null; // the page at the last measure
	let told = false; // since then
	let broken = null;
	const same = () => picture(ctx.doc) === last;
	// (The ledger lets no watcher stop a change, so a watcher's own failure is kept for the next check.)
	ctx.ledger.watch(() => {
		if (last !== null && !told && !same() && !broken) broken = 'the page was changed before the ledger told of a change: a layout that stood was still up';
		told = true;
	});
	const check = (when) => {
		if (broken) assert.fail(`${when}: ${broken}`);
		if (last !== null && !told) assert.ok(same(), `${when}: the page was changed past the ledger since the last measure`);
	};
	return {
		measured(why = 'a measure') {
			check(`before the measure "${why}"`);
			last = picture(ctx.doc);
			told = false;
		},
		done() {
			check('at the end');
		},
	};
}
