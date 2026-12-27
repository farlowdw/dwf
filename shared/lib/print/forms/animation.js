/**
 * forms/animation.js: the paper form of an animated GIF. At idle, ready() reads the file, looks at
 * SAMPLES of its frames and keeps the ones that differ most (one still when nothing really
 * changes), drawn as pictures with their size. On paper the picture gives way to a strip of those
 * frames (or, with the `anim` option at "still", the middle one) and a line that says how many
 * frames there are and where to play it, with a QR code. Where the frames could not be read (no
 * decoder in this browser, a file that cannot be fetched or decoded, as on a site served offline,
 * or a print before ready() is done), the browser prints its still and the card under it says so,
 * and the facts say why (only a print before ready() is an issue, the registry's not-ready); a
 * GIF the browser put off loading (loading="lazy") is asked for then, and put back after the
 * print. Where the picture itself never loaded either (offline, a dropped network: ready() asks a
 * copy the page never shows), nothing of it can print: the picture is left out and the card says
 * only where to play it. What is no animation is left to print as itself (page.js > isAnimation): a speck that
 * counts readers, a picture its author hides, a GIF of one frame. What ready() finds out about a file is noted there
 * (noteFile): its size, so that a speck the browser put off is one from the first enter on, and how many frames it
 * has. The shape every paper form has is written out in forms/frame.js.
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc-forms.js:48-124    strip: the key frames of a GIF
 *   print-poc-forms.js:491-514   the strip of frames or the one still, and the card
 *   print-poc-forms.js:445       a lazy picture is asked for at once (the prototype did it to every
 *                                picture at idle and never put it back; here only to the GIF that
 *                                prints as itself, through the ledger)
 *   What was kept is listed in ctx.facts.strips. Word keys: cardAnimation, cardAnimationFrames,
 *   cardAnimationOne, cardAnimationPlain, cardAnimationNone. Each frame carries its width and
 *   height, and its box is worked out from them in its style, so the sheets are counted with its
 *   size before the picture is decoded (the prototype's F2; the attributes alone do not do it
 *   under the stylesheet's width: auto).
 *
 * HOW TO CHANGE IT
 *   How many frames are looked at and kept, and what counts as a change: the constants below.
 *   How the strip looks: .pe-anim in the stylesheet (_paper-forms.scss). To change when this form
 *   runs among the forms: `order`. A site switches it off with `forms: { animation: false }`.
 */

import { hasOneFrame, isOurs, isShownGif, noteFile, sourceOf } from '../page.js';
import { keptPicture } from '../paused.js';
import { anchorUrl, codeFact, kept, make, online } from './frame.js';

/** The most frames shown for one animation. */
const FRAMES = 4;

/** How many frames are looked at to find the ones worth showing. */
const SAMPLES = 9;

/** A frame is compared on a GRID by GRID copy of itself. */
const GRID = 48;

/** A cell counts as changed when its grey moved by more than this (0 to 255). */
const CELL = 26;

/** Under this share of changed cells nothing really happens: one still is enough. */
const STILL_BELOW = 0.05;

/** A frame is kept only while it is at least this share of the largest change away from those kept. */
const KEEP_SHARE = 0.3;

/** Four frames this much wider than tall sit two across; squarer ones four across. */
const WIDE = 1.9;

/** The ratio taken when no frame could be measured. */
const RATIO_UNKNOWN = 1.6;

/** How long ready() waits for a copy of a picture whose frames could not be read, in ms (under the registry's limit). */
const LOAD_LIMIT_MS = 10000;

/** Which frames are looked at: up to SAMPLES, spread evenly from the first to the last. */
function samplesOf(count) {
	const n = Math.min(count, SAMPLES);
	const samples = [];
	for (let i = 0; i < n; i++) {
		const at = n === 1 ? 0 : Math.round((i * (count - 1)) / (n - 1));
		if (!samples.includes(at)) samples.push(at);
	}
	return samples;
}

/**
 * The frames worth showing, by their place among the samples, and how much the animation changes
 * at most (the share of cells that moved): { chosen, changed }. `marks` holds each sample's greys.
 */
export function choose(marks) {
	const far = (x, y) => {
		let moved = 0;
		for (let k = 0; k < marks[x].length; k++) if (Math.abs(marks[x][k] - marks[y][k]) > CELL) moved++;
		return moved / marks[x].length;
	};
	let changed = 0;
	let middle = 0;
	let least = Infinity;
	for (let x = 0; x < marks.length; x++) {
		let sum = 0;
		for (let y = 0; y < marks.length; y++) {
			const distance = far(x, y);
			sum += distance;
			if (distance > changed) changed = distance;
		}
		if (sum < least) {
			least = sum;
			middle = x;
		}
	}
	// Nothing really moves: the frame most like all the others.
	if (changed < STILL_BELOW) return { chosen: [middle], changed };
	// Else the first, then each time the frame least like those already kept.
	const chosen = [0];
	while (chosen.length < FRAMES) {
		let pick = -1;
		let gap = 0;
		for (let c = 0; c < marks.length; c++) {
			if (chosen.includes(c)) continue;
			let near = Infinity;
			for (const taken of chosen) near = Math.min(near, far(c, taken));
			if (near > gap) {
				gap = near;
				pick = c;
			}
		}
		if (pick === -1 || gap < Math.max(STILL_BELOW, changed * KEEP_SHARE)) break;
		chosen.push(pick);
	}
	return { chosen: chosen.sort((a, b) => a - b), changed };
}

/** One frame of the decoder as the greys of a GRID by GRID copy over white. */
async function marksOf(decoder, index, pen) {
	const { image } = await decoder.decode({ frameIndex: index });
	pen.fillStyle = '#fff';
	pen.fillRect(0, 0, GRID, GRID);
	pen.drawImage(image, 0, 0, GRID, GRID);
	image.close();
	const pixels = pen.getImageData(0, 0, GRID, GRID).data;
	const grey = new Uint8Array(GRID * GRID);
	for (let k = 0; k < grey.length; k++) grey[k] = (pixels[k * 4] * 3 + pixels[k * 4 + 1] * 6 + pixels[k * 4 + 2]) / 10;
	return grey;
}

/**
 * One frame of the decoder drawn whole: { data (a PNG data: address), held (that picture, asked for and kept, or
 * null), width, height }. (A print that a script began pauses the page (../paused.js), and a picture the edition
 * puts on the page in that pause is only there where its file is in the browser's memory: a frame not kept so
 * printed as an empty box, by test. keptPicture() says why it is not waited for.)
 */
async function pictureOf(ctx, decoder, index) {
	const { image } = await decoder.decode({ frameIndex: index });
	const canvas = ctx.doc.createElement('canvas');
	canvas.width = image.displayWidth;
	canvas.height = image.displayHeight;
	canvas.getContext('2d').drawImage(image, 0, 0);
	image.close();
	const data = canvas.toDataURL('image/png');
	return { data, held: keptPicture(ctx.win, data), width: canvas.width, height: canvas.height };
}

/** Reads a GIF and keeps the frames that differ: { frames, held, picks, count, ratio, width, height, changed }. */
async function decode(ctx, src) {
	const response = await ctx.win.fetch(src);
	const decoder = new ctx.win.ImageDecoder({ data: await response.arrayBuffer(), type: 'image/gif' });
	try {
		await decoder.tracks.ready;
		await decoder.completed;
		const count = decoder.tracks.selectedTrack.frameCount;
		const samples = samplesOf(count);
		const small = ctx.doc.createElement('canvas');
		small.width = GRID;
		small.height = GRID;
		const pen = small.getContext('2d', { willReadFrequently: true });
		const marks = [];
		for (const index of samples) marks.push(await marksOf(decoder, index, pen));
		const { chosen, changed } = choose(marks);
		const picks = chosen.map((place) => samples[place]);
		const pictures = [];
		for (const index of picks) pictures.push(await pictureOf(ctx, decoder, index));
		const { width, height } = pictures[pictures.length - 1];
		return { frames: pictures.map((picture) => picture.data), held: pictures.map((picture) => picture.held), picks, count, ratio: width / height || RATIO_UNKNOWN, width, height, changed: Math.round(changed * 1000) / 1000 };
	} finally {
		decoder.close();
	}
}

/** What ready() keeps for a GIF's address: { strip, why, work, loads }. */
function entryOf(ctx, img) {
	return kept(ctx, 'animation').get(sourceOf(img)) || null;
}

/**
 * What the picture itself says of its file: { loads, width, height }. `loads` is true, false, or null when that
 * is not known in time; the size is the one it loaded with. A picture the browser put off is asked of a copy the
 * page never shows; it resolves, never rejects.
 */
function askPicture(ctx, img) {
	const says = (picture, loads) => ({ loads, width: picture.naturalWidth, height: picture.naturalHeight });
	if (img.complete !== false) return Promise.resolve(says(img, img.complete ? img.naturalWidth > 0 : null));
	const copy = img.cloneNode(false);
	copy.loading = 'eager';
	return new Promise((resolve) => {
		const timer = ctx.win.setTimeout(() => resolve(says(copy, null)), LOAD_LIMIT_MS);
		const end = (loads) => () => {
			ctx.win.clearTimeout(timer);
			resolve(says(copy, loads));
		};
		copy.addEventListener('load', end(true), { once: true });
		copy.addEventListener('error', end(false), { once: true });
	});
}

/** True when the picture never loaded, so nothing of it would print: as the page says now, else as ready()'s copy found. */
function neverLoaded(img, entry) {
	if (img.complete) return !img.naturalWidth;
	return Boolean(entry && entry.loads === false);
}

/** The frames shown on paper, by their place in the strip. */
function shownOf(strip, ctx) {
	return ctx.options.anim === 'still' ? [Math.floor((strip.frames.length - 1) / 2)] : strip.frames.map((_, index) => index);
}

/** One frame on paper: its picture, and its number when it is one of several. */
function frameOnPaper(ctx, strip, index, several) {
	const picture = make(ctx.doc, 'img');
	picture.setAttribute('src', strip.frames[index]);
	picture.setAttribute('alt', '');
	picture.setAttribute('width', String(strip.width));
	picture.setAttribute('height', String(strip.height));
	// Its box from its own size, before it is decoded: never wider than its cell, never larger than life, never
	// taller than --pe-frame-cap (the stylesheet's width:auto would wait for the decoded picture).
	picture.setAttribute('style', `width:min(100%,${strip.width}px,calc(var(--pe-frame-cap) * ${strip.width} / ${strip.height}));height:auto`);
	const number = several ? make(ctx.doc, 'span', 'pe-anim-number', [make(ctx.doc, 'b', null, [strip.picks[index] + 1]), ` / ${strip.count}`]) : null;
	return make(ctx.doc, 'div', 'pe-anim-frame', [picture, number]);
}

/** The strip of frames and the card under it (figure.pe-anim). */
function stripOnPaper(ctx, strip, target) {
	const shown = shownOf(strip, ctx);
	const several = shown.length > 1;
	const frames = make(ctx.doc, 'div', 'pe-anim-frames', shown.map((index) => frameOnPaper(ctx, strip, index, several)));
	// Wide frames sit two across, squarer ones four across, so the strip never takes most of a sheet.
	frames.setAttribute('style', `--pe-across:${shown.length === FRAMES ? (strip.ratio >= WIDE ? 2 : 4) : shown.length}`);
	const line = several
		? online(ctx, { label: ctx.t('cardAnimation'), key: 'cardAnimationFrames', slots: { shown: shown.length, total: strip.count }, target })
		: online(ctx, { label: ctx.t('cardAnimation'), key: 'cardAnimationOne', slots: { frame: strip.picks[shown[0]] + 1, total: strip.count }, target });
	const figure = make(ctx.doc, 'figure', 'pe-anim', [frames, line]);
	figure.setAttribute('data-pe-count', String(shown.length));
	return figure;
}

export default {
	id: 'animation',
	order: 70,

	/** Every GIF the page shows, one of a single frame too: the log says why it prints as a picture. */
	find(ctx) {
		return Array.from(ctx.text.querySelectorAll('img')).filter((img) => !isOurs(img) && isShownGif(img));
	},

	ready(img, ctx) {
		const store = kept(ctx, 'animation');
		const src = sourceOf(img);
		if (!store.has(src)) {
			const entry = { strip: null, why: null, work: null, loads: null };
			if (typeof ctx.win.ImageDecoder !== 'function') {
				entry.why = 'no decoder in this browser';
				entry.work = Promise.resolve();
			} else {
				// A file another site does not let this one read, or one that is not a GIF after all: the card.
				entry.work = decode(ctx, src).then((strip) => {
					entry.strip = strip;
					noteFile(ctx.doc, src, { width: strip.width, height: strip.height, frames: strip.count });
				}, (error) => {
					entry.why = `the file could not be read: ${(error && error.message) || error}`;
				});
			}
			// Without frames the picture prints as itself: whether it loads at all decides what the card may say.
			entry.work = entry.work.then(() => (entry.strip ? null : askPicture(ctx, img).then((said) => {
				entry.loads = said.loads;
				noteFile(ctx.doc, src, said);
			})));
			store.set(src, entry);
		}
		return store.get(src).work;
	},

	apply(img, ctx) {
		// (It prints as itself, as any picture. A line under it said "Frame 1 of 1 shown", and where to play it.)
		if (hasOneFrame(img)) return;
		const entry = entryOf(ctx, img);
		const target = anchorUrl(ctx, img);
		if (!entry || !entry.strip) {
			if (neverLoaded(img, entry)) {
				// No picture and no frames: nothing of it prints, and the card says only where to play it.
				const none = make(ctx.doc, 'div', 'pe-card', [online(ctx, { label: ctx.t('cardAnimation'), key: 'cardAnimationNone', target, icon: 'play' })]);
				ctx.ledger.insert(none, img.parentNode, img.nextSibling);
				ctx.ledger.attr(img, 'data-pe-hide', '');
				return;
			}
			// The still the browser prints, and the way to the live page.
			const card = make(ctx.doc, 'div', 'pe-card', [online(ctx, { label: ctx.t('cardAnimation'), key: 'cardAnimationPlain', target, icon: 'play' })]);
			ctx.ledger.insert(card, img.parentNode, img.nextSibling);
			if (img.matches(ctx.sel.embeds.lazyImage)) ctx.ledger.prop(img, 'loading', 'eager');
			return;
		}
		ctx.ledger.insert(stripOnPaper(ctx, entry.strip, target), img.parentNode, img.nextSibling);
		ctx.ledger.attr(img, 'data-pe-hide', '');
	},

	facts(img, ctx) {
		if (hasOneFrame(img)) return { what: 'picture', why: 'one frame' };
		const entry = entryOf(ctx, img);
		const code = codeFact(ctx, anchorUrl(ctx, img));
		if (!entry || !entry.strip) return { what: 'card', why: (entry && entry.why) || 'not ready', ...(neverLoaded(img, entry) ? { shown: 0, picture: 'not loaded' } : {}), ...code };
		const { strip } = entry;
		const src = sourceOf(img).split('/').pop();
		const strips = ctx.facts.strips || [];
		if (!strips.some((known) => known.src === src)) strips.push({ src, count: strip.count, picks: strip.picks, changed: strip.changed });
		return { what: shownOf(strip, ctx).length > 1 ? 'frames' : 'still', shown: shownOf(strip, ctx).length, count: strip.count, w: strip.width, h: strip.height, ...code };
	},
};
