/**
 * formsPage.mjs: a fake page for the tests of the paper forms (../forms/): a docs page whose text
 * ends with the blocks a test builds, words that show which slot got which value (never the
 * site's own words), and the few browser parts the forms read that fakeDom.mjs leaves out
 * (createElementNS, getComputedStyle, a canvas, Image). Also a set of tabs, the lists for a run of one form
 * through the registry, and the issues a run logged.
 *
 * HOW TO CHANGE IT
 *   A form that reads one more browser part: add it in formsView() once, behaving as the browser
 *   does, and keep it small. A new word key a form uses: one entry in WORDS that shows its slots.
 *
 * AN EMBEDDED DOCUMENT
 *   viewerBox() makes the box of a PDF viewer, with what React's own record says of it: the file it was given and,
 *   once it was on screen, the document it shows. (formsView() gives the page the address that a relative one is
 *   read against, baseURI.)
 */

import { docsPage, h } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** Words that show each slot's value, so a test reads what a form filled in. */
export const WORDS = Object.freeze({
	qrSpotLabel: 'QR',
	paperCollapsed: 'COLLAPSED',
	paperTabsPrinted: '{n}/{total} on paper',
	paperTabsMissing: 'missing {labels} at {url}',
	cardFrame: 'FRAME',
	cardFrameOpen: 'open {url}',
	cardVideo: 'VIDEO',
	cardVideoOn: 'VIDEO {host}',
	cardVideoWatch: 'watch {url}',
	cardAudio: 'AUDIO',
	cardAudioListen: 'listen {url}',
	cardGrid: 'GRID',
	cardGridUse: 'use {url}',
	cardGridRows: { one: 'one row of {total}', other: 'rows 1-{shown} of {total}' },
	cardAnimation: 'ANIM',
	cardAnimationFrames: '{shown}/{total} play {url}',
	cardAnimationOne: 'frame {frame}/{total} play {url}',
	cardAnimationPlain: 'still play {url}',
	cardAnimationNone: 'play {url}',
	cardDocument: 'DOC',
	cardDocumentPages: { one: '{n} page', other: '{n} pages' },
	cardDocumentRead: 'read {url}',
	cardDocumentPlain: 'plain {url}',
	cardDocumentMore: { one: 'more: {from}', other: 'more: {from}-{to}' },
	cardDocumentPage: '{name} p{page}/{total}',
	paperSizeLetter: 'LETTER',
	paperSizeA4: 'A4',
	paperSizeLetterLandscape: 'LETTER-L',
	paperSizeInches: '{w}x{h}in',
	fileSizeKB: '{n}KB',
	fileSizeMB: '{n}MB',
	cardEditor: 'EDITOR',
	cardEditorRun: 'run {url}',
	cardEditorOutput: 'OUTPUT',
	cardEditorOutputLegend: 'LEGEND',
});

/** The lists of a run of these forms alone. */
export const listsOf = (...forms) => ({ forms, fit: [], furniture: [] });

/** The issues logged so far, each as [code, severity, data]. */
export const issuesOf = (log) => log.read().issues.map(({ code, severity, data }) => [code, severity, data]);

/** The items of what a form did, as its last run logged them: [{ el, what, ... }]. */
export const itemsOf = (log, id) => log.read().forms.filter((entry) => entry.id === id).pop().items;

/** A canvas's 2D pen that remembers what it drew last: its `shade` paints every pixel getImageData reads. */
function fakePen() {
	const pen = {
		font: '',
		fillStyle: '',
		shade: 255,
		fillRect() {},
		drawImage(image) {
			pen.shade = image && typeof image.shade === 'number' ? image.shade : pen.shade;
		},
		getImageData(x, y, w, h) {
			return { data: new Uint8ClampedArray(w * h * 4).fill(pen.shade) };
		},
		measureText(text) {
			return { width: text.length * 50 };
		},
	};
	return pen;
}

/**
 * A view of a docs page whose text ends with what build(doc) gives (an element or a list).
 * `styles` maps an element to what getComputedStyle reads for it; `supports` answers CSS.supports.
 */
export function formsView({ build = () => [], words = WORDS, bridge = {}, config = {}, styles = new Map(), supports = () => false } = {}) {
	const view = fakeView({
		words,
		bridge,
		config,
		make: (win) => {
			const parts = docsPage(win);
			for (const block of [build(win.document)].flat()) parts.text.appendChild(block);
			return parts;
		},
	});
	const { win, doc } = view;
	doc.createElementNS = (namespace, tag) => doc.createElement(tag);
	doc.baseURI = 'https://site.test/docs/sample';
	const plain = doc.createElement.bind(doc);
	doc.createElement = (tag) => {
		const element = plain(tag);
		if (tag === 'canvas') {
			const pen = fakePen();
			element.getContext = () => pen;
			element.toDataURL = (type = 'image/png') => `data:${type};base64,${element.width}x${element.height}`;
		}
		return element;
	};
	win.getComputedStyle = (element) => ({ textAlign: 'start', justifyContent: 'normal', getPropertyValue: () => '', ...(styles.get(element) || {}) });
	win.CSS = { supports };
	// Timers with ids of their own, as a browser gives them: the fake window's ids are places in a list that
	// runTimers() empties, so clearing an old timer could clear a new one.
	const due = new Map();
	let last = 0;
	win.setTimeout = (run, ms) => {
		last += 1;
		due.set(last, { run, ms });
		return last;
	};
	win.clearTimeout = (id) => due.delete(id);
	win.runTimers = () => {
		const now = [...due.values()];
		due.clear();
		for (const timer of now) timer.run();
	};
	Object.defineProperty(win, 'timers', { get: () => [...due.values()], configurable: true });
	return view;
}

/** A component in React's record of the page: what it was given, with the ones under it. */
export function component(given, ...under) {
	const record = { memoizedProps: given, return: null, child: under[0] || null, sibling: null, alternate: null };
	under.forEach((one, index) => Object.assign(one, { return: record, sibling: under[index + 1] || null }));
	return record;
}

/**
 * The box of an embedded PDF viewer (the site's own box around the viewer's), as the edition finds it.
 *   file     the address the viewer was given: React's record says so, three steps up from the viewer's box, as on the
 *            real pages. null: a React that keeps no such record
 *   before   the address it was given before, in the record React has put aside
 *   opened   what the viewer shows once it has been on screen: { pages, paper: [w, h], data } (its `data`: the file it
 *            shows, the one it was given unless said otherwise), known three steps down; null: it was never on screen
 */
export function viewerBox(doc, { file = null, before = null, opened = null } = {}) {
	const viewer = h(doc, 'div', { class: 'rpv-core__viewer' }, opened ? h(doc, 'div', { class: 'rpv-core__inner-pages' }, h(doc, 'canvas', {})) : null);
	if (file !== null) {
		const shows = opened && component({
			currentFile: { data: opened.data === undefined ? file : opened.data, name: 'given' },
			doc: { numPages: opened.pages },
			pageSizes: Array.from({ length: opened.pages }, () => ({ pageWidth: opened.paper[0], pageHeight: opened.paper[1], rotation: 0 })),
		});
		const box = component({ className: 'rpv-core__viewer' }, component({}, component({}, ...(shows ? [shows] : []))));
		const given = component({ fileUrl: file }, component({}, component({}, box)));
		if (before !== null) given.alternate = component({ fileUrl: before });
		viewer.__reactFiber$test = box;
	}
	return h(doc, 'div', { style: 'height:600px' }, viewer);
}

/** An Image whose load succeeds with the size `sizes` gives for its address, or fails when it gives none. */
export function fakeImage(sizes) {
	return class {
		set src(url) {
			this.address = url;
			const size = sizes(url);
			queueMicrotask(() => {
				if (!size) {
					this.onerror();
					return;
				}
				this.naturalWidth = size[0];
				this.naturalHeight = size[1];
				this.onload();
			});
		}

		get src() {
			return this.address;
		}
	};
}

/**
 * A set of tabs as Docusaurus builds it: its tabs by name (a word, or a list of nodes), which one is open, and the
 * panels the page holds, by tab number (all of them if none are said; one that is not open is hidden). `inside(at)`:
 * what a panel holds.
 */
export function tabSet(doc, names, open = 0, made = names.map((_, at) => at), inside = (at) => [`panel ${at + 1}`]) {
	const list = h(doc, 'ul', { role: 'tablist', 'aria-orientation': 'horizontal', class: 'tabs' }, ...names.map((name, at) => h(doc, 'li', { role: 'tab', tabindex: at === open ? '0' : '-1', 'aria-selected': String(at === open), class: 'tabs__item' }, ...[name].flat())));
	return h(doc, 'div', { class: 'tabs-container' }, list, h(doc, 'div', { class: 'margin-top--md' }, ...made.map((at) => h(doc, 'div', { role: 'tabpanel', ...(at === open ? {} : { hidden: '' }) }, ...inside(at)))));
}

/** The text of an element with runs of white space as one space, trimmed. */
export const textOf = (element) => element.textContent.replace(/\s+/g, ' ').trim();
