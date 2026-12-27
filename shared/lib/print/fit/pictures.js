/**
 * fit/pictures.js: pictures on paper. A picture the page loads only when it nears the window
 * (loading="lazy") is fetched ahead: ready(), at idle, loads its file into a copy the page never
 * shows, with a time limit, and apply() switches the picture itself to eager through the ledger, so
 * exit puts lazy back. The browser then has the file and draws the picture at once; left lazy, a
 * picture far below the window prints as an empty box. A picture still too big while the sheets are
 * measured is the measure's (bringIn).
 *   A drawing the site makes once the page has come (a Mermaid diagram) is a picture that comes late as well:
 * ready() waits for them all, and apply() says when one is not there yet (forms/mermaid.js: diagramsReady(),
 * seeLate()). It is done here since the wait is the page's: a diagram that is not drawn yet is no element a
 * paper form could be asked to get ready. The white margins the drawings bring are cut from here too, all of them at
 * once (closeMargins()).
 *
 * A PICTURE KEEPS ITS SHAPE. Nearly every author's picture has a width (width='700px'), and its height follows.
 * A sheet holds the height, though (the stylesheet: the tallest a picture may be, and the room of a landscape
 * sheet), and held alone it left the width as it was: the picture stood flat, by 2.4% on a sheet of
 * /docs/noteworthy-books/bctci/highlights, and by 27% where a reader turned one of its pictures to landscape. So
 * the engine says the shape of every picture with a width (keepShapes()), and the stylesheet makes a widest width
 * of each height a sheet allows.
 *   A height alone (height="350", the width left to the shape) holds on paper as it does on the screen. Since the
 * stylesheet lets every height follow, it was lost, and the picture came at its file's own size: 606 px for 350 on
 * /docs/dp/, most of a sheet, and coarse. It becomes the width that goes with it, and the rest is as above: never
 * wider than the column, never taller than the sheet.
 *
 * PICTURES SIDE BY SIDE, parted by a margin their author gave one of them (style="margin-right: 20px"), stand one
 * under the other where the sheet's column is too narrow for both. The margin parts nothing there, and did harm: a
 * picture as wide as the column stood 21 px short of its edge, one narrower off the middle, and the two touched from
 * above (/docs/dp/). So each that has its line to itself is marked (setApart()), and is a block of its own: without
 * the margin, where its box sets its lines, with the text's gap under it. A pair that still fits stays as it is.
 *
 * A PICTURE IN A LIST ITEM, in a box of its own under the item's words, stood 6 px under them, where every other
 * picture has 14 (a paragraph in an item leaves little room under it: _lists.scss). Its box is marked (boxInItem()),
 * and the stylesheet shares the room over and under it out evenly.
 *
 * A PICTURE THAT DID NOT LOAD leaves no broken-picture sign of the browser's on the sheet: it is taken
 * off paper and marked, so the proof can tell its author, and something quiet stands in its place, so
 * that the sentence that announces it does not point at nothing. What: placeOf().
 *   box    a sign and the picture's own words for itself: its alt text, else its file's name;
 *   line   among words, and for a picture no larger than a sign to begin with: the sign and the alt
 *          text in the line's own type, so that the line keeps its height;
 *   none   for a picture that shows nothing on the page either (a speck that counts readers: page.js >
 *          writtenSpeck; an image with no address), and for one a paper form has already replaced.
 * No word is added: what is printed is the author's own. A picture made for the other colour mode is
 * left alone, loaded or not: it is not shown.
 *   Whether a file failed is what the browser says of it, not what its name ends in: the error event of a
 * lazy picture's copy, and for a picture on the page that reports no size, decode() (failed()).
 *
 * ORDER  Before fit/tables.js: a picture's marks change the width of the table that holds it.
 *
 * TYPE SIZE AND DENSITY  Nothing here depends on either: shapes are ratios.
 *
 * WHERE IT COMES FROM (the prototype)
 *   print-poc-forms.js:712-717   a broken picture (there left out without a trace)
 *   print-poc-forms.js:719-727   a squashed picture (there found out from its box once it stood flat, and only from 4% on)
 *   print-poc-forms.js:445       warm(): lazy pictures made eager at idle (there never put back)
 *
 * HOW TO CHANGE IT
 *   The tallest a picture may be: the stylesheet (_pictures.scss, and _landscape.scss for a landscape sheet), which
 *   reads the shape written here (--pe-ratio). How long one lazy picture's file may take: LOAD_LIMIT_MS, under the
 *   registry's READY_LIMIT_MS for a whole ready(). Which pictures are lazy: sel.embeds.lazyImage (selectors.js).
 *   What stands for a failed picture, and where: placeOf() and standInFor(); its look: .pe-nopic in the
 *   stylesheet (_paper-forms.scss). Every decision is logged as the step `fit:pictures`. A site switches this
 *   rule off with `forms: { pictures: false }`.
 */

import { make, shortUrl } from '../forms/frame.js';
import { closeMargins, diagramsReady, seeLate, waitNumber } from '../forms/mermaid.js';
import { givenSide, isOurs, writtenSpeck } from '../page.js';

/** The mark of a picture whose shape the stylesheet knows, and the property that says it (width by height). */
const SHAPED = 'data-pe-ratio';
const SHAPE = '--pe-ratio';
/** The mark of a picture that has a line to itself on paper and shared one on the screen; it says where its box sets its lines. */
const ALONE = 'data-pe-alone';
/** The mark of a box in a list item that holds a picture under the item's words. */
const IN_ITEM = 'data-pe-in-item';
/** The margins that part a picture from what stands beside it. */
const SIDES = ['margin-left', 'margin-right'];
/** A picture its author gave at most this many px of height (or, with no height given, of width) is a sign, not a figure. */
const SIGN_MOST = 40;
/** How long ready() waits for one lazy picture's file, in ms. */
const LOAD_LIMIT_MS = 10000;
/** Where ready() keeps its copies (picture -> copy) in ctx.cache: a copy keeps its file in the browser's memory. */
const COPIES = 'fit:pictures';
/** Where ready() keeps what it learnt of a picture's file: picture -> { src, loads }, `src` the address it asked for. */
const ANSWERS = 'fit:pictures:answers';
/** A drawing (an SVG file). One that has loaded may report no size of its own: not in Chrome, which gives it one. */
const DRAWING_FILE = /\.svg(?:[?#]|$)/i;
/** An address that holds the picture itself: it has no file, so no name. */
const NO_FILE = /^(data|blob):/i;
/** A file's name ends like this; an address that does not is printed whole. */
const FILE_ENDING = /\.[a-z0-9]{2,5}$/i;
/** How an element that stands in a line of text is displayed (a picture's neighbours, the wrappers it sits in). */
const IN_LINE = /^(inline|contents)/;
/** The sign and the first word of a failed picture's text are held on one line, for a word of up to this many characters. */
const HELD_MOST = 24;

/** What stands for a failed picture (see the top of the file). */
const BOX = 'box';
const LINE = 'line';

/** The SVG namespace, and the sign: a picture torn across, one path on a 24 by 24 grid as the cards' icons are. */
const SVG_NS = 'http://www.w3.org/2000/svg';
const TORN_PICTURE = 'M21 5v6.59l-3-3.01-4 4.01-4-4-4 4-3-3.01V5c0-1.1.9-2 2-2h14c1.1 0 2 .9 2 2zm-3 6.42l3 3.01V19c0 1.1-.9 2-2 2H5c-1.1 0-2-.9-2-2v-6.58l3 2.99 4-4 4 4 4-3.99z';

/** A picture's address, as its author wrote it (a server's own name is no part of what is printed); for one with sources only, the browser's choice. */
function addressOf(picture) {
	return picture.getAttribute('src') || picture.currentSrc || '';
}

/**
 * Whether a picture failed to load. One that has a size has loaded, whatever its copy met at idle. Otherwise what
 * ready() learnt of this address holds; and with no answer (a print before idle is over, a file that is late) a
 * picture the browser is done with and that has no size has failed. That last is so in Chrome (a drawing that failed
 * reports 0 by 0, one that loaded never does); in another browser a drawing with no size of its own may report the
 * same once loaded, so without an answer a drawing is left as it is there.
 */
export function failed(ctx, picture) {
	if (picture.naturalWidth > 0) return false;
	const answer = (ctx.cache.get(ANSWERS) || new Map()).get(picture);
	if (answer && answer.src === picture.getAttribute('src')) return !answer.loads;
	return Boolean(picture.complete) && (ctx.caps.exactCount || !DRAWING_FILE.test(addressOf(picture)));
}

/** True for a picture with words on its line: before or after it, up to the next line break or block, through the wrappers it sits in. */
function amongWords(ctx, picture) {
	const displayOf = (element) => ctx.win.getComputedStyle(element).display;
	for (let at = picture; at && at !== ctx.text; at = at.parentElement) {
		for (const next of ['previousSibling', 'nextSibling']) {
			for (let node = at[next]; node; node = node[next]) {
				if (node.nodeType === 1) {
					const display = displayOf(node);
					if (display === 'none') continue;
					if (node.localName === 'br' || !IN_LINE.test(display)) break;
				} else if (node.nodeType !== 3) continue;
				if (node.textContent.trim() !== '') return true;
			}
		}
		if (!at.parentElement || !IN_LINE.test(displayOf(at.parentElement))) return false;
	}
	return false;
}

/** What stands for a failed picture: BOX, LINE or null (see the top of the file). It only reads. */
function placeOf(ctx, picture) {
	if (addressOf(picture) === '' || picture.closest('[data-pe-hide]') || writtenSpeck(picture)) return null;
	const height = givenSide(picture, 'height');
	const side = height !== null ? height : givenSide(picture, 'width');
	return (side !== null && side <= SIGN_MOST) || amongWords(ctx, picture) ? LINE : BOX;
}

/** The name of a picture's file, without the build's hash; an address that ends in no file's name, whole; '' for one that is the picture itself. */
function fileName(ctx, picture) {
	const address = addressOf(picture);
	if (NO_FILE.test(address)) return '';
	const path = address.split(/[?#]/)[0];
	const name = path.split('/').pop().replace(ctx.sel.hooks.docusaurus.assetHash, '$1');
	const shown = FILE_ENDING.test(name) ? name : shortUrl(path);
	try {
		return decodeURIComponent(shown);
	} catch {
		return shown; // (a % that starts no code)
	}
}

/** The sign of a picture that is not there: hidden from screen readers, which have the words beside it. */
function tornPicture(doc) {
	const sign = doc.createElementNS(SVG_NS, 'svg');
	sign.setAttribute('viewBox', '0 0 24 24');
	sign.setAttribute('aria-hidden', 'true');
	const path = doc.createElementNS(SVG_NS, 'path');
	path.setAttribute('d', TORN_PICTURE);
	sign.appendChild(path);
	return sign;
}

/** What is printed in a failed picture's place (span.pe-nopic): the sign, and the picture's own words for itself. */
function standInFor(ctx, picture, place) {
	const { doc } = ctx;
	const words = (picture.getAttribute('alt') || '').trim();
	const sign = tornPicture(doc);
	if (place === BOX) {
		const name = words ? '' : fileName(ctx, picture);
		return make(doc, 'span', 'pe-nopic', [sign, words ? make(doc, 'span', 'pe-nopic-words', [words]) : null, name ? make(doc, 'i', null, [name]) : null]);
	}
	// (In a line the sign keeps to the first word: a line may not break between the two. A file's name is no part of a sentence.)
	const [first, ...rest] = words.split(/\s+/);
	const held = first.length <= HELD_MOST;
	return make(doc, 'span', 'pe-nopic pe-nopic-line', [
		make(doc, 'span', 'pe-nobr', [sign, held && first ? make(doc, 'span', 'pe-nopic-first', [first]) : null]),
		(held ? rest : [first, ...rest]).map((word) => ` ${word}`).join(''),
	]);
}

/** Takes a failed picture off the sheet, marks it as broken, and puts what stands for it right after it (after its <picture>, when it has one). */
function leaveOut(ctx, picture, place) {
	if (place) {
		const holder = holderOf(picture) || picture;
		ctx.ledger.insert(standInFor(ctx, picture, place), holder.parentNode, holder.nextSibling);
	}
	ctx.ledger.attr(picture, 'data-pe-hide', '');
	ctx.ledger.attr(picture, 'data-pe-broken', '');
}

/** True for a picture its author gave a width, in whatever unit: in its own style, or by its attribute. */
function hasWidth(picture) {
	const own = picture.style.getPropertyValue('width');
	return own ? own !== 'auto' : Number.parseFloat(picture.getAttribute('width')) > 0;
}

/**
 * A picture's own shape, width by height: its file's. Where the page has not loaded the file yet it is its copy's
 * (ready()), else what both its attributes say (a build writes them from the file). 0 when nothing says it.
 */
function shapeOf(ctx, picture) {
	for (const one of [picture, keptMap(ctx, COPIES).get(picture)]) {
		if (one && one.naturalWidth > 0 && one.naturalHeight > 0) return one.naturalWidth / one.naturalHeight;
	}
	const [width, height] = ['width', 'height'].map((side) => (/%/.test(picture.getAttribute(side) || '') ? 0 : Number.parseFloat(picture.getAttribute(side))));
	return width > 0 && height > 0 ? width / height : 0;
}

/** True for a picture its author cut to a box of their own: both sides in its own style, and a file that fills them. */
function cropped(ctx, picture) {
	return ['width', 'height'].every((side) => Number.parseFloat(picture.style.getPropertyValue(side)) > 0) && /^(cover|none)$/.test(ctx.win.getComputedStyle(picture).objectFit);
}

/**
 * Says the shape of the pictures their author gave a size, for the stylesheet to hold it (see A PICTURE KEEPS ITS
 * SHAPE), and gives one with a height alone the width that goes with it: how many, and which had a height alone.
 */
function keepShapes(ctx, pictures) {
	const sized = [];
	for (const picture of pictures) {
		if (picture.closest('[data-pe-hide]')) continue;
		if (cropped(ctx, picture)) continue;
		const height = hasWidth(picture) ? null : givenSide(picture, 'height');
		// (a width may come from a class as well: the shape is said of every picture, the width is given only for a height)
		const shape = shapeOf(ctx, picture);
		if (shape > 0) sized.push({ picture, shape, height: height > 0 ? height : null });
	}
	for (const { picture, shape, height } of sized) {
		ctx.ledger.attr(picture, SHAPED, '');
		ctx.ledger.style(picture, SHAPE, String(Math.round(shape * 1e5) / 1e5));
		if (height !== null) ctx.ledger.style(picture, 'width', `${Math.round(height * shape * 10) / 10}px`);
	}
	return { shaped: sized.length, byHeight: sized.filter(({ height }) => height !== null).map(({ picture }) => ctx.log.el(picture)) };
}

/** The box a picture stands in a line of (through the links and the frames of the line around it); null for one that is a block, or that the text flows around. */
function lineBoxOf(ctx, picture) {
	const styleOf = (element) => ctx.win.getComputedStyle(element);
	const own = styleOf(picture);
	if (!IN_LINE.test(own.display) || (own.float && own.float !== 'none')) return null;
	let box = picture.parentElement;
	while (box !== ctx.text && IN_LINE.test(styleOf(box).display)) box = box.parentElement;
	return box;
}

/** Marks the pictures that were to stand side by side and stand alone on their line on paper (see PICTURES SIDE BY SIDE): how many. */
function setApart(ctx, pictures) {
	const parted = pictures.filter((picture) => SIDES.some((side) => Number.parseFloat(picture.style.getPropertyValue(side)) > 0) && !picture.closest('[data-pe-hide]'));
	const alone = [];
	for (const box of new Set(parted.map((picture) => lineBoxOf(ctx, picture)))) {
		if (!box || box.closest('td, th')) continue;
		const rows = new Map();
		let breaks = 0;
		for (const one of box.querySelectorAll('img, br')) one.localName === 'br' ? (breaks += 1) : rows.set(one, breaks);
		const row = (picture) => rows.get(picture);
		const there = pictures.filter((picture) => box.contains(picture) && lineBoxOf(ctx, picture) === box).map((picture) => ({ picture, r: picture.getBoundingClientRect() })).filter(({ r }) => r.width > 0 && r.height > 0);
		const { textAlign = '' } = ctx.win.getComputedStyle(box);
		const at = /center/.test(textAlign) ? 'center' : /right|end/.test(textAlign) ? 'end' : 'start';
		for (const one of there) {
			const beside = there.filter((other) => row(other.picture) === row(one.picture));
			const apart = there.every((other) => other === one || other.r.top >= one.r.bottom - 1 || other.r.bottom <= one.r.top + 1);
			if (beside.length > 1 && apart && !amongWords(ctx, one.picture)) alone.push([one.picture, at, one === there.at(-1)]);
		}
	}
	for (const [picture, at, last] of alone) {
		ctx.ledger.attr(picture, ALONE, at);
		if (last) ctx.ledger.attr(picture, 'data-pe-alone-last', '');
	}
	return alone.length;
}

/** The block of a list item that holds a picture and no word, under something else of the item: a line of its words, another block. Null for any other picture. */
function boxInItem(ctx, picture) {
	const item = picture.closest('li');
	if (!item || !ctx.text.contains(item) || picture.parentElement === item) return null;
	let box = picture.parentElement;
	while (box.parentElement !== item) box = box.parentElement;
	const over = Array.from(item.childNodes).slice(0, Array.from(item.childNodes).indexOf(box));
	const led = over.some((node) => (node.nodeType === 3 ? node.nodeValue.trim() !== '' : node.nodeType === 1 && node.localName !== 'br' && !node.hasAttribute('data-pe-hide')));
	const own = ['margin-top', 'margin-bottom'].some((side) => box.style.getPropertyValue(side) !== '');
	return led && !own && box.textContent.trim() === '' && !IN_LINE.test(ctx.win.getComputedStyle(box).display) ? box : null;
}

/** Marks the boxes of the pictures in list items (boxInItem()), for the stylesheet to give them their room: how many. */
function markInItems(ctx, pictures) {
	const boxes = new Set(pictures.filter((picture) => !picture.closest('[data-pe-hide]')).map((picture) => boxInItem(ctx, picture)));
	boxes.delete(null);
	for (const box of boxes) ctx.ledger.attr(box, IN_ITEM, '');
	return boxes.size;
}

/** The <picture> an image is in, or null. */
function holderOf(picture) {
	return picture.parentElement && picture.parentElement.localName === 'picture' ? picture.parentElement : null;
}

/**
 * A copy of a lazy picture that loads its file now: the picture copied with its <picture> and sources
 * when it has them, so the browser picks the same file, and made eager before the browser starts on it.
 * `done` resolves to true once the copy has loaded, false once it has failed, null when it is not known in
 * time; it never rejects.
 */
function preload(ctx, picture) {
	const holder = holderOf(picture);
	const copy = holder ? holder.cloneNode(true).querySelector('img') : picture.cloneNode(false);
	copy.loading = 'eager';
	const done = new Promise((resolve) => {
		const timer = ctx.win.setTimeout(() => resolve(null), LOAD_LIMIT_MS);
		const end = (loads) => {
			ctx.win.clearTimeout(timer);
			resolve(loads);
		};
		copy.addEventListener('load', () => end(true), { once: true });
		copy.addEventListener('error', () => end(false), { once: true });
		// (A picture with no address is done at once, and no event comes: what the picture itself says holds.)
		if (copy.complete) end(copy.naturalWidth > 0 ? true : null);
	});
	return { copy, done };
}

/** A map of ready()'s in ctx.cache, made the first time. */
function keptMap(ctx, name) {
	if (!ctx.cache.has(name)) ctx.cache.set(name, new Map());
	return ctx.cache.get(name);
}

/** Whether a picture on the page that reports no size has loaded all the same: true or false, as the browser says when asked to draw it. */
function drawn(picture) {
	return picture.decode().then(() => true, () => false);
}

export default {
	id: 'pictures',
	order: 30,

	/** Asked again while the site draws its diagrams once more, ready() is a new one; else once for the page. */
	readyKey: waitNumber,

	ready(ctx) {
		const copies = keptMap(ctx, COPIES);
		const answers = keptMap(ctx, ANSWERS);
		const waits = [diagramsReady(ctx)];
		for (const picture of ctx.text.querySelectorAll('img')) {
			// (what an earlier ready() learnt of the same file holds)
			if (isOurs(picture) || (answers.has(picture) && answers.get(picture).src === picture.getAttribute('src'))) continue;
			let answer = null;
			if (picture.matches(ctx.sel.embeds.lazyImage)) {
				const { copy, done } = preload(ctx, picture);
				copies.set(picture, copy);
				answer = done;
			} else if (picture.complete && !picture.naturalWidth && typeof picture.decode === 'function') {
				answer = drawn(picture);
			}
			if (!answer) continue;
			const src = picture.getAttribute('src');
			waits.push(answer.then((loads) => {
				if (loads !== null) answers.set(picture, { src, loads });
			}));
		}
		return Promise.all(waits);
	},

	apply(ctx) {
		const started = ctx.win.performance.now();
		const own = (picture) => !isOurs(picture);
		const pictures = Array.from(ctx.text.querySelectorAll('img')).filter(own);
		const answers = ctx.cache.get(ANSWERS) || new Map();
		// (First, while the page stands as the paper forms left it: it asks for the boxes of what the drawings draw.)
		const done = { lazy: 0, loaded: 0, broken: [], margins: closeMargins(ctx) };
		for (const picture of pictures) {
			if (!picture.matches(ctx.sel.embeds.lazyImage)) continue;
			const answer = answers.get(picture);
			done.lazy += 1;
			if (answer && answer.loads) done.loaded += 1;
			ctx.ledger.prop(picture, 'loading', 'eager');
		}
		const gone = pictures.filter((picture) => failed(ctx, picture) && (picture.closest('[data-pe-hide]') || ctx.win.getComputedStyle(picture).display !== 'none'));
		// (Every place is read before the first is filled: the words that stand for one picture are no words of its neighbour's line.)
		const places = gone.map((picture) => placeOf(ctx, picture));
		gone.forEach((picture, at) => {
			done.broken.push({ el: ctx.log.el(picture), place: places[at] || 'none' });
			leaveOut(ctx, picture, places[at]);
		});
		Object.assign(done, keepShapes(ctx, pictures));
		done.apart = setApart(ctx, pictures);
		done.inItems = markInItems(ctx, pictures);
		const late = seeLate(ctx);
		ctx.log.step('fit:pictures', ctx.win.performance.now() - started, { pictures: pictures.length, ...done, ...(late ? { late } : {}) });
	},
};
