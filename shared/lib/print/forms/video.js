/**
 * forms/video.js: the paper form of a video: a frame from a video host (YouTube, Vimeo), the box of a
 * video player, or a plain <video>. Paper shows its poster frame where there is one, its title, where
 * to watch it and a QR code. At idle, ready() fetches the poster of a hosted video from its host where
 * the host gives one by address (decision 19: the only request to an outside host; a site served
 * offline has it refused, and prints the card), loads a <video>'s own poster, and draws the frame a
 * loaded <video> stands on when it has no poster of its own; each is kept with its width and height. A
 * failed or late fetch gives the card without a poster. A print before ready() is done gets the card
 * without a poster too, except that a <video> shows its own poster (the card's shape does not wait for
 * it: the poster's box takes the video's shape). With the `video` option at "card", no poster prints.
 * The shape every paper form has is written out in forms/frame.js.
 *
 * A PLAYER'S BOX (selectors.js: embeds.player) is one video, whatever is in it. The player asks its
 * host for a script and draws a frame when that has come: offline it never does, online a moment after
 * the page, and until then the box is an empty frame of 16 by 9, on paper half a sheet of nothing (28
 * pages of two sites). So the form takes the box itself, and the frame or the <video> in it gets no
 * card of its own. The video's address is read from the first of these that names a video of a host
 * this engine knows:
 *   1. the attribute a site may write on its player (data-video-url): public, tied to no library;
 *   2. React's own record of the box, one step up from it, where the component was given its address.
 *      That is private to React: a React without it gives no address, and nothing else happens;
 *   3. the frame, once there is one.
 * With no address (or the address of a file, or of another host) the card leads to the player itself:
 * the page, at the nearest heading above it, as the card of a plain <video> does. The box is the same
 * element before and after the script has come, so a poster fetched at idle is there for a print after.
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc-forms.js:289-304   poster: the host's poster frame, largest first
 *   print-poc-forms.js:620-638   the card of a video in a frame
 *   print-poc-forms.js:640-669   the card of a <video>, with its poster or the frame it stands on
 *   Word keys: cardVideo, cardVideoOn, cardVideoWatch.
 *   Changed from the prototype: a poster carries its width and height (the prototype's F2); a
 *   <video>'s own poster is loaded at idle, and one that does not load is left out rather than
 *   printed broken; a frame's title that names the host is left out in any language (titleOf); a
 *   player's box is a video (the prototype knew the frame in it only).
 *
 * HOW TO CHANGE IT
 *   How long a poster may take, and what counts as one: the constants below; where a host keeps
 *   its posters: selectors.js (HOOKS.embeds); where a player's address is read and in what forms an
 *   author may write it: selectors.js (HOOKS.undrawn) and hostedBy(). The card's look: .pe-video in
 *   the stylesheet, and the box that holds it: [data-pe-cards] there (frame.js > standInCard sets it).
 *   To change when this form runs among the forms: `order`. A site switches it off with
 *   `forms: { video: false }`.
 */

import { isOurs } from '../page.js';
import { keptPicture } from '../paused.js';
import { anchorUrl, boxOf, codeFact, frameOf, framesOf, kept, mediaCard, mediaOf, mediaTitle, reactRecord, standInCard, titleOf, watchUrl } from './frame.js';

/** How long one poster may take to arrive before the card goes without, in ms. */
const POSTER_WAIT_MS = 6000;

/** A host answers a size it does not have with a small stand-in: a poster must be wider than this. */
const POSTER_MIN_WIDTH = 120;

/** The shape of a video whose own is not known yet. */
const RATIO_UNKNOWN = 16 / 9;

/** The quality of the frame drawn from a <video>. */
const JPEG_QUALITY = 0.86;

/** What loadPicture() gives when the picture could not be loaded, and when it took too long. */
const FAILED = 'failed';
const LATE = 'late';

/**
 * How many steps up from a player's box its address is looked for in React's record. The component that was given it
 * is one step up (28 players of 28); one more allows for a wrapper.
 */
const RECORD_STEPS = 2;

/** The players of the page's text, each one video: not the engine's, not inside something left off paper, and not a sound's (forms/audio.js). */
function playersOf(ctx) {
	return Array.from(ctx.text.querySelectorAll(ctx.sel.embeds.player)).filter((player) => !isOurs(player) && !player.closest('[data-pe-hide]') && !player.querySelector('audio'));
}

/**
 * The address React's own record of a player's box holds, or ''. It is private to React: whatever is not as expected
 * gives ''. (React keeps two records of a component and writes to them in turn, so the one at hand may hold what the
 * component was given before; a component written as a class, as the player is, has what it is given now as its `props`.)
 */
function recordedAddress(ctx, player) {
	try {
		let record = reactRecord(ctx, player);
		for (let step = 0; record && step <= RECORD_STEPS; step += 1) {
			for (const given of [record.stateNode && record.stateNode.props, record.memoizedProps]) {
				if (given && typeof given.url === 'string') return given.url;
			}
			record = record.return;
		}
	} catch {
		// A React that keeps its records another way: no address.
	}
	return '';
}

/** A host's page for a video (what an author gives a player) as the address of its frame, which frameOf() reads; any other address as it is. */
function frameAddress(ctx, address) {
	const { youtubePage, youtubeFrame, vimeoPage, vimeoFrame } = ctx.sel.hooks.undrawn;
	for (const [page, frame] of [[youtubePage, youtubeFrame], [vimeoPage, vimeoFrame]]) {
		const found = page.exec(address);
		if (found) return frame.replace('{id}', found[1]);
	}
	return address;
}

/** The frame an element is or holds, or null. */
function frameIn(ctx, element) {
	return element.matches(ctx.sel.embeds.frame) ? element : element.querySelector(ctx.sel.embeds.frame);
}

/** The <video> an element is or holds, or null. */
function filmIn(element) {
	return element.localName === 'video' ? element : element.querySelector('video');
}

/**
 * The host's video a frame or a player's box shows: what frameOf() says of it and `from`, where its address was read
 * ('attribute', 'record' or 'frame'); null where no address names a video of a host.
 */
function hostedBy(ctx, element) {
	const { addressAttribute, noVideoIds } = ctx.sel.hooks.undrawn;
	const frame = frameIn(ctx, element);
	const addresses = [];
	if (element.matches(ctx.sel.embeds.player)) addresses.push(['attribute', element.getAttribute(addressAttribute)], ['record', recordedAddress(ctx, element)]);
	if (frame) addresses.push(['frame', frame.getAttribute('src')]);
	for (const [from, address] of addresses) {
		const found = address ? frameOf(ctx, frameAddress(ctx, address.trim())) : null;
		if (found && found.kind === 'video' && !noVideoIds.includes(found.id)) return { ...found, from };
	}
	return null;
}

/**
 * A picture by its address: { width, height, held } once it has loaded, FAILED, or LATE after POSTER_WAIT_MS.
 * `held` is the loaded picture itself, kept with what ready() keeps: let go, the browser may drop its file from
 * memory, and a print that a script began, which pauses the page (../paused.js), printed the card black (by test).
 */
function loadPicture(ctx, url) {
	return new Promise((resolve) => {
		const picture = new ctx.win.Image();
		const timer = ctx.win.setTimeout(() => resolve(LATE), POSTER_WAIT_MS);
		picture.onload = () => {
			ctx.win.clearTimeout(timer);
			resolve({ width: picture.naturalWidth, height: picture.naturalHeight, held: picture });
		};
		picture.onerror = () => {
			ctx.win.clearTimeout(timer);
			resolve(FAILED);
		};
		picture.src = url;
	});
}

/** The first of a host's poster addresses that gives a real poster: { url, width, height }, or null. */
async function hostPoster(ctx, urls) {
	for (const url of urls) {
		const got = await loadPicture(ctx, url);
		if (got === LATE) return null;
		if (got !== FAILED && got.width > POSTER_MIN_WIDTH) return { url, width: got.width, height: got.height, held: got.held };
	}
	return null;
}

/** A <video>'s own poster once loaded: { url, width, height }, or null when it fails or is late (the card then shows it unsized). */
async function ownPoster(ctx, url) {
	const got = await loadPicture(ctx, url);
	return got === LATE || got === FAILED ? null : { url, width: got.width, height: got.height, held: got.held };
}

/**
 * The frame a loaded <video> stands on, as a picture: { url, width, height, held }, or null. `held` is that
 * picture asked for and kept, as a poster's is (loadPicture): without it a print that a script began showed the
 * card black, by test.
 */
function frameDrawn(ctx, film) {
	if (film.readyState < 2 || !film.videoWidth) return null;
	try {
		const canvas = ctx.doc.createElement('canvas');
		canvas.width = film.videoWidth;
		canvas.height = film.videoHeight;
		canvas.getContext('2d').drawImage(film, 0, 0);
		const url = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
		return { url, width: canvas.width, height: canvas.height, held: keptPicture(ctx.win, url) };
	} catch {
		// A file from another site may not be read: the card goes without the picture.
		return null;
	}
}

/**
 * The poster a card shows: { url, ratio, width, height }, or null. What ready() kept wins (null
 * there: no poster could be had). Before ready() is done a hosted video has none, and a <video> shows
 * its own poster without its size, in a box of the video's shape (16:9 while that is not known yet).
 */
function posterOf(element, ctx) {
	if (ctx.options.video === 'card') return null;
	const store = kept(ctx, 'video');
	const made = store.get(element) || null;
	const film = hostedBy(ctx, element) ? null : filmIn(element);
	const own = film && film.videoWidth && film.videoHeight ? film.videoWidth / film.videoHeight : null;
	if (store.has(element) || !film) return made && { ...made, ratio: own || made.width / made.height };
	return film.poster ? { url: film.poster, ratio: own || RATIO_UNKNOWN } : null;
}

/** Where a video's card leads: its page at the host, else the spot on this page where it is played. */
function targetOf(element, ctx) {
	const found = hostedBy(ctx, element);
	return found ? watchUrl(ctx, element, found) : anchorUrl(ctx, element);
}

/** A video's title as its card prints it: a frame's own, else a played file's, else none. */
function nameOf(element, ctx) {
	const frame = frameIn(ctx, element);
	const film = frame ? null : filmIn(element);
	if (frame) return titleOf(ctx, frame);
	return film ? mediaTitle(ctx, film) : '';
}

export default {
	id: 'video',
	order: 80,

	find(ctx) {
		return [...playersOf(ctx), ...framesOf(ctx, 'video').filter((frame) => !frame.closest(ctx.sel.embeds.player)), ...mediaOf(ctx, 'video')];
	},

	async ready(element, ctx) {
		const store = kept(ctx, 'video');
		const found = hostedBy(ctx, element);
		const film = found ? null : filmIn(element);
		if (found) store.set(element, await hostPoster(ctx, found.posters));
		else if (film) store.set(element, film.poster ? await ownPoster(ctx, film.poster) : frameDrawn(ctx, film));
		// (A player that has drawn nothing yet and says no address: nothing is kept, so a <video> it draws later shows its own poster.)
	},

	apply(element, ctx) {
		const found = hostedBy(ctx, element);
		const label = found ? ctx.t('cardVideoOn', { host: found.host }) : ctx.t('cardVideo');
		const card = mediaCard(ctx, { poster: posterOf(element, ctx), label, title: nameOf(element, ctx), key: 'cardVideoWatch', target: targetOf(element, ctx), icon: 'play' });
		standInCard(ctx, boxOf(ctx, element), card);
	},

	/** (For a player, `address`: where its video's address was read, or 'unknown': a card that leads to the page only.) */
	facts(element, ctx) {
		const poster = posterOf(element, ctx);
		const found = hostedBy(ctx, element);
		const url = targetOf(element, ctx);
		return {
			what: poster ? 'poster' : 'card',
			url,
			...(poster ? { w: poster.width, h: poster.height } : {}),
			...(element.matches(ctx.sel.embeds.player) ? { address: found ? found.from : 'unknown' } : {}),
			...codeFact(ctx, url),
		};
	},
};
