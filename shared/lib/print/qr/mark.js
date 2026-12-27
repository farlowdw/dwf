/**
 * qr/mark.js: the site's mark for the middle of the edition's codes. It is the site's own logo, read at idle and
 * kept for the page view as a data: address, so that nothing is fetched while a page prints. Every code takes it
 * from here, through address.js, which decides which codes carry it. Tests: ../__tests__/qr-mark.test.mjs.
 *
 *   makeMark(ctx)  async, at idle: reads the logo and keeps it. Gives { src, address, picture } (where the logo is,
 *                  the same picture as a data: address, and that loaded), or null for a site that has none or
 *                  switched this piece off. A page view reads it once, whoever asks first; it rejects when the logo
 *                  does not load, or when what its address gives is no picture.
 *   markOf(ctx)    the mark for a code drawn now, as a data: address; null where makeMark() gave none, where the
 *                  option qrLogo is 'off', and before the reading has come to its end. In the first instant of
 *                  a visit whoever can wait waits for the reading before the edition is put on, and the codes
 *                  are drawn with it (registry.js, PUT ON EARLY). Plain codes are those of a print the browser
 *                  starts by itself in that instant, and those the options step shows where that wait ran out
 *                  its time, until the reading has come: the sheets are counted once more with the mark then.
 *   logoOf(ctx)    where the site's own logo is, or null
 *   logoPrinted(ctx, src)
 *                  the address the edition prints the logo at `src` from: the kept data: address where that logo
 *                  is the one that was read, else `src` (the function says why)
 *   pictureAt(win, address)
 *                  the picture at an address, loaded out of the page; rejects where there is none
 *   default        the piece the registry runs for it (registry.js, FURNITURE). Its ready() is makeMark(); it puts
 *                  nothing on the page. It is a piece of its own, not the title block's, so that the cards keep the
 *                  mark on a site that switches its title block off. Its facts say how many of the page's codes
 *                  carry the mark (address.js counts them), so it runs after everything that draws one.
 *
 * WHERE IT CAME FROM
 *   makeMark was the title block's own (furniture/title.js) while its code was the only one with the mark. The title
 *   block still asks for it: it takes the logo's proportions from the same copy.
 *
 * HOW TO CHANGE IT
 *   Another picture than the logo: logoOf(). The mark sits on a white square in the code, on the white sheet and on the
 *   dark one's plate, so the logo is the site's own (light) one, not the one of the dark colour mode. How wide it is
 *   drawn: MARK_SHARE in draw.js. A site prints plain codes with `defaults: { qrLogo: 'off' }` in its print settings;
 *   `forms: { mark: false }` does the same and spares the reading, whoever asks for the mark (isOff()).
 */

/** Where the reading is kept for the page view: { making: the promise of it, src: where the logo that was read is, address: its data: address }, the last two null until it is read. */
const MARK_KEY = 'qr:mark';

/** True on a site that switched this piece off. (The registry does not run it then; the title block asks for the mark too.) */
const isOff = (ctx) => ((ctx.config && ctx.config.forms) || {}).mark === false;

/** Where the site's own logo is: what the site says, else the navbar's picture; null for a site without one. */
export function logoOf(ctx) {
	const navbar = ctx.doc.querySelector(ctx.sel.infima.navbarLogo);
	return (ctx.site && ctx.site.logo && ctx.site.logo.src) || (navbar && navbar.getAttribute('src')) || null;
}

/** Reads a fetched picture as a data: address. */
function dataAddress(win, blob) {
	return new Promise((resolve, reject) => {
		const reader = new win.FileReader();
		reader.onload = () => resolve(String(reader.result));
		reader.onerror = () => reject(reader.error || new Error('the logo could not be read'));
		reader.readAsDataURL(blob);
	});
}

/** The picture at an address, loaded out of the page; rejects where there is none (see the header). */
export function pictureAt(win, address) {
	return new Promise((resolve, reject) => {
		const picture = new win.Image();
		picture.onload = () => resolve(picture);
		picture.onerror = () => reject(new Error('what the address of the logo gives is no picture'));
		picture.src = address;
	});
}

/** The logo, read: { src, address, picture }, or null for a site without one. */
async function readLogo(ctx) {
	const src = logoOf(ctx);
	if (!src) return null;
	const response = await ctx.win.fetch(src);
	if (!response.ok) throw new Error(`the logo answered ${response.status}`);
	const address = await dataAddress(ctx.win, await response.blob());
	// (Loaded, not only fetched: a host that answers an address it does not have with its front page, and with 200, would
	// put a mark that draws nothing in the middle of every code.)
	const picture = await pictureAt(ctx.win, address);
	return { src, address, picture };
}

/** Makes the mark, once per page view (see the header). */
export function makeMark(ctx) {
	if (isOff(ctx)) return Promise.resolve(null);
	if (!ctx.cache.has(MARK_KEY)) {
		const kept = { src: null, address: null, making: null };
		ctx.cache.set(MARK_KEY, kept);
		kept.making = readLogo(ctx).then((logo) => {
			kept.src = logo && logo.src;
			kept.address = logo && logo.address;
			return logo;
		});
	}
	return ctx.cache.get(MARK_KEY).making;
}

/** An address whole: a site path and the same file named with its host are one logo. */
function wholeOf(doc, src) {
	try {
		return new URL(String(src), doc.baseURI || undefined).href;
	} catch {
		return String(src);
	}
}

/**
 * The address the edition prints the logo at `src` from (the title block's and the closing lines'): the data:
 * address kept with the reading, where that logo is the one that was read; else `src` itself, which is so before
 * the reading has ended, where it failed, on a site without the mark, and for another logo than the one read
 * (the dark colour mode's own). It is the same file either way, so the paper is the same. Why the copy: a print
 * that a script began pauses the page (../paused.js), no file comes in that pause, and the reading's own fetch
 * puts the picture the navbar had loaded out of the browser's memory, so both logos were missing from the first
 * such paper of a tab: by test, on every page. The copy's picture is loaded as it is read and kept with the
 * reading (`picture`), and nothing more is asked of the host for it. (The logo loaded once more from where it
 * is, and kept, brought it to paper as well: at one more request on every page view, and with the mark held
 * back until that was answered.)
 */
export function logoPrinted(ctx, src) {
	const kept = ctx.cache ? ctx.cache.get(MARK_KEY) : null;
	if (!src || !kept || !kept.address || !kept.src) return src;
	return wholeOf(ctx.doc, kept.src) === wholeOf(ctx.doc, src) ? kept.address : src;
}

/** The mark for a code drawn now, or null (see the header). */
export function markOf(ctx) {
	const kept = ctx.options.qrLogo === 'on' ? ctx.cache.get(MARK_KEY) : null;
	return (kept && kept.address) || null;
}

export default {
	id: 'mark',
	order: 90,

	ready(ctx) {
		return makeMark(ctx);
	},

	/** Nothing to put on the page: the codes carry the mark. */
	apply() {},

	facts(ctx) {
		return { made: markOf(ctx) !== null, ...ctx.facts.codes };
	},
};
