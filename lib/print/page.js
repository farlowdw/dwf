/**
 * page.js: what the print engine knows about the page in front of the reader. It finds the
 * article and the element that holds the text, counts what the page holds (so the options step
 * shows only the rows that apply), keeps what was prepared for one page view, and gives every
 * element a short name that is the same when the page is loaded again. The document is passed
 * in; __tests__/names.test.mjs drives the names with a small fake tree, __tests__/page.test.mjs
 * the roots and the counts.
 *
 * THE TWO ROOTS
 *   root (the article)   the page's own <article>. Inside it only the title and the text print.
 *   text                 the element whose children are the blocks of the page: a docs page has
 *                        one by name, a blog post keeps its title outside it, and on a standalone
 *                        page the article itself is the text.
 *
 * A NAME (nameOf, findByName)
 *   #window-frame            an element with an id of its own
 *   #window-frame/table[2]   the second table under the heading with that id: counted in reading
 *                            order from the heading up to the next top-level heading with an id
 *   /p[1]                    the first paragraph before any such heading
 *   #pane>span[3]            the third span inside the element with that id
 *   ^>link[1]                under no element with an id: counted from the top of the document
 *   ^                        the top of the document itself (<html>)
 *   A kind starting pe: (#intro/pe:figure[1]) is a node the engine made; those are counted apart,
 *   so a page element's name does not depend on whether the edition is on.
 *
 * A PICTURE'S FILE (noteFile, isAnimation)
 *   The page does not say how large a picture is that the browser has put off loading, and never how many
 *   frames a GIF has. ready() finds out (forms/animation.js) and notes it here, under the picture's address,
 *   so that whoever asks whether a picture is an animation gets the same answer at the first enter as at any
 *   later one: the form that dresses it, and the count for the options step.
 *
 * HOW TO CHANGE IT
 *   Which element is the text of each kind of page: findRoots(), with the selectors in
 *   selectors.js. A new count for the options step: one line in describePage() and a `when` in
 *   options.js that reads it. Ids that differ from one load to the next must not anchor a name:
 *   add their pattern to UNSTABLE_ID.
 */

import { HOOKS, SELECTORS } from './selectors.js';

/** The attribute on every node the engine puts into the page. */
export const MADE = 'data-pe-gen';

/** A class that marks a node (and all inside it) as the engine's or the options step's own. */
const OWN_CLASS = /(?:^|\s)pe-/;

/**
 * Ids that cannot anchor a name: those a library makes afresh on every load, and those holding
 * a character a name is cut at.
 */
const UNSTABLE_ID = /^mermaid-|^mui-|^:|^katex-|[/>\s]/;

/** A top-level heading. */
const HEADING = /^h[1-6]$/;

/** A picture smaller than this on either side, in px, shows a reader nothing: a speck that counts readers, a line. */
export const SPECK = 8;

/** A size an author wrote in px. */
const PX = /^\s*([\d.]+)(?:px)?\s*$/;

/** What was found out about the files of a document's pictures: document -> (address -> { width, height, frames }). */
const FILES = new WeakMap();

/** What is known of a file nobody has looked at: 0 stands for not known. */
const UNKNOWN_FILE = Object.freeze({ width: 0, height: 0, frames: 0 });

/** True when the element itself carries the engine's mark (MADE, or a class that starts with pe-). */
function marked(node) {
	return node.hasAttribute(MADE) || OWN_CLASS.test(node.getAttribute('class') || '');
}

/**
 * True when the element, or one around it, was made by the engine or by the options step: it
 * carries MADE or a class that starts with pe-. Such a node is no part of the reader's page.
 */
export function isOurs(element) {
	for (let node = element; node && node.nodeType === 1; node = node.parentElement) {
		if (marked(node)) return true;
	}
	return false;
}

/** A picture's address, as the browser chose it: what is known of its file is kept under it. */
export function sourceOf(picture) {
	return picture.currentSrc || picture.src || '';
}

/**
 * Notes what was found out about the file at a picture's address: its size in px and how many frames it has; 0 or
 * nothing for what is not known. It holds as long as the document does, for every picture that shows the file: React
 * may make the element anew.
 */
export function noteFile(doc, address, { width = 0, height = 0, frames = 0 }) {
	if (!FILES.has(doc)) FILES.set(doc, new Map());
	const files = FILES.get(doc);
	const had = files.get(address) || UNKNOWN_FILE;
	files.set(address, { width: width || had.width, height: height || had.height, frames: frames || had.frames });
}

/** What was noted of a picture's file: { width, height, frames }, 0 for what is not known. */
function fileOf(picture) {
	const files = FILES.get(picture.ownerDocument);
	return (files && files.get(sourceOf(picture))) || UNKNOWN_FILE;
}

/** The px a picture's author gave one of its sides ('width' or 'height'), in its own style or else by its attribute; null when none or in another unit. */
export function givenSide(picture, side) {
	const px = PX.exec(picture.style.getPropertyValue(side) || picture.getAttribute(side) || '');
	return px ? Number(px[1]) : null;
}

/** True when a picture's author wrote it as a speck. One that is not there, offline or behind a blocker, is still one: only its author's size tells. */
export function writtenSpeck(picture) {
	return ['width', 'height'].map((side) => givenSide(picture, side)).some((px) => px !== null && px < SPECK);
}

/** True for a picture its author hides, on the picture itself: by the hidden attribute or in its own style. */
function writtenHidden(picture) {
	return picture.hasAttribute('hidden') || picture.style.getPropertyValue('display') === 'none' || picture.style.getPropertyValue('visibility') === 'hidden';
}

/**
 * True for a GIF the page shows its reader: by its address, and not by that alone. The speck that counts readers is a
 * GIF too, of 1 by 1 px: on paper it was given a box, a line on its frames and a code to play it. The size is the
 * file's own or the one its author wrote. The file's own is what the picture says once it has loaded, and what ready()
 * noted of it before that: a counter written in Markdown is put off by the browser (loading="lazy") and has no size
 * when the edition is entered. It got its box then, and lost it at the first click on an option, because the enter had
 * made it load. A size nobody knows rules nothing out.
 * The other way to write a counter is to hide it: where the page shows nothing the sheet has nothing to say either.
 * That is asked of the picture alone. One in a closed dropdown or in a tab that is not picked is not hidden: whether
 * it prints is the reader's choice there.
 */
export function isShownGif(picture) {
	if (!HOOKS.embeds.gif.test(sourceOf(picture)) || writtenSpeck(picture) || writtenHidden(picture)) return false;
	const noted = fileOf(picture);
	return ![picture.naturalWidth, picture.naturalHeight, noted.width, noted.height].some((px) => px > 0 && px < SPECK);
}

/** True for a GIF whose file is known to hold a single frame: a picture like any other. Only ready() can tell; until it has, any GIF may move. */
export function hasOneFrame(picture) {
	return fileOf(picture).frames === 1;
}

/**
 * True for a picture that is an animated GIF as far as is known: one the page shows, and not one of a single frame. (A
 * page that held no other GIF was asked whether its animations should print as frames or as a still, and neither
 * changed anything.)
 */
export function isAnimation(picture) {
	return isShownGif(picture) && !hasOneFrame(picture);
}

/**
 * The page's roots, or null when the page has no article the edition can work on (a list of
 * posts, a card index, a page that is an app): { article, text, header, kind }. `header` holds
 * the page title and may be null; `kind` is 'doc', 'post' or 'page'.
 */
export function findRoots(doc) {
	const names = SELECTORS.docusaurus;
	const article = doc.querySelector(names.article);
	if (!article) return null;
	const html = doc.documentElement;
	let kind = null;
	let text = article.querySelector(names.docText);
	if (text) {
		kind = 'doc';
	} else if (html.matches(names.blogPostPage) && article.querySelector(names.postText)) {
		kind = 'post';
		text = article.querySelector(names.postText);
	} else if (html.matches(names.mdxPage)) {
		kind = 'page';
		text = article;
	}
	if (!text) return null;
	const inside = text.querySelector(names.titleHeader);
	const before = text.previousElementSibling;
	const header = inside || (before && before.localName === 'header' ? before : null);
	return { article, text, header, kind };
}

/** True once React has taken the page over (or where nothing says it has yet to). */
export function isHydrated(doc) {
	const state = doc.documentElement.getAttribute(HOOKS.docusaurus.hydratedAttribute);
	return state === null || state === 'true';
}

/** Resolves once React has taken the page over; at once where it already has. */
export function whenHydrated(doc, win) {
	if (isHydrated(doc)) return Promise.resolve();
	return new Promise((resolve) => {
		const observer = new win.MutationObserver(() => {
			if (!isHydrated(doc)) return;
			observer.disconnect();
			resolve();
		});
		observer.observe(doc.documentElement, { attributes: true, attributeFilter: [HOOKS.docusaurus.hydratedAttribute] });
	});
}

/**
 * What the page's text holds, counted: the facts the options step's rows ask about (options.js,
 * `when`). Nodes the engine made are not counted, so the answer is the same with the edition on.
 */
export function describePage(roots, win) {
	const { text } = roots;
	const { docusaurus, pdfViewer, mui, shared, embeds, html } = SELECTORS;
	const all = (selector, within = text) => Array.from(within.querySelectorAll(selector)).filter((element) => !isOurs(element));

	const counts = new Map();
	for (const set of all(docusaurus.tabs)) {
		for (const tab of set.querySelectorAll(docusaurus.tabsOwnTabs)) {
			const label = tab.textContent.trim();
			counts.set(label, (counts.get(label) || 0) + 1);
		}
	}
	const isVideo = (frame) => {
		const address = frame.getAttribute('src') || '';
		return HOOKS.embeds.youtubeEmbed.test(address) || HOOKS.embeds.vimeoEmbed.test(address);
	};
	const waiting = all(shared.editorFrame).filter((frame) => frame.querySelector(shared.editorWaitingCode) && !frame.closest(shared.editor));

	return {
		details: all(docusaurus.details).length,
		tabs: all(docusaurus.tabs).length,
		tabLabels: Array.from(counts, ([label, count]) => ({ label, count })),
		code: all(docusaurus.codeBlock).length,
		animations: all('img').filter(isAnimation).length,
		documents: all(pdfViewer.viewer).length,
		editors: all(shared.editor).length + waiting.length,
		// (A player's box is one video whatever stands in it: a frame, a film, or nothing yet where the
		// player's script has not answered. One that plays a sound is a sound. forms/video.js)
		videos: all(embeds.player).filter((player) => !player.querySelector('audio')).length
			+ all(embeds.frame).filter((frame) => isVideo(frame) && !frame.closest(embeds.player)).length
			+ all('video').filter((film) => !film.closest(embeds.player)).length,
		grids: all(mui.grid).length,
		cited: all(shared.citation).length,
		links: all(html.outsideLink).filter((link) => link.host !== win.location.host).length,
		sections: all(html.sections).length,
		subsections: all(html.subsections).filter((heading) => heading.id).length,
	};
}

/** An element's id when it can anchor a name, else ''. */
function stableId(element) {
	const id = element.id;
	return typeof id === 'string' && id !== '' && !UNSTABLE_ID.test(id) ? id : '';
}

/** True for a heading with a usable id: where a section of the text begins. */
function opensSection(element) {
	return HEADING.test(element.localName) && stableId(element) !== '';
}

/** Every element inside a node, in reading order. */
function* inside(node) {
	for (const child of node.children) {
		yield child;
		yield* inside(child);
	}
}

/** The elements of one section of the text, in reading order: from `first` up to the next heading that opens a section. */
function* sectionFrom(first) {
	for (let block = first; block && !opensSection(block); block = block.nextElementSibling) {
		yield block;
		yield* inside(block);
	}
}

/** The mark of what the end of a line does not part (fit/line-words.js > HELD, which reads this file). */
const HOLDS = 'data-pe-nobr';

/**
 * THE SEARCH
 *   What a name counts is asked of the browser where it can be: the elements of one tag inside a node, in
 *   reading order (getElementsByTagNameNS with any namespace: exactly the elements whose localName is the tag,
 *   an HTML element's, a drawing's or a formula's alike), and the nearest node around an element that may
 *   carry the engine's mark (closest). MAYBE_OWN takes too much rather than too little: every node marked() says
 *   yes to holds the attribute or the letters "pe-" in its class, and marked() has the last word on each node
 *   found, so the answers are isOurs()'s to the letter.
 */
const MAYBE_OWN = `[${MADE}], [class*="pe-"]`;

/** True for a node of a page that can be searched as THE SEARCH says. */
function searchable(node) {
	return typeof node.getElementsByTagNameNS === 'function' && typeof node.closest === 'function' && typeof node.querySelector === 'function';
}

/** isOurs() as a search: the nearest node around the element that may be marked, and so on up while one is not. */
function oursBySearch(element) {
	let node = element.closest(MAYBE_OWN);
	while (node) {
		if (marked(node)) return true;
		node = node.parentElement ? node.parentElement.closest(MAYBE_OWN) : null;
	}
	return false;
}

/**
 * For the tops of one walk, which stand side by side: whether an element around a top is the engine's, asked
 * once for each parent and not once for each top.
 */
function aroundTops() {
	let parent;
	let ours = false;
	return (top) => {
		const above = top.parentElement;
		if (above !== parent) {
			parent = above;
			ours = above ? isOurs(above) : false;
		}
		return ours;
	};
}

/**
 * True for a span the engine made to hold words and did not mark as its own: bare but for the mark of what a line's
 * end does not part. (fit/line-words.js and fit/line-ends.js say why such a span carries no MADE: what reads the words
 * of a heading or a link must find them, and elements of the page's own stand in some.) It is counted as the engine's,
 * and what stands in it as what it is. So the name of an element of the page's does not hang on which words are held
 * before it, and that differs from one choice of options to the next: a piece that gives way in a narrow line is
 * divided into such spans, and the wide formula after it, which a reader has turned, must still be found by its name.
 */
function holdsWords(node) {
	return node.localName === 'span' && node.hasAttribute(HOLDS) && !node.hasAttribute('class');
}

/** The kind an element is counted under: its tag, with pe: in front for a node the engine made. */
function kindOf(element) {
	return `${isOurs(element) || holdsWords(element) ? 'pe:' : ''}${element.localName}`;
}

/** The top-level blocks of one section of the text: from `first` up to the next heading that opens a section. */
function* blocksFrom(first) {
	for (let block = first; block && !opensSection(block); block = block.nextElementSibling) yield block;
}

/**
 * The place of `element` among the elements of its kind, from 1, in a walk in reading order: each of `tops`
 * in turn (counted itself when `withTops`), followed by everything inside it; 0 when the walk does not meet
 * the element. It counts what inside() and sectionFrom() below give, with kindOf() for the kind.
 *
 * HOW IT IS COUNTED
 *   Only the elements of the element's own tag are looked at: the browser finds them (THE SEARCH above), and
 *   each is asked whose it is. Where the page cannot be searched that way (a stand-in for a page in a test),
 *   every element of the walk is met in one plain loop with a stack of its own that carries "an element
 *   around this one is the engine's" down (placeAmongPlain). The two give the same place: names.test.mjs
 *   holds them to it on every element of its pages.
 *   (Every element the log names is placed like this. As generators with isOurs() on every element met,
 *   naming took most of an enter on a long page: 2.9 s of 3.1 s under the profiler, 43 sheets with 131
 *   listings. As the plain loop it was still a quarter of an enter there, 106 ms of 439: a listing is some
 *   three hundred elements, five of them of the kind its name counts.)
 */
function placeAmong(tops, element, withTops) {
	if (!searchable(element)) return placeAmongPlain(tops, element, withTops);
	const tag = element.localName;
	const ours = isOurs(element) || holdsWords(element);
	const span = tag === 'span';
	const around = aroundTops();
	let place = 0;
	for (const top of tops) {
		const oursTop = around(top) || marked(top);
		if (withTops && top.localName === tag && (oursTop || holdsWords(top)) === ours) {
			place += 1;
			if (top === element) return place;
		}
		const found = top.getElementsByTagNameNS('*', tag);
		// (whether anything in this top can be the engine's by a mark of its own: where nothing can, nothing is asked)
		const some = !oursTop && top.querySelector(MAYBE_OWN) !== null;
		if (!oursTop && !some && !span && !(top !== element && top.contains(element))) {
			// all of them the page's, and the element not among them: counted without a look at any
			if (!ours) place += found.length;
			continue;
		}
		for (let at = 0; at < found.length; at += 1) {
			const node = found[at];
			if ((oursTop || (some && oursBySearch(node)) || (span && holdsWords(node))) !== ours) continue;
			place += 1;
			if (node === element) return place;
		}
	}
	return 0;
}

/** placeAmong() by a plain loop over every element of the walk: for a page that cannot be searched. */
function placeAmongPlain(tops, element, withTops) {
	const tag = element.localName;
	const ours = isOurs(element) || holdsWords(element);
	let place = 0;
	const isIt = (node, oursNode) => {
		if (node.localName !== tag || oursNode !== ours) return false;
		place += 1;
		return node === element;
	};
	for (const top of tops) {
		const oursTop = isOurs(top);
		if (withTops && isIt(top, oursTop || holdsWords(top))) return place;
		// One entry for each level: [its elements, the place of the next one, whether an element around them is the engine's].
		const stack = [[top.children, 0, oursTop]];
		while (stack.length > 0) {
			const level = stack[stack.length - 1];
			const node = level[0][level[1]];
			if (!node) {
				stack.pop();
				continue;
			}
			level[1] += 1;
			const oursNode = level[2] || marked(node);
			// (a span that holds words is the engine's; what stands in it is not, for that)
			if (isIt(node, oursNode || holdsWords(node))) return place;
			if (node.children.length > 0) stack.push([node.children, 0, oursNode]);
		}
	}
	return 0;
}

/** The element of a kind at a place in `walk`, or null. */
function atPlace(walk, kind, place) {
	let seen = 0;
	for (const other of walk) {
		if (kindOf(other) !== kind) continue;
		seen += 1;
		if (seen === place) return other;
	}
	return null;
}

/** The topmost element above a node. */
function topOf(element) {
	let node = element;
	while (node.parentElement) node = node.parentElement;
	return node;
}

/**
 * The place of every element of one tag in a walk, among the elements of its kind: what placeAmong() counts for
 * one element, for all of that tag at once, in the same order and with the same rule for whose an element is.
 */
function placesOf(tops, withTops, tag) {
	const places = new Map();
	let own = 0;
	let theirs = 0;
	const note = (node, ours) => {
		if (ours) own += 1;
		else theirs += 1;
		places.set(node, ours ? own : theirs);
	};
	// (the tops may come from a walk that can be made once only)
	const list = Array.from(tops);
	if (list.length === 0 || !searchable(list[0])) {
		for (const top of list) {
			const oursTop = isOurs(top);
			if (withTops && top.localName === tag) note(top, oursTop || holdsWords(top));
			const stack = [[top.children, 0, oursTop]];
			while (stack.length > 0) {
				const level = stack[stack.length - 1];
				const node = level[0][level[1]];
				if (!node) {
					stack.pop();
					continue;
				}
				level[1] += 1;
				const oursNode = level[2] || marked(node);
				if (node.localName === tag) note(node, oursNode || holdsWords(node));
				if (node.children.length > 0) stack.push([node.children, 0, oursNode]);
			}
		}
		return places;
	}
	const span = tag === 'span';
	const around = aroundTops();
	for (const top of list) {
		const oursTop = around(top) || marked(top);
		if (withTops && top.localName === tag) note(top, oursTop || holdsWords(top));
		const some = !oursTop && top.querySelector(MAYBE_OWN) !== null;
		const found = top.getElementsByTagNameNS('*', tag);
		for (let at = 0; at < found.length; at += 1) {
			const node = found[at];
			note(node, oursTop || (some && oursBySearch(node)) || (span && holdsWords(node)));
		}
	}
	return places;
}

/** The place of `element` in the walk that starts at `first`: a section of the text (`section`), or all inside `first`. */
function freshPlace(first, element, section) {
	return placeAmong(section ? blocksFrom(first) : [first], element, section);
}

/** A name, with `placeOf(first, element, section)` giving the element's place in its walk. */
function nameWith(element, text, placeOf) {
	if (!element || element.nodeType !== 1) return '';
	if (stableId(element)) return `#${element.id}`;
	const kind = kindOf(element);
	let block = element;
	for (let above = element.parentElement; above; above = above.parentElement) {
		if (above === text) {
			let heading = block.previousElementSibling;
			while (heading && !opensSection(heading)) heading = heading.previousElementSibling;
			return `${heading ? `#${heading.id}` : ''}/${kind}[${placeOf(heading ? heading.nextElementSibling : text.firstElementChild, element, true)}]`;
		}
		if (stableId(above)) return `#${above.id}>${kind}[${placeOf(above, element, false)}]`;
		block = above;
	}
	const top = topOf(element);
	return top === element ? '^' : `^>${kind}[${placeOf(top, element, false)}]`;
}

/**
 * The short stable name of an element (the header of this file shows the forms). `text` is the
 * text root; without one every name is counted from the top of the document.
 */
export function nameOf(element, text) {
	return nameWith(element, text, freshPlace);
}

/** From this many names of one tag asked of one walk on, the places of that tag in the walk are all counted once and kept. */
const KEEP_FROM = 2;

/**
 * nameOf() for many elements of a page that stands still: the same names, with each walk of the page made
 * once and not once for every name. The log names every element it speaks of (each listing fitted, each
 * formula measured, each mark set), and every name counts the elements of its kind from the start of its
 * section: a third of an enter on a page of 131 listings, by the profiler.
 *
 *   still()     what the page's shape hangs on right now: an object with a `shape` number that grows whenever
 *               an element may have come, gone, moved or changed owner (the edition's ledger), or null when
 *               nothing vouches for the page (then every name is counted afresh).
 *   later(fn)   runs fn once the script that runs now has ended.
 *
 * What is kept is dropped when the shape number moves, when `still()` gives another object, and at the end of
 * the script that runs now (whatever else changes the page does so in a script of its own). The engine's own
 * nodes are always counted afresh: the measure and the preview put theirs in without the ledger. The elements
 * of one tag in a walk are counted whole from the second name of that tag asked of it; the first is answered
 * the single way, which stops at the element.
 */
export function createNamer({ still, later }) {
	let on = null;
	let shape = -1;
	let waiting = false;
	let sections = new Map();
	let insides = new Map();
	const forget = () => {
		sections = new Map();
		insides = new Map();
		on = null;
		shape = -1;
	};
	const placeOf = (first, element, section) => {
		if (!first) return freshPlace(first, element, section);
		const walks = section ? sections : insides;
		let walk = walks.get(first);
		if (!walk) {
			walk = new Map();
			walks.set(first, walk);
		}
		const tag = element.localName;
		let kept = walk.get(tag);
		if (!kept) {
			kept = { asked: 0, places: null };
			walk.set(tag, kept);
		}
		kept.asked += 1;
		if (kept.asked < KEEP_FROM) return freshPlace(first, element, section);
		if (!kept.places) kept.places = placesOf(section ? blocksFrom(first) : [first], section, tag);
		return kept.places.get(element) || 0;
	};
	return (element, text) => {
		const now = still();
		if (!now || !element || element.nodeType !== 1 || isOurs(element)) return nameOf(element, text);
		if (now !== on || now.shape !== shape) {
			forget();
			on = now;
			shape = now.shape;
		}
		if (!waiting) {
			waiting = true;
			later(() => {
				waiting = false;
				forget();
			});
		}
		return nameWith(element, text, placeOf);
	};
}

/** The parts of a name: { anchor, joint, kind, place }, or null for text that is no name. */
function parseName(name) {
	const match = /^(\^|#[^/>]+)?(?:([/>])([\w:-]+)\[(\d+)\])?$/.exec(String(name));
	if (!match || (!match[1] && !match[2])) return null;
	return { anchor: match[1] || '', joint: match[2] || '', kind: match[3] || '', place: Number(match[4] || 0) };
}

/** The element a name stands for on this page, or null when the page has none such. */
export function findByName(name, text) {
	const parts = parseName(name);
	if (!parts || !text) return null;
	const doc = text.ownerDocument;
	const anchor = parts.anchor.startsWith('#') ? doc.getElementById(parts.anchor.slice(1)) : null;
	if (parts.anchor.startsWith('#') && !anchor) return null;
	if (parts.anchor === '^') return parts.joint ? atPlace(inside(doc.documentElement), parts.kind, parts.place) : doc.documentElement;
	if (!parts.joint) return anchor;
	if (parts.joint === '>') return atPlace(inside(anchor), parts.kind, parts.place);
	return atPlace(sectionFrom(anchor ? anchor.nextElementSibling : text.firstElementChild), parts.kind, parts.place);
}

/** True when two page records are the same page view: the same address and kind. */
export function samePage(a, b) {
	return Boolean(a && b) && a.permalink === b.permalink && a.kind === b.kind;
}

/** A few attributes of an element as one line of text, sorted, for the fingerprint. */
function attributesOf(element, skip = []) {
	return Array.from(element.attributes)
		.filter((attribute) => !skip.includes(attribute.name))
		.map((attribute) => `${attribute.name}=${attribute.value}`)
		.sort()
		.join('|');
}

/** A node that is the engine's or the options step's own by its own mark, as a selector; everything inside one is too. */
const OWN_TOPS = `[${MADE}], [class^="pe-"], [class*=" pe-"]`;

/**
 * How many elements of the body are the reader's: all of them, less the engine's and the options step's own
 * (a marked node and everything inside it). The own ones are counted from their topmost nodes. Asked as one
 * selector for "a marked node, or anything inside one", every element of the page was matched against its
 * whole chain of parents: 130 ms a time on a page of 160 000 elements, twice at every enter and again at exit.
 */
function readerElements(body) {
	const all = typeof body.getElementsByTagName === 'function' ? body.getElementsByTagName('*').length : body.querySelectorAll('*').length;
	// (The body itself, or an element around it, carries the mark: then everything in it is the engine's own.)
	if (body.closest(OWN_TOPS)) return 0;
	let own = 0;
	for (const top of body.querySelectorAll(OWN_TOPS)) {
		if (top.parentElement && top.parentElement.closest(OWN_TOPS)) continue; // counted with the marked node around it
		own += 1 + top.querySelectorAll('*').length;
	}
	return all - own;
}

/**
 * A cheap fingerprint of the reader's page: enough to tell, after the edition has left, that
 * something was not put back. Elements are counted in the body only: the head changes by itself
 * while a reader looks at a page (the site adds a prefetch link there for every link that comes
 * into view), and that is nobody's leftover. Nodes of the engine and of the options step are
 * left out. `skip` names attributes of <html> to leave out: the colour mode's two, where the
 * site's shell switched the mode, because its way back follows a choice the reader saved in
 * another tab meanwhile, and that is not a leftover either.
 */
export function fingerprint(doc, roots, skip = []) {
	return {
		elements: readerElements(doc.body),
		text: roots.text.textContent.length,
		html: attributesOf(doc.documentElement, skip),
		article: attributesOf(roots.article),
		textRoot: attributesOf(roots.text),
		title: doc.title,
	};
}

/**
 * A fingerprint just taken, with other attributes of <html> left out: nothing else in it depends on `skip`,
 * so the page is not read a second time for it.
 */
export function fingerprintSkipping(taken, doc, skip) {
	return { ...taken, html: attributesOf(doc.documentElement, skip) };
}

/** The fields in which two fingerprints differ. */
export function fingerprintDifference(before, after) {
	return Object.keys(before).filter((field) => before[field] !== after[field]);
}
