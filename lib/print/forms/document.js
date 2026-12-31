/**
 * forms/document.js: the paper form of an embedded PDF (the PDF viewer). Paper gets a card in its place: what the
 * document is (its file's name; its pages, their paper and its size, each where it is known), and where to read it, as
 * a line and as a QR code. Both lead to the place on the page where the document is shown, not to the file: a reader
 * who scans the code stands in front of the document, with the page's text around it. With the `docs` option at "card"
 * that is all. At "first" the document's first page stands under the card as a picture, at "pages" every page up to
 * DOC_MAX, each whole on a sheet, with the page's words laid over it in ink nobody sees so that the saved PDF can still
 * be searched. The shape every paper form has is written out in forms/frame.js.
 *
 * WHAT IS DRAWN, AND WHEN
 *   The card costs a page nothing: what it says is read off the page as it stands (forms/viewer-file.js), and nothing is
 *   loaded, opened or drawn for it, at idle neither. A document's pages take pdf.js, its worker, the file once more and
 *   a drawing of every page, so they are drawn once somebody asks for them (asked()): at idle for a reader whose choice
 *   for the session is "first" or "pages", and at the moment a reader makes that choice in the options step, whose
 *   count then waits for them (lifecycle.js, faces()). A page is kept as soon as it is drawn: where the wait runs out,
 *   the pages that are there are printed and the line under them names the rest. pdf.js comes from
 *   ctx.bridge.load('pdfjs') and is optional per site: without it the card prints, and the facts say why.
 *   Where it, its worker or the file does not load, the card prints as well, the failure is logged, and the choice
 *   made again tries again (registry.js, WHAT A CHOICE ASKS FOR).
 *   What the card says of the file is the page's own viewer's, and a viewer opens its file once it has come on
 *   screen: a tenth of a second after the page is first drawn, for one at the top of a page. A print icon pressed
 *   before that had a card without the line of its pages, paper and size, and kept it so while the edition was on.
 *   So the form has settled(): for a viewer that is on screen and has not opened its file yet, it looks until it
 *   has (OPENS_WAIT_MS at the most), and the edition waits that moment before it is put on, or is told when the
 *   file was slower (registry.js, WHAT AN ELEMENT SAYS A MOMENT LATER). A viewer that is not on screen opens
 *   nothing, and nothing is waited for: its card says what the page says, as before.
 *
 * HOW LARGE A PAGE IS DRAWN
 *   A document's page is a page of text, not a picture: drawn small it is there and says nothing. (A page of
 *   10 pt text that is all a page of the site has, /docs/teaching-portfolio/educational-philosophy, was drawn
 *   at 57% of its size on paper to stand under the title block and the card: words of 3.7 pt. The first page
 *   of /docs/noteworthy-books/how-to-solve-it was drawn at 73% to bring the closing lines onto its sheet: 5 pt.)
 *   So the form reckons, from the page's own text (the size of its words is in the file: wordsOf()), how small it
 *   may be drawn before its words fall under WORDS_LEAST on paper, and nothing draws it smaller: not the height
 *   the `docs` option gives it (TALL_IN), not what closes a hole or saves a last sheet (measure/holes.js and
 *   lastsheet.js read the smallest share off the page: --pe-fit-min), and where they take the sheet's column for
 *   a wider one than the page stands in, the page's own width holds. Where the file does not say how large the
 *   words are (a scan), the page keeps BLIND_LEAST of the width the column gives it. A sheet more is the lesser
 *   evil. A page whose words are too small on any sheet is drawn as large as the sheet takes it.
 *   A FIRST PAGE ALONE (`docs: 'first'`) is there to know the document by; who wants to read it asks
 *   for its pages. So it is drawn at the size its words can be read at where its sheet has the room, and what
 *   closes a hole or saves a last sheet may draw it smaller, down to SHARE_LEAST of that size (words of 4.7 pt at
 *   the least, where a picture has 0.72 of its size; a page whose words are smaller than that on any sheet stays
 *   as large as the sheet takes it). Held to the readable size whatever it cost, the first page
 *   on /docs/noteworthy-books/how-to-solve-it left a second sheet with one line and the closing lines on it for
 *   want of 0.3 pt: at 0.79 of its size (6.2 pt) all of it stands on one sheet. With `docs: 'pages'` nothing is
 *   drawn under the readable size, as before. (The page that is all /docs/teaching-portfolio/educational-philosophy
 *   has would need 0.59 to stand under the title block and the card with the closing lines: it keeps its size and
 *   its own sheet, and the first sheet is the title's.)
 *   A page with few words (fewer than LETTERS_LEAST letters: a cover, a title page, a slide) is there to be known
 *   again, not to be read: it goes by its words too, but nothing holds it taller for them than a first page is
 *   drawn. (Taken for a scan, as any page under 200 letters first was, a title page of 99 letters of 12 to 26 pt
 *   came 7.6 in tall and took a second sheet, half of the first one empty.) Few and small letters are a stamp on a
 *   scan (STAMP_LETTERS).
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc-forms.js:140-219   paperName, fileSize, documentShots
 *   print-poc-forms.js:464-478   waiting for the viewer's file
 *   print-poc-forms.js:539-569   the card, the drawn pages and the line for the pages left out
 *   What was found and drawn is listed in ctx.facts.docs. Word keys: cardDocument, cardDocumentPages,
 *   cardDocumentRead, cardDocumentPlain, cardDocumentMore, cardDocumentPage, paperSize*, fileSize*.
 *   Changed from the prototype: which file a viewer shows is asked of the viewer (forms/viewer-file.js), not
 *   guessed from what the page fetched; what was drawn lives in ctx.cache (the prototype's list outlived a page
 *   change, F:865); each page's picture carries its width and height (the prototype's F2); the line for the pages
 *   left out has a form for one page (the prototype printed "Pages 13 to 13", F:559-560).
 *
 * HOW TO CHANGE IT
 *   How many pages are drawn and how sharp: DOC_MAX, DOC_WIDTH and SCALE_MAX (which choice asks for how many:
 *   ASKED); how long ready() waits until the page says which file it is: ADDRESS_WAIT_MS; how long a viewer on screen
 *   is looked at until it has opened its file: OPENS_WAIT_MS. What the card can say of a
 *   file nobody opened: forms/viewer-file.js. How tall a page is drawn: TALL_IN; the smallest size of its
 *   words: WORDS_LEAST. The look: .pe-doc in the stylesheet
 *   (_paper-forms.scss). To change when this form runs among the forms: `order`. A site switches
 *   it off with `forms: { document: false }`.
 */

import { messageOf } from '../log.js';
import { textArea } from '../measure/constants.js';
import { anchorUrl, codeFact, kept, make, online, standIn } from './frame.js';
import { fileOf, viewersOf } from './viewer-file.js';

/** The most pages of one document put on paper. */
const DOC_MAX = 12;

/** How many of a document's pages each choice of the `docs` option asks for. */
const ASKED = Object.freeze({ card: 0, first: 1, pages: DOC_MAX });

/** Pixels across one drawn page: about 230 dots per inch at the sheet's text width. */
const DOC_WIDTH = 1500;

/** A small page is drawn at most this many times its own size. */
const SCALE_MAX = 3.2;

/** How long ready() waits for the page to say which file a viewer shows, and how often it looks, in ms. */
const ADDRESS_WAIT_MS = 9000;
const LOOK_EVERY_MS = 120;

/** How long a viewer that is on screen is looked at until it has opened its file (settled()). */
const OPENS_WAIT_MS = 9000;

/** A page's words are measured in this font at this size, in pixels, to stretch each run to its true width. */
const RULER_PX = 100;
const RULER_FONT = `${RULER_PX}px sans-serif`;

/** Where a run's top sits above its baseline, as a share of its size. */
const RUN_TOP = 0.82;

/** How far a run of words may be stretched or squeezed to its true width. */
const STRETCH_MIN = 0.25;
const STRETCH_MAX = 4;

/** Paper sizes with a name, in points, and how near a page must come to one (points). */
const PAPERS = Object.freeze([
	{ w: 612, h: 792, key: 'paperSizeLetter' },
	{ w: 595, h: 842, key: 'paperSizeA4' },
	{ w: 792, h: 612, key: 'paperSizeLetterLandscape' },
]);
const NEAR_POINTS = 3;

/** Points in an inch and in a CSS px, and bytes in a kilobyte and a megabyte. */
const POINTS_PER_INCH = 72;
const POINTS_PER_PX = 0.75;
const KILOBYTE = 1024;
const MEGABYTE = 1048576;

/**
 * How tall a page is drawn at most, in inches: with `docs` at "pages", the first page alone with "first", and the
 * page that ends the text (it leaves room for the closing lines under it). A page whose words need more has more,
 * up to all that a sheet has over its caption (CAPTION, in points: the stylesheet's .pe-doc-caption and the page's
 * two rules, with a point or two to spare).
 */
const TALL_IN = Object.freeze({ pages: 8.15, first: 3.7, last: 7.25 });
const CAPTION = 14;

/** In a compact print the first page alone is as much smaller as any picture's height is (_tokens.scss, --pe-figure-cap: 6.5in for 8.3in). */
const COMPACT_FIRST = 0.78;

/** The words of a page are at least this tall on paper, in points: the size under which the diagnostics call a type shrunk. */
const WORDS_LEAST = 6.5;

/** The size of a page's words: at most this share of its letters are smaller (notes, indices, a stamp). */
const SMALLER_LETTERS = 0.25;

/** With fewer letters than this a page's words are few: a cover, a title page, a slide. Its size goes by them still, but it is held no taller for them than a first page is drawn. */
const LETTERS_LEAST = 200;

/** Few letters smaller than this, in points, are a stamp on a scan: they say nothing of how large the page's words are. */
const STAMP_LETTERS = 10;

/** A page that does not say it keeps this share of the width the column gives it. */
const BLIND_LEAST = 0.85;

/** However large its words, a page is not drawn under this share of its size, as no picture is (measure/holes.js: FIT_MIN). */
const SHARE_LEAST = 0.72;

/** Resolves with what look() gives once that is something, or with its last answer after `ms` (a capped number of looks). */
function until(ctx, look, ms) {
	const rounds = Math.ceil(ms / LOOK_EVERY_MS);
	return new Promise((resolve) => {
		let round = 0;
		const again = () => {
			const found = look();
			if (found || round >= rounds) {
				resolve(found);
				return;
			}
			round += 1;
			ctx.win.setTimeout(again, LOOK_EVERY_MS);
		};
		again();
	});
}

/** The copies of pdf.js whose worker's file has been seen to be there. */
const HAS_WORKER = new WeakSet();

/** pdf.js from the site, ready for use, or the reason the site has none: { library } or { why }. Rejects where it does not load. */
async function pdfjsOf(ctx) {
	if (!ctx.bridge || typeof ctx.bridge.load !== 'function') return { why: 'this site gives the edition no pdf.js' };
	try {
		const library = await ctx.bridge.load('pdfjs');
		if (!library) return { why: 'this site has no pdf.js' };
		// (pdf.js keeps a worker that did not load as it is until the page is loaded again, and every document fails with
		// it: version 3.11. So the worker's file is asked for here first; pdf.js then has it from the browser's cache.)
		if (!HAS_WORKER.has(library)) {
			const worker = await ctx.win.fetch(library.GlobalWorkerOptions.workerSrc);
			if (!worker.ok) throw new Error(`its worker answered ${worker.status}`);
			await worker.arrayBuffer();
			HAS_WORKER.add(library);
		}
		return { library };
	} catch (error) {
		throw new Error(`pdf.js did not load: ${messageOf(error)}`);
	}
}

/** One page drawn whole, with its words: { data, width, height, wpt, hpt, runs }. */
async function drawPage(ctx, library, pdf, number, ruler) {
	const page = await pdf.getPage(number);
	const base = page.getViewport({ scale: 1 });
	const view = page.getViewport({ scale: Math.min(SCALE_MAX, DOC_WIDTH / base.width) });
	const canvas = ctx.doc.createElement('canvas');
	canvas.width = Math.round(view.width);
	canvas.height = Math.round(view.height);
	await page.render({ canvasContext: canvas.getContext('2d'), viewport: view }).promise;
	const content = await page.getTextContent();
	// Each run: its text, its left and top as a share of the page, its type size as a share of the page's width,
	// and how far to stretch it to its true width. Its place comes through the page's own transform, which knows
	// a page whose corner is not at zero, or that is turned; a run of no size takes its height.
	const runs = [];
	for (const item of content.items) {
		if (!item.str || !item.str.trim()) continue;
		const at = library.Util.transform(base.transform, item.transform);
		const size = Math.hypot(at[2], at[3]) || item.height;
		if (!size) continue;
		ruler.font = RULER_FONT;
		const natural = (ruler.measureText(item.str).width / RULER_PX) * size;
		const left = Math.min(Math.max(at[4], 0), base.width - 1);
		const top = Math.min(Math.max(at[5] - size * RUN_TOP, 0), base.height - size);
		const stretch = natural && item.width ? Math.min(STRETCH_MAX, Math.max(STRETCH_MIN, item.width / natural)) : 1;
		runs.push([item.str, left / base.width, top / base.height, size / base.width, stretch]);
	}
	return { data: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height, wpt: base.width, hpt: base.height, runs };
}

/**
 * What ready() keeps of a viewer's document: { address, total, bytes, shots, why, turn }. `shots` grows page by page;
 * `total` is 0 until the document was opened; `why` says what kept it from being drawn; `turn` is the drawing under
 * way (one at a time: draw()).
 */
function madeFor(viewer, ctx) {
	const store = kept(ctx, 'document');
	if (!store.has(viewer)) store.set(viewer, { address: '', total: 0, bytes: 0, shots: [], why: '', turn: Promise.resolve() });
	return store.get(viewer);
}

/**
 * Draws a viewer's document up to its page `most`, on from what is drawn already. `bytes` is the file's whole size: the
 * larger of the page's own whole fetches of it and the length pdf.js read from the server's answer (the total a range
 * names; a fetch cut short is smaller); 0, and no size on the card, when neither says.
 */
async function draw(ctx, viewer, made, most) {
	made.why = '';
	const { library, why } = await pdfjsOf(ctx);
	if (!library) {
		made.why = why;
		return;
	}
	const file = await until(ctx, () => fileOf(ctx, viewer), ADDRESS_WAIT_MS);
	if (!file) throw new Error('the page does not say which file the viewer shows');
	if (made.address !== file.address) Object.assign(made, { address: file.address, total: 0, bytes: file.bytes, shots: [] });
	if (made.total > 0 && made.shots.length >= Math.min(made.total, most)) return;
	const task = library.getDocument({ url: file.address, isEvalSupported: false });
	task.onProgress = (progress) => {
		if (progress && progress.total > made.bytes) made.bytes = progress.total;
	};
	const pdf = await task.promise;
	try {
		const ruler = ctx.doc.createElement('canvas').getContext('2d');
		made.total = pdf.numPages;
		while (made.shots.length < Math.min(made.total, most)) made.shots.push(await drawPage(ctx, library, pdf, made.shots.length + 1, ruler));
	} finally {
		// The pictures are made: the document is let go of in pdf.js's worker (it can only fail when already gone).
		pdf.destroy().catch(() => {});
	}
}

/**
 * What is known of a viewer's document: { name, total, wpt, hpt, bytes, shots } (0 or '' for what is not), or null where
 * not even the page knows which file it shows. What was drawn of another file than the one the viewer shows by now is
 * not this document's.
 */
function known(viewer, ctx) {
	const file = fileOf(ctx, viewer);
	if (!file) return null;
	const made = madeFor(viewer, ctx);
	if (made.shots.length === 0 || made.address !== file.address) return { ...file, shots: [] };
	const [{ wpt, hpt }] = made.shots;
	return { name: file.name, total: made.total, wpt, hpt, bytes: made.bytes, shots: made.shots };
}

/** True where a viewer has opened its file: the page then says how many pages the document has. */
function opened(viewer, ctx) {
	const file = fileOf(ctx, viewer);
	return Boolean(file && file.total > 0);
}

/** True where some of a viewer's box is on screen: a viewer opens its file once it is, and not before. */
function onScreen(viewer, ctx) {
	const box = viewer.getBoundingClientRect();
	return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < ctx.win.innerHeight;
}

/** The paper of a document, by its first page, as the edition's texts say it; '' when it is not known. */
function paperText(ctx, { wpt, hpt }) {
	if (!wpt || !hpt) return '';
	const named = PAPERS.find((paper) => Math.abs(wpt - paper.w) < NEAR_POINTS && Math.abs(hpt - paper.h) < NEAR_POINTS);
	if (named) return ctx.t(named.key);
	const inches = (points) => String(Math.round((points / POINTS_PER_INCH) * 10) / 10);
	return ctx.t('paperSizeInches', { w: inches(wpt), h: inches(hpt) });
}

/** A file's size, as the edition's texts say it; '' when it is not known. */
function sizeText(ctx, bytes) {
	if (!bytes) return '';
	if (bytes < MEGABYTE) return ctx.t('fileSizeKB', { n: Math.max(1, Math.round(bytes / KILOBYTE)) });
	return ctx.t('fileSizeMB', { n: Math.round((bytes / MEGABYTE) * 10) / 10 });
}

/** A share as a percentage for a style, with three decimals. */
function percent(share) {
	return `${Math.round(share * 100000) / 1000}%`;
}

/** The size of a page's words in points, as its own text says it (0 where it does not), and whether they are few: a cover, a slide. */
function wordsOf(shot) {
	const runs = shot.runs.map(([text, , , size]) => ({ size: size * shot.wpt, letters: text.replace(/\s+/g, '').length })).sort((a, b) => a.size - b.size);
	const letters = runs.reduce((sum, run) => sum + run.letters, 0);
	if (letters === 0) return { size: 0, few: false };
	let smaller = 0;
	const { size } = runs.find((run) => {
		smaller += run.letters;
		return smaller > letters * SMALLER_LETTERS;
	});
	const few = letters < LETTERS_LEAST;
	// (few and small letters are a stamp on a scan)
	return few && size < STAMP_LETTERS ? { size: 0, few: false } : { size, few };
}

/**
 * How tall a page is drawn on this paper, in points: { least, here, last }. `least`: no smaller than this in any
 * case (the height its words can be read at; for a first page alone what a repair may leave of that). `here` and
 * `last` (where it ends the text) are each { tall, share }: its height, and the smallest share of it that closing
 * a hole or saving a last sheet may leave.
 */
function sizesOf(ctx, shot) {
	const { docs, density } = ctx.options;
	const sheet = textArea(ctx.options);
	const tallOf = (width) => (width * shot.hpt) / shot.wpt;
	const inches = (tall) => tall * POINTS_PER_INCH;
	const across = Math.min(shot.wpt, sheet.w * POINTS_PER_PX);
	const most = Math.min(tallOf(across), sheet.h * POINTS_PER_PX - CAPTION);
	const { size: words, few } = wordsOf(shot);
	// (a page with few words is there to be known again, not to be read: it need not be larger than a first page is anywhere)
	const readable = words ? (shot.hpt * WORDS_LEAST) / words : tallOf(across) * BLIND_LEAST;
	const least = Math.min(most, few ? Math.min(readable, inches(TALL_IN.first * COMPACT_FIRST)) : readable);
	// (the first page alone: readable where its sheet has the room, and for a hole or a last sheet down to SHARE_LEAST of that: A FIRST PAGE ALONE, the top of the file)
	const alone = docs === 'first';
	const wanted = TALL_IN[docs] * (alone && density === 'compact' ? COMPACT_FIRST : 1);
	const floor = alone ? Math.min(least, readable * SHARE_LEAST) : least;
	const drawn = (want, share) => {
		const tall = Math.min(most, Math.max(inches(want), least));
		return { tall, share: Math.max(floor / tall, share(tall)) };
	};
	return {
		least: floor,
		here: drawn(wanted, () => SHARE_LEAST),
		// (drawn that large only since it ends the text: for a hole before it, down to the size it has anywhere else)
		last: drawn(TALL_IN.last, (tall) => Math.min(SHARE_LEAST, inches(TALL_IN.first) / tall)),
	};
}

/** A height and a share as the stylesheet reads them; a share is rounded up, so the words do not fall short by a hair. */
const points = (tall) => `${Math.round(tall * 10) / 10}pt`;
const atLeast = (share) => String(Math.min(1, Math.ceil(share * 1000 - 1e-6) / 1000));

/** One drawn page on paper: the picture, its words in unseen ink, and its caption. */
function pageOnPaper(ctx, file, shot, index) {
	const { doc } = ctx;
	const words = shot.runs.map(([text, left, top, size, stretch]) => {
		const run = make(doc, 'span', 'pe-doc-run', [text]);
		run.setAttribute('style', `left:${percent(left)};top:${percent(top)};font-size:${Math.round(size * 100000) / 1000}cqw;transform:scaleX(${Math.round(stretch * 1000) / 1000})`);
		return run;
	});
	const picture = make(doc, 'img');
	picture.setAttribute('src', shot.data);
	picture.setAttribute('alt', '');
	picture.setAttribute('width', String(shot.width));
	picture.setAttribute('height', String(shot.height));
	const sheet = make(doc, 'div', 'pe-doc-sheet', [picture, make(doc, 'div', 'pe-doc-words', words)]);
	// Never wider than the column, never larger than life, as tall as it is given (--pe-doc-h) and never so small that its words cannot be read.
	const { least, here, last } = sizesOf(ctx, shot);
	sheet.setAttribute('style', `width:min(100%,${Math.round(shot.wpt)}pt,calc(max(var(--pe-doc-h),${points(least)}) * ${Math.round((shot.wpt / shot.hpt) * 10000) / 10000}))`);
	const caption = make(doc, 'span', 'pe-doc-caption', ctx.t.parts('cardDocumentPage', { name: file.name, page: make(doc, 'b', null, [index + 1]), total: file.total }));
	const page = make(doc, 'div', 'pe-doc-page', [sheet, caption]);
	// (the picture's height is the frame's: what draws it smaller to close a hole changes this property, measure/holes.js;
	// the stylesheet takes it, and the smallest share, from the two pairs: which page ends the text is known later)
	page.setAttribute('data-pe-frame', '--pe-doc-h');
	page.setAttribute('style', `--pe-doc-tall:${points(here.tall)};--pe-doc-share:${atLeast(here.share)};--pe-doc-tall-last:${points(last.tall)};--pe-doc-share-last:${atLeast(last.share)}`);
	return page;
}

/** What the card says of the document, as one line: each thing where it is known; '' when nothing is. */
function factsLine(ctx, file) {
	return [file.total ? ctx.t('cardDocumentPages', { n: file.total }) : '', paperText(ctx, file), sizeText(ctx, file.bytes)].filter(Boolean).join(' · ');
}

/** The card: what the document is, as far as that is known, and where it is shown. */
function cardOf(ctx, file, target) {
	const { doc } = ctx;
	const facts = file ? factsLine(ctx, file) : '';
	const lead = [];
	if (file && file.name) lead.push(make(doc, 'span', 'pe-doc-name', [file.name]));
	if (facts) lead.push(make(doc, 'span', 'pe-doc-facts', [facts]));
	return make(doc, 'div', 'pe-doc-card', [online(ctx, { label: ctx.t('cardDocument'), lead, key: lead.length > 0 ? 'cardDocumentRead' : 'cardDocumentPlain', target, icon: 'doc' })]);
}

/** The pages shown on paper: as many as are asked for and drawn. */
function shownOf(file, ctx) {
	return file ? file.shots.slice(0, ASKED[ctx.options.docs]) : [];
}

export default {
	id: 'document',
	order: 120,

	find(ctx) {
		return viewersOf(ctx);
	},

	/** Whether pages are asked for: ready() is for them alone (registry.js, WHAT A CHOICE ASKS FOR). */
	asked(ctx) {
		return ASKED[ctx.options.docs] > 0;
	},

	/** "pages" asks for more of them than "first". */
	readyKey(ctx) {
		return ctx.options.docs;
	},

	ready(viewer, ctx) {
		const made = madeFor(viewer, ctx);
		// (One drawing of a document at a time: asked for the first page and a moment later for all of them, it goes on where it is.)
		const turn = made.turn.then(() => draw(ctx, viewer, made, ASKED[ctx.options.docs]));
		made.turn = turn.catch((error) => {
			made.why = messageOf(error);
		});
		return turn;
	},

	/**
	 * What the card says of the file, once the page's viewer has opened it (WHAT IS DRAWN, AND WHEN): true at once
	 * where it has, or where the viewer is not on screen and so opens nothing; else true once it has, and false
	 * where it has not in OPENS_WAIT_MS.
	 */
	settled(viewer, ctx) {
		if (opened(viewer, ctx) || !onScreen(viewer, ctx)) return true;
		return until(ctx, () => opened(viewer, ctx), OPENS_WAIT_MS);
	},

	apply(viewer, ctx) {
		const box = viewer.parentElement;
		const file = known(viewer, ctx);
		const shown = shownOf(file, ctx);
		const pages = shown.map((shot, index) => pageOnPaper(ctx, file, shot, index));
		// (The pages left off paper are named under the last one drawn, those past DOC_MAX and those past the first
		// with "first": a print that shows some of a document's pages says on paper that there are more.)
		const left = shown.length > 0 ? file.total - shown.length : 0;
		const more = left > 0 ? make(ctx.doc, 'p', 'pe-doc-more', [ctx.t('cardDocumentMore', { from: shown.length + 1, to: file.total, left })]) : null;
		const figure = make(ctx.doc, 'figure', 'pe-doc', [cardOf(ctx, file, anchorUrl(ctx, box)), pages, more]);
		figure.setAttribute('data-pe-docs', shown.length > 0 ? ctx.options.docs : 'card');
		standIn(ctx, box, figure);
	},

	facts(viewer, ctx) {
		const file = known(viewer, ctx);
		const shown = shownOf(file, ctx);
		const { why } = madeFor(viewer, ctx);
		const code = codeFact(ctx, anchorUrl(ctx, viewer.parentElement));
		if (!file) return { what: 'card', why: why || 'the page does not say which file it shows', ...code };
		if (ctx.facts.docs) ctx.facts.docs.push({ name: file.name, total: file.total, drawn: file.shots.length, paper: paperText(ctx, file), size: sizeText(ctx, file.bytes) });
		const [first] = shown;
		if (!first) return { what: 'card', name: file.name, total: file.total, ...(ASKED[ctx.options.docs] > 0 ? { why: why || 'not ready' } : {}), ...code };
		// (`words`: the size of the first page's words in the file, in points, that its size on paper went by; 0: a scan)
		return { what: ctx.options.docs, name: file.name, total: file.total, shown: shown.length, w: first.width, h: first.height, words: Math.round(wordsOf(first).size * 10) / 10, ...code };
	},
};
