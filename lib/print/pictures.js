/**
 * pictures.js: the pictures of the page whose files are still on their way when the edition measures. (How a
 * picture stands on paper is fit/pictures.js; this is only about WHEN it is there.)
 *   A picture with no size written on it has no shape until its file has come: it stands as an empty box, and
 * everything under it moves when the file arrives. The pieces go by a picture's own shape too (fit/pictures.js
 * says it to the stylesheet, which holds a picture to the sheet by it; a file that failed gets something quiet
 * in its place). So a count made while a picture was on its way is a count of another page, and its pieces
 * fitted a picture they had not seen. That is likely on a first visit over a slow line, where the options step
 * can be open before a long page's pictures are in. (Seen in the options step of a built site, the pictures
 * 0.9 s late: a public page showed 72 sheets and kept showing them; Print then counted and printed 78, pictures
 * unfitted; with the pictures there from the start the page has 73.)
 *   So a picture is treated as a face is (faces.js): whoever can wait asks here first, a count made without a
 * picture is made again once it has come, and the pieces run once more before it (lifecycle.js).
 *
 * THE CONTRACT
 *   picturesAway(roots)              the pictures of the article that are on their way now (ON ITS WAY), as
 *                                    elements; none where there is no article.
 *   picturesCame(note)               how many pictures of a note (what picturesAway() gave at some moment) have
 *                                    come since: their shape is known, their file has failed, or the page has
 *                                    taken the element away.
 *   whenPictures(win, roots, opts)   null where no picture is on its way: nothing to wait for. Else a promise
 *                                    of { pictures, came, waited, late } that is always kept: once none is on
 *                                    its way any more, or `limit` ms later (late: true; the caller counts with
 *                                    what is there). `pictures`: how many it waited for; `came`: how many of
 *                                    them came or failed meanwhile; `left`: those still on their way, as
 *                                    elements; `waited`: ms. `limit: null` waits however
 *                                    long they take; `arrival: true` ends the wait FACES_LIMIT_MS after the
 *                                    first of them has come or failed, whatever is still on its way (late:
 *                                    true): what has come is shown soon, and the caller asks again for the
 *                                    rest. `skip(picture)`: true for a picture nobody waits for any more.
 *   - A file that fails is an arrival: the picture's place on paper changes then too.
 *   - It changes nothing on the page but the listeners it sets on the pictures it waits for, which it takes
 *     off again.
 *
 * ON ITS WAY
 *   A picture of the reader's page (not one the edition made: each of those is given its box as it is made)
 *   - whose file is not there and whose shape is not known (a browser knows the shape from a file's first
 *     bytes, before the file is whole: such a picture already stands as it will),
 *   - that the browser is fetching: one still marked to load only near the window (loading="lazy") may never
 *     be asked for, and nobody waits for it (fit/pictures.js switches the pictures it prints to eager),
 *   - and that the page shows: a picture in a part that is not displayed (a closed dropdown, the other tab,
 *     the other colour mode) moves nothing when it comes.
 *   Whether a picture is shown is asked of its boxes, which has the browser lay the page out; it is asked
 *   only of pictures that passed everything else, so a page whose pictures are all there costs no layout.
 *
 * HOW TO CHANGE IT
 *   How long a count waits for pictures is the faces' limit (faces.js > FACES_LIMIT_MS): one wait covers both.
 */

import { FACES_LIMIT_MS } from './faces.js';
import { isOurs } from './page.js';

/** True where the picture's shape is known or its file is in (loaded or failed). */
function isThere(picture) {
	return Boolean(picture.complete) || picture.naturalWidth > 0;
}

/** True where the page shows the picture: it has a box. (A document that cannot say shows nothing.) */
function isShown(picture) {
	return typeof picture.getClientRects === 'function' && picture.getClientRects().length > 0;
}

/** The pictures of the article that are on their way now (see ON ITS WAY). Never throws. */
export function picturesAway(roots) {
	const article = roots && roots.article;
	if (!article || typeof article.querySelectorAll !== 'function') return [];
	const away = [];
	try {
		for (const picture of Array.from(article.querySelectorAll('img'))) {
			if (isThere(picture) || picture.loading === 'lazy' || isOurs(picture)) continue;
			if (isShown(picture)) away.push(picture);
		}
	} catch {
		return away;
	}
	return away;
}

/** How many pictures of a note have come since it was taken (see the contract). Never throws. */
export function picturesCame(note) {
	let came = 0;
	for (const picture of note || []) {
		try {
			if (picture.isConnected === false || isThere(picture)) came += 1;
		} catch {
			// a picture that cannot be asked has not come
		}
	}
	return came;
}

/** Waits until no picture of the article is on its way (see the contract): null where none is. */
export function whenPictures(win, roots, { limit = FACES_LIMIT_MS, arrival = false, skip = null } = {}) {
	const wanted = (picture) => !skip || !skip(picture);
	const first = picturesAway(roots).filter(wanted);
	if (first.length === 0) return null;
	const now = () => (win.performance && typeof win.performance.now === 'function' ? win.performance.now() : 0);
	const started = now();
	return new Promise((resolve) => {
		let over = false;
		let timer = null;
		let soon = null; // the end FACES_LIMIT_MS after the first arrival (`arrival`)
		let came = 0;
		const heard = new Map(); // the pictures listened to → what takes the listeners off
		const open = new Set(); // those of them that have not answered yet
		const end = (late) => {
			if (over) return;
			over = true;
			if (timer !== null) win.clearTimeout(timer);
			if (soon !== null) win.clearTimeout(soon);
			for (const off of heard.values()) off();
			resolve({ pictures: heard.size, came, left: Array.from(open), waited: Math.round(now() - started), late });
		};
		/** A picture's file has come or failed: counted once, and the page is looked at again. */
		const arrived = (picture) => {
			if (!open.delete(picture) || over) return;
			came += 1;
			if (arrival && soon === null) soon = win.setTimeout(() => end(true), FACES_LIMIT_MS);
			look();
		};
		const hear = (picture) => {
			if (heard.has(picture)) return;
			const told = () => arrived(picture);
			picture.addEventListener('load', told);
			picture.addEventListener('error', told);
			heard.set(picture, () => {
				picture.removeEventListener('load', told);
				picture.removeEventListener('error', told);
			});
			open.add(picture);
		};
		/**
		 * Looks at the page again, after every arrival: a picture whose shape came without a word (the file's
		 * first bytes) is there, a picture the page has taken away is waited for by nobody, and one that came on
		 * its way meanwhile is waited for too. None on its way any more: the wait is over.
		 */
		function look() {
			if (over) return;
			for (const picture of Array.from(open)) {
				if (picture.isConnected === false) open.delete(picture);
				else if (isThere(picture)) {
					open.delete(picture);
					came += 1;
				}
			}
			for (const picture of picturesAway(roots)) if (wanted(picture)) hear(picture);
			if (open.size === 0) end(false);
		}
		if (limit !== null) timer = win.setTimeout(() => end(true), limit);
		for (const picture of first) hear(picture);
	});
}
