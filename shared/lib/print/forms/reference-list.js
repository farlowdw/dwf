/**
 * forms/reference-list.js: the paper form of the site's list of references (the shared BibRef
 * component with listAll): a number and an entry for each work, and at the entry's end a link that
 * says only that one can go there, with the sign of a window that opens. On paper those are dead
 * words, on the one page that is about nothing but the works: 22 entries ended in the same word, and
 * no address was printed. Here the address itself stands in their place, and the list is set as the
 * edition sets its own list of works cited (furniture/references.js). The shape every paper form has
 * is written out in forms/frame.js.
 *
 * WHAT IS DONE
 *   The address: the link is left off the sheet (data-pe-skip, so that it is not numbered either when
 *   the links are printed as notes) and the address follows it, as a link of the edition's own: a
 *   reader of the PDF can still go there. An entry without a link has nothing to print in its place.
 *   The list: the number stands beside its entry and not over it (data-pe-work on both, drawn by the
 *   stylesheet). With a line of its own for each number the addresses took a sheet more than the dead
 *   words had; so the list takes less, and an entry is one piece: its address is never on another
 *   sheet than the work.
 *
 * HOW TO CHANGE IT
 *   Which element is a number: workNumber in selectors.js (the entry is the element after it, and its
 *   last link is the work's, as furniture/references.js reads the same list). Where an address may
 *   break: printUrl() in forms/frame.js. How it looks: _components.scss.
 */

import { isOurs } from '../page.js';
import { make, pageUrl, printUrl } from './frame.js';

/** The link to the work of an entry, its last one, or null. */
function linkOf(entry, ctx) {
	const links = Array.from(entry.querySelectorAll(ctx.sel.html.link));
	return links.length > 0 ? links[links.length - 1] : null;
}

export default {
	id: 'referencelist',
	order: 38,

	find: (ctx) => Array.from(ctx.text.querySelectorAll(ctx.sel.shared.workNumber)).filter((number) => !isOurs(number) && number.nextElementSibling),

	apply(number, ctx) {
		const { doc, ledger } = ctx;
		const entry = number.nextElementSibling;
		ledger.attr(number, 'data-pe-work', 'number');
		ledger.attr(entry, 'data-pe-work', 'entry');
		const link = linkOf(entry, ctx);
		if (!link) return;
		// (an address of the site's own is written from its root: on paper it is the page's own on the web, wherever this copy is read)
		const url = new URL(link.getAttribute('href'), pageUrl(ctx)).href;
		const address = make(doc, 'a', null, [printUrl(doc, url)]);
		address.setAttribute('href', url);
		ledger.attr(link, 'data-pe-skip', '');
		ledger.insert(make(doc, 'i', 'pe-url', [address]), link.parentElement, link.nextSibling);
	},

	facts(number) {
		return { what: number.nextElementSibling.querySelector('.pe-url') ? 'its address printed' : 'no address' };
	},
};
