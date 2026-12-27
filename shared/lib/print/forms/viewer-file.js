/**
 * forms/viewer-file.js: what a page says by itself of the PDF an embedded viewer shows: which file it is and, once the
 * viewer has opened it, how many pages it has, their paper and its size. It is read at the moment it is asked, from
 * what is there already: nothing is fetched, opened or waited for, so the card of a document (forms/document.js) costs
 * a page nothing. It only reads. Tests: ../__tests__/viewer-file.test.mjs.
 *
 *   viewersOf(ctx)       the viewers of the page's text
 *   fileOf(ctx, viewer)  { address, name, total, wpt, hpt, bytes }, or null where the page does not say which file it is
 *     address, name      the file's address in full; its own name, without the build's hash ('' for one that is no
 *                        address on the web)
 *     total              how many pages it has; 0 where that is not known
 *     wpt, hpt           its first page as it is shown, in points; 0 where that is not known
 *     bytes              the file's whole size; 0 where that is not known
 *
 * WHICH FILE
 *   1. React's own record of the viewer's box, a few steps up from it, where the component was given the file. It is
 *      there from the start and it is exact, but private to React: a React that keeps it another way gives no address,
 *      and nothing else happens. (React keeps two records of a component and writes to them in turn. Where the two name
 *      two files, the site has just given the viewer another one: the file the page fetched last is the one it shows.)
 *   2. Else what the page fetched: the newest PDF files are the viewers', in page order, once every viewer shows its
 *      pages. (A viewer opens its file only once it has been on screen; before that the newest file may be one of a page
 *      seen earlier.) The first such answer is kept for the page view: drawing a document's pages fetches its file
 *      again, and the newest fetches are then in another order.
 *
 * WHAT IS KNOWN OF IT
 *   The number of pages and the first page's size are the viewer's own, from the same record, a few steps down: known
 *   once the reader has had the viewer on screen, and only of the file the page gave it (a reader may open a file of
 *   their own in it). The size in bytes is what the browser says of the page's own fetch of the file. The file itself
 *   is never opened here: that takes pdf.js, which only the choice to print pages is worth.
 *
 * HOW TO CHANGE IT
 *   The names in the record: selectors.js (HOOKS.pdfViewer). How far it is followed: RECORD_STEPS. One more thing the
 *   card should say: a field here, and the card's line in forms/document.js.
 */

import { isOurs } from '../page.js';
import { kept, reactRecord } from './frame.js';

/** How many steps up from a viewer's box the component that was given the file may stand, and how many down the one that shows it: both are 3 away, one more allows for a wrapper. */
const RECORD_STEPS = 4;

/** At most this many components are looked at inside a viewer's box (some ten stand at these depths). */
const LOOKED_AT = 200;

/** A partial response: one range of a file (a viewer reads a long file in pieces). */
const PARTIAL = 206;

/** An address on the web: one of another kind (blob:, data:) says nothing of the file's name. */
const ON_THE_WEB = /^https?:/i;

/** The viewers of the page's text. */
export function viewersOf(ctx) {
	return Array.from(ctx.text.querySelectorAll(ctx.sel.pdfViewer.viewer)).filter((viewer) => !isOurs(viewer));
}

/** An address in full, as the browser lists what it fetched. */
function whole(ctx, address) {
	return new URL(address, ctx.doc.baseURI).href;
}

/** What the page fetched, in the order it asked for it. */
function fetches(ctx) {
	return Array.from(ctx.win.performance.getEntriesByType('resource'));
}

/** The PDF files among the page's fetches, each once, in the order of their latest fetch. */
function fetchedFiles(ctx, entries) {
	const newest = new Set();
	for (const { name } of [...entries].reverse()) if (ctx.sel.hooks.pdfjs.pdfResource.test(name)) newest.add(name);
	return [...newest].reverse();
}

/**
 * The whole size of a fetched file: the largest of its fetches that were not a range (a viewer also fetches the file
 * in ranges, and the newest fetch may be its last piece); 0 when only pieces were fetched or the browser does not say.
 */
function sizeFetched(entries, address) {
	const sizes = entries.filter(({ name, responseStatus }) => name === address && responseStatus !== PARTIAL).map((entry) => entry.decodedBodySize || entry.encodedBodySize || 0);
	return Math.max(0, ...sizes);
}

/** Both of React's records of a component, the one at hand first. */
function pair(record) {
	return record ? [record, record.alternate].filter(Boolean) : [];
}

/** The files a viewer's record says it was given, in full: one; two where the site has just changed it; or none. */
function recordedFiles(ctx, viewer) {
	const { fileProperty } = ctx.sel.hooks.pdfViewer;
	let record = reactRecord(ctx, viewer);
	for (let step = 0; record && step <= RECORD_STEPS; step += 1) {
		const given = pair(record).map((one) => one.memoizedProps && one.memoizedProps[fileProperty]).filter((address) => typeof address === 'string' && address !== '');
		if (given.length > 0) return [...new Set(given.map((address) => whole(ctx, address)))];
		record = record.return;
	}
	return [];
}

/** The document a viewer shows of this file: { total, wpt, hpt }, or null where it shows none, or another. */
function shownDocument(ctx, viewer, address) {
	const { shownFileProperty, documentProperty, pageSizesProperty } = ctx.sel.hooks.pdfViewer;
	let level = pair(reactRecord(ctx, viewer)).map((record) => record.child);
	let left = LOOKED_AT;
	for (let step = 1; step <= RECORD_STEPS && level.length > 0; step += 1) {
		const below = [];
		for (let record of level) {
			for (; record && left > 0; record = record.sibling) {
				left -= 1;
				const given = record.memoizedProps || {};
				const [file, opened, sizes] = [given[shownFileProperty], given[documentProperty], given[pageSizesProperty]];
				if (file && opened && Number.isInteger(opened.numPages) && Array.isArray(sizes) && typeof file.data === 'string' && whole(ctx, file.data) === address) {
					const { pageWidth, pageHeight } = sizes[0] || {};
					const measured = pageWidth > 0 && pageHeight > 0;
					return { total: opened.numPages, wpt: measured ? pageWidth : 0, hpt: measured ? pageHeight : 0 };
				}
				if (record.child) below.push(record.child);
			}
		}
		level = below;
	}
	return null;
}

/** What `read` gives, or `fallback` where the page is not as expected: a record is React's own business. */
function attempt(read, fallback) {
	try {
		return read();
	} catch {
		return fallback;
	}
}

/** The address of the file a viewer shows, or null (see WHICH FILE). */
function addressOf(ctx, viewer, entries) {
	const fetched = fetchedFiles(ctx, entries);
	const recorded = attempt(() => recordedFiles(ctx, viewer), []);
	if (recorded.length === 1) return recorded[0];
	const last = fetched.filter((address) => recorded.includes(address)).pop();
	if (last) return last;
	const guessed = kept(ctx, 'viewer-file');
	if (!guessed.has(viewer)) {
		const viewers = viewersOf(ctx);
		if (fetched.length < viewers.length || !viewers.every((one) => one.querySelector(ctx.sel.pdfViewer.openedPages))) return null;
		fetched.slice(-viewers.length).forEach((address, index) => guessed.set(viewers[index], address));
	}
	return guessed.get(viewer) || null;
}

/** A file's own name: the last part of its address, without the hash the build puts in it; '' where the address has none. */
function nameOf(ctx, address) {
	if (!ON_THE_WEB.test(address)) return '';
	const last = address.split(/[?#]/)[0].split('/').pop();
	return attempt(() => decodeURIComponent(last), last).replace(ctx.sel.hooks.docusaurus.assetHash, '$1');
}

/** What the page says of the file a viewer shows, or null (see the header). */
export function fileOf(ctx, viewer) {
	const entries = fetches(ctx);
	const address = addressOf(ctx, viewer, entries);
	if (!address) return null;
	const shown = attempt(() => shownDocument(ctx, viewer, address), null) || { total: 0, wpt: 0, hpt: 0 };
	return { address, name: nameOf(ctx, address), ...shown, bytes: sizeFetched(entries, address) };
}
