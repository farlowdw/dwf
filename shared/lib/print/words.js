/**
 * words.js: the list of every word key of the print feature, the function that lays a site's own
 * texts over the defaults, and the function that turns a key into its text. The default texts are
 * in defaultWords.js, the same on every site. A site's config hands the print plugin the texts
 * that site wants different (its src/print/words.js), and the plugin merges the two at build time
 * and stops on a text it cannot use (it loads this file in plain Node, so nothing here may need a
 * browser). Pure; __tests__/words.test.mjs covers it.
 *
 * A KEY
 *   purpose    where the text shows, for whoever writes its text
 *   params     the named slots the text may use, written {name} in the text
 *   plural     false, or the name of the slot that counts: the text is then
 *              { one: '…', other: '…' } (and any other form its language has: few, many …)
 *   onPaper    true when the text is printed on a sheet, false when it only shows on screen
 *   required   false when the text belongs to a feature a site may leave switched off; it has a
 *              default all the same, as every key has
 *
 * A TEXT IS A WHOLE SENTENCE
 *   Code never glues pieces of a sentence together: a key holds the whole line, and what code
 *   knows goes in through slots. A slot may stand for markup (an address, a list of names): use
 *   t.parts(), which gives the text as pieces with the slot values left as they were given, and
 *   build nodes from the pieces. A text is plain text, never HTML.
 *
 * HOW TO CHANGE IT
 *   A text: defaultWords.js for every site, a site's own src/print/words.js for that site alone.
 *   A new text is one entry in KEYS (ui() for the screen, paper() for a sheet), its text in
 *   defaultWords.js, and a call of ctx.t('key', { slots }); no site needs an edit. A key that is
 *   taken out or renamed stops the build of a site with a text of its own under it, and the
 *   message names the key. What a text may be: wrongWith(). To change what a missing key prints:
 *   MISSING_OPEN and MISSING_CLOSE. Signs and numbers (a slash between two numbers, the section
 *   sign, bullets between facts) are not words and have no key.
 */

/** The files a problem names (mergeWords), from a site's root: the site's own texts, and the defaults. */
const SITE_FILE = 'src/print/words.js';
const DEFAULTS_FILE = 'shared/lib/print/defaultWords.js';

/** The plural forms a language may have (CLDR). A text that counts always has `one` and `other`. */
const PLURAL_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other'];

/** One letter in this many may differ, for a key to be named as the one a wrong key was meant to be. */
const ONE_LETTER_IN = 3;

/** What stands around the key where the texts have none for it. */
const MISSING_OPEN = '⟦';
const MISSING_CLOSE = '⟧';

/** A slot in a text: {name}. */
const SLOT = /\{([A-Za-z][A-Za-z0-9]*)\}/g;

/** A key whose text shows on screen only. */
function ui(purpose, params = [], more = {}) {
	return Object.freeze({ purpose, params: Object.freeze(params), plural: false, onPaper: false, required: true, ...more });
}

/** A key whose text is printed on a sheet. */
function paper(purpose, params = [], more = {}) {
	return ui(purpose, params, { onPaper: true, ...more });
}

/** Every word key. The order is the order the texts are easiest to read in, in defaultWords.js too. */
export const KEYS = Object.freeze({
	// The icon on the page, and the frame of the options step.
	button: ui('The print icon: its spoken name and its tooltip.'),
	studioTitle: ui('The heading of the options step.'),
	studioClose: ui('The spoken name of the options step\'s close button.'),
	studioTall: ui('The spoken name of the handle that makes the options panel taller on a phone.'),
	studioPrint: ui('The button that opens the browser\'s print dialog.'),
	studioNote: ui('The line under the print button.'),

	// Tone.
	tone: ui('The label of the tone choice.'),
	toneLight: ui('Tone: the light sheet.'),
	toneLightHint: ui('Tone: the line under the light sheet\'s name.'),
	toneDark: ui('Tone: the dark sheet.'),
	toneDarkHint: ui('Tone: the line under the dark sheet\'s name.'),

	// Starting points.
	presets: ui('The label of the starting points.'),
	presetScreen: ui('Starting point: the page as it stands on screen.'),
	presetScreenHint: ui('Starting point: the line under "as on screen".'),
	presetComplete: ui('Starting point: everything shown.'),
	presetCompleteHint: ui('Starting point: the line under "complete".'),
	presetCompact: ui('Starting point: smaller type and tighter spacing.'),
	presetCompactHint: ui('Starting point: the line under "compact".'),
	presetInk: ui('Starting point: the ink saver.'),
	presetInkHint: ui('Starting point: the line under "ink saver".'),
	presetLarge: ui('Starting point: large print.'),
	presetLargeHint: ui('Starting point: the line under "large print".'),
	presetCustom: ui('Shown in place of a starting point once the reader has changed a choice.'),
	presetReset: ui('The link that goes back to the defaults.'),

	// The groups of rows.
	groupContent: ui('Group label: what of the page is printed.'),
	groupPaperForms: ui('Group label: what paper cannot show as the screen does.'),
	groupCode: ui('Group label: code.'),
	groupPage: ui('Group label: the sheet itself.'),
	groupHeadFoot: ui('Group label: what runs along the top and bottom of every sheet.'),
	groupMore: ui('Group label: the remaining choices.'),

	// Rows of the content group.
	optDetails: ui('Row: dropdowns.'),
	optDetailsOpen: ui('Dropdowns: all opened.'),
	optDetailsAsis: ui('Dropdowns: as they stand.'),
	optTabs: ui('Row: sets of tabs.'),
	optTabsAll: ui('Tabs: every panel.'),
	optTabsActive: ui('Tabs: the selected panel only.'),
	optTabsOff: ui('The label of the tab names the reader may leave out.'),
	optToc: ui('Row: the contents list and the section numbers.'),
	optTocDepth: ui('Row: whether the contents list shows subsections.'),
	optTocDepthAuto: ui('Subsections: decided by the length of the page.'),
	optTocDepth1: ui('Subsections: left out.'),
	optTocDepth2: ui('Subsections: shown.'),
	optRefs: ui('Row: the cited works at the end.'),
	optRefsNote: ui('The line under the cited works row.'),
	optLinks: ui('Row: the addresses of links, as numbered notes.'),
	optLinksNote: ui('The line under the link addresses row.'),
	optSections: ui('The label of the list of sections to print.'),
	optSectionsAll: ui('Sections: the link that ticks every section.'),
	optSectionsNone: ui('Sections: the link that unticks every section.'),
	optSectionsAllLabel: ui('Sections: the spoken name of the "all" link.'),
	optSectionsNoneLabel: ui('Sections: the spoken name of the "none" link.'),
	optSectionsHint: ui('Sections: the line that says what the list is for.'),

	// Rows of the paper forms group.
	optAnim: ui('Row: animations.'),
	optAnimFrames: ui('Animations: a strip of key frames.'),
	optAnimStill: ui('Animations: one still.'),
	optVideo: ui('Row: videos.'),
	optVideoPoster: ui('Videos: a poster frame.'),
	optVideoCard: ui('Videos: a link only.'),
	optDocs: ui('Row: an embedded PDF.'),
	optDocsPages: ui('Embedded PDF: all its pages.'),
	optDocsFirst: ui('Embedded PDF: its first page.'),
	optDocsCard: ui('Embedded PDF: a link only.'),
	optQr: ui('Row: the codes that lead back to the page.'),
	optQrNote: ui('The line under the codes row.'),
	originalLead: ui('Under the embedded PDF row: the first, stressed sentence.'),
	originalHint: ui('Under the embedded PDF row: the second sentence.'),
	originalOpen: ui('Under the embedded PDF row: the link to the file itself.'),

	// Rows of the code group.
	optCode: ui('Row: lines of code too long for the sheet.'),
	optCodeFit: ui('Long lines: set smaller until they fit.'),
	optCodeWrap: ui('Long lines: wrapped.'),

	// Rows of the page group.
	optPaper: ui('Row: the paper size.'),
	optPaperLetter: ui('Paper: Letter.'),
	optPaperA4: ui('Paper: A4.'),
	optPaperNote: ui('The tooltip of the paper choice.'),
	optSize: ui('Row: the size of the type.'),
	optSizeS: ui('Type size: the spoken name of small.'),
	optSizeM: ui('Type size: the spoken name of medium.'),
	optSizeL: ui('Type size: the spoken name of large.'),
	optSizeSShort: ui('Type size: the letter shown for small.'),
	optSizeMShort: ui('Type size: the letter shown for medium.'),
	optSizeLShort: ui('Type size: the letter shown for large.'),
	optFace: ui('Row: the face the text is set in.'),
	optFaceClassic: ui('Face: a classic book face.'),
	optFaceSite: ui("Face: the site's own, as on screen."),
	optDensity: ui('Row: the spacing.'),
	optDensityRegular: ui('Spacing: regular.'),
	optDensityCompact: ui('Spacing: compact.'),
	optInk: ui('Row: colour or grey.'),
	optInkColor: ui('Ink: colour.'),
	optInkGray: ui('Ink: grey.'),
	optWide: ui('Row: a landscape sheet for every piece too wide for the sheet.'),

	// Rows of the head and foot group.
	optDate: ui('Row: the print date.'),
	optPageNumbers: ui('Row: where the page numbers go.'),
	optPageNumbersBottomRight: ui('Page numbers: bottom right.'),
	optPageNumbersBottomCenter: ui('Page numbers: bottom centre.'),
	optPageNumbersTopRight: ui('Page numbers: top right.'),
	optPageNumbersOff: ui('Page numbers: none.'),
	optFootUrl: ui('Row: the page\'s address in the foot.'),
	optHeadTitle: ui('Row: the site name and the page title at the top.'),

	// Rows of the last group.
	optBreaks: ui('Row: every section starts a new sheet.'),
	optHoles: ui('Row: closing the gaps a picture leaves at the foot of a sheet.'),
	optHolesNote: ui('The line under the gaps row.'),

	// The count, and the line that sums the choices up.
	sheetCount: ui('The count of sheets where it is exact.', ['n'], { plural: 'n' }),
	sheetCountAbout: ui('The count of sheets where it is an estimate.', ['n'], { plural: 'n' }),
	approxNote: ui('Shown in a browser that cannot count sheets exactly or show the true breaks.'),
	summary: ui('The line under the count: the tone and the starting point (or "custom").', ['tone', 'preset']),
	summarySections: ui('The same line when only some sections are chosen.', ['tone', 'preset', 'chosen', 'total']),

	// The preview.
	previewLabel: ui('The spoken name of the preview.'),
	previewPrevious: ui('Preview: the spoken name of the button to the previous sheet.'),
	previewNext: ui('Preview: the spoken name of the button to the next sheet.'),
	previewGoTo: ui('Preview: the spoken name of the field that jumps to a sheet.'),
	sheetNumber: ui('Preview: the caption of a sheet while the count is not known.', ['n']),
	sheetOf: ui('Preview: the caption of a sheet.', ['n', 'total']),
	previewFit: ui('Preview: the spoken name and the tooltip of the button that sets the sheets as wide as the pane (never larger than life) and back to every sheet whole; pressed while they are as wide as the pane.'),
	previewTurn: ui('Preview: the spoken name and the tooltip of the turn button in the right margin of a sheet, level with one of its wide pieces, that sets the piece on a landscape sheet of its own (pressed while it is). `piece` is the piece\'s name (pieceTable and the four after it), `sheet` the number of the sheet the piece stands on.', ['piece', 'sheet']),
	previewTurnBack: ui('Preview: said once a piece the reader turned back stands on the portrait sheets again. `piece` is its name there, `sheet` the sheet it stands on.', ['piece', 'sheet']),
	previewTurned: ui('Preview: said once a piece the reader turned stands on a landscape sheet of its own. `piece` is its name there, `sheet` the number of that sheet.', ['piece', 'sheet']),
	pieceTable: ui('Preview: a table\'s name in its turn button. `n` counts the tables on its sheet from the top of that sheet (1, 2, 3), never from the top of the page.', ['n']),
	pieceDiagram: ui('Preview: a diagram\'s name in its turn button. `n` counts the diagrams on its sheet from the top of that sheet (1, 2, 3), never from the top of the page.', ['n']),
	piecePicture: ui('Preview: a picture\'s name in its turn button. `n` counts the pictures on its sheet from the top of that sheet (1, 2, 3), never from the top of the page.', ['n']),
	pieceCode: ui('Preview: a code block\'s name in its turn button. `n` counts the code blocks on its sheet from the top of that sheet (1, 2, 3), never from the top of the page.', ['n']),
	pieceFormula: ui('Preview: a display formula\'s name in its turn button. `n` counts the display formulas on its sheet from the top of that sheet (1, 2, 3), never from the top of the page.', ['n']),

	// The diagnostics control. Only a site that shows it needs these.
	diagTitle: ui('Diagnostics: the label of the control.', [], { required: false }),
	diagFlagHint: ui('Diagnostics: says that a click on the preview flags that part.', [], { required: false }),
	diagFlags: ui('Diagnostics: how many parts are flagged.', ['n'], { plural: 'n', required: false }),
	diagNoteLabel: ui('Diagnostics: the label of the line the reader types.', [], { required: false }),
	diagDownload: ui('Diagnostics: the button that saves the report as a file.', [], { required: false }),
	diagCopy: ui('Diagnostics: the button that copies the report.', [], { required: false }),
	diagCopied: ui('Diagnostics: said once the report is copied.', [], { required: false }),
	diagPoint: ui('Diagnostics: the switch that makes a click on the preview flag a part.', [], { required: false }),
	diagPrevious: ui('Diagnostics: the button that moves to the part before, to flag it by keyboard.', [], { required: false }),
	diagNext: ui('Diagnostics: the button that moves to the part after, to flag it by keyboard.', [], { required: false }),
	diagToggle: ui('Diagnostics: the switch that flags the part moved to, or takes its flag off.', [], { required: false }),
	diagPart: ui('Diagnostics: names the part moved to and the sheet it starts on.', ['name', 'sheet'], { required: false }),
	diagNoTextHint: ui('Diagnostics: says that Shift held on the download leaves the page\'s words out of the report.', [], { required: false }),
	diagSaved: ui('Diagnostics: said once the report is saved.', [], { required: false }),
	diagCopyFailed: ui('Diagnostics: said when the browser does not let the report be copied.', [], { required: false }),

	// The ready-made PDF. Only a site that builds them needs this.
	pdfDownload: ui('The link to the page\'s ready-made PDF.', [], { required: false }),
	pdfFacts: ui('Beside that link: the PDF\'s sheets, and its size as fileSizeKB or fileSizeMB says it.', ['n', 'size'], { plural: 'n', required: false }),

	// The file name a browser proposes: the page's title while the edition is on.
	pdfTitle: ui('The page title while printing, which names the PDF.', ['title', 'site']),

	// On paper: the title block, the contents, the end of the edition.
	paperPrinted: paper('Title block: the print date.', ['date']),
	paperUnlisted: paper('Title block: marks an unlisted page.'),
	paperLivePage: paper('Title block: the caption under the code that leads to the page.'),
	paperContents: paper('The title of the contents list.'),
	paperReferences: paper('The title of the cited works at the end.'),
	paperLinks: paper('The title of the link addresses at the end.'),
	paperColophon: paper('The closing lines of the edition.', ['url', 'date']),
	paperColophonNoDate: paper('The closing lines when the reader left the date out.', ['url']),
	qrLiveLabel: ui('The spoken name of the code that leads to the page.', ['url']),
	qrSpotLabel: ui('The spoken name of a code that leads to one place on the page.'),

	// On paper: dropdowns and tabs.
	paperCollapsed: paper('After the summary of a dropdown that prints closed.'),
	paperTabsPrinted: paper('At the end of the names of a set\'s tabs, over a panel: how many of them print, where not all do.', ['n', 'total']),
	paperTabsMissing: paper('Under a set of tabs whose other panels the page has not made yet.', ['labels', 'url']),

	// On paper: the cards that stand for what paper cannot show. Each has a label and a sentence
	// that ends in the address.
	cardAnimation: paper('Animation card: its label.'),
	cardAnimationFrames: paper('Animation card: several frames are printed.', ['shown', 'total', 'url']),
	cardAnimationOne: paper('Animation card: one frame is printed.', ['frame', 'total', 'url']),
	cardAnimationPlain: paper('Animation card: the browser could not read the frames.', ['url']),
	cardAnimationNone: paper('Animation card: the picture did not load (offline, a dropped network), so nothing of it is printed.', ['url']),
	cardDocument: paper('Embedded PDF card: its label.'),
	cardDocumentPages: paper('Embedded PDF card: how many pages the file has.', ['n'], { plural: 'n' }),
	cardDocumentRead: paper('Embedded PDF card: where to read the file.', ['url']),
	cardDocumentPlain: paper('Embedded PDF card: the file could not be read.', ['url']),
	cardDocumentMore: paper('Under the last printed page of an embedded PDF: the pages left out. `left` is how many.', ['from', 'to', 'left'], { plural: 'left' }),
	cardDocumentPage: paper('The caption under each printed page of an embedded PDF.', ['name', 'page', 'total']),
	paperSizeLetter: paper('Embedded PDF card: the file\'s pages are Letter.'),
	paperSizeA4: paper('Embedded PDF card: the file\'s pages are A4.'),
	paperSizeLetterLandscape: paper('Embedded PDF card: the file\'s pages are Letter, turned.'),
	paperSizeInches: paper('Embedded PDF card: any other page size.', ['w', 'h']),
	fileSizeKB: paper('Embedded PDF card: a file size under a megabyte.', ['n']),
	fileSizeMB: paper('Embedded PDF card: a file size of a megabyte or more.', ['n']),
	cardVideo: paper('Video card: its label.'),
	cardVideoOn: paper('Video card: its label when the host is known.', ['host']),
	cardVideoWatch: paper('Video card: where to watch it.', ['url']),
	cardAudio: paper('Audio card: its label.'),
	cardAudioListen: paper('Audio card: where to listen to it.', ['url']),
	cardFrame: paper('Embedded page card: its label.'),
	cardFrameOpen: paper('Embedded page card: where to open it.', ['url']),
	cardGrid: paper('Data grid card: its label.'),
	cardGridUse: paper('Data grid card: where to use the live table.', ['url']),
	cardGridRows: paper('Under a data grid: how many of its rows are printed.', ['shown', 'total'], { plural: 'shown' }),
	cardEditor: paper('Code editor card: its label.'),
	cardEditorRun: paper('Code editor card: where to run the code.', ['url']),
	cardEditorOutput: paper('The title of a code editor\'s printed output.'),
	cardEditorOutputLegend: paper('The small legend on a code editor\'s printed output, where a listing names its language.'),
});

/** True for a plain object. */
function isRecord(value) {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** True when a plain object holds the key itself. */
function holds(record, key) {
	return Object.prototype.hasOwnProperty.call(record, key);
}

/** Which plural form a count takes in a language: 'one', 'other' and whatever else it has. */
function pluralRules(lang) {
	try {
		return new Intl.PluralRules(lang || 'en');
	} catch {
		return { select: (n) => (n === 1 ? 'one' : 'other') };
	}
}

/** A text cut at its slots: the plain pieces as strings, each slot as { slot: name }. */
function pieces(text) {
	const out = [];
	let at = 0;
	for (const match of text.matchAll(SLOT)) {
		if (match.index > at) out.push(text.slice(at, match.index));
		out.push({ slot: match[1] });
		at = match.index + match[0].length;
	}
	if (at < text.length) out.push(text.slice(at));
	return out;
}

/**
 * Makes `t(key, params)` for one site's texts, as the plugin merged them. A key they lack comes back as the
 * key between marks (so it is seen on the sheet, not silently empty) and is reported to `onMissing`.
 * `t.parts(key, params)` gives the same text as a list: plain pieces as strings, each slot's
 * value as it was given (a node, say), so markup is built from nodes and never from the words.
 */
export function makeT(words, { lang, onMissing } = {}) {
	const table = isRecord(words) ? words : {};
	const rules = pluralRules(lang);

	/** The text for a key and a count, or null when there is none. */
	function textOf(key, params) {
		const value = holds(table, key) ? table[key] : undefined;
		if (typeof value === 'string') return value;
		if (!isRecord(value)) return null;
		const counted = (holds(KEYS, key) && KEYS[key].plural) || 'n';
		const n = params ? params[counted] : undefined;
		const form = typeof n === 'number' && Number.isFinite(n) ? rules.select(n) : 'other';
		const text = typeof value[form] === 'string' ? value[form] : value.other;
		return typeof text === 'string' ? text : null;
	}

	/** The text as pieces, slots filled; a slot nobody gave a value for stays as it is written. */
	function parts(key, params) {
		const text = textOf(key, params);
		if (text === null) {
			if (onMissing) onMissing(key);
			return [`${MISSING_OPEN}${key}${MISSING_CLOSE}`];
		}
		return pieces(text).map((piece) => {
			if (typeof piece === 'string') return piece;
			return params && holds(params, piece.slot) ? params[piece.slot] : `{${piece.slot}}`;
		});
	}

	const t = (key, params) => parts(key, params).join('');
	t.parts = parts;
	return t;
}

/** True for a text with something in it. */
function hasText(value) {
	return typeof value === 'string' && value.trim() !== '';
}

/** Slots as a text writes them: {n}, {total}. */
function asSlots(names) {
	return names.map((name) => `{${name}}`).join(', ');
}

/** The slots a text uses that its key does not have, over every plural form, each once. */
function strangeSlots(spec, texts) {
	const used = texts.flatMap(pieces).filter((piece) => typeof piece !== 'string').map((piece) => piece.slot);
	return [...new Set(used)].filter((slot) => !spec.params.includes(slot));
}

/**
 * A value as a message shows it: its JSON, or its kind where JSON cannot write it (a function, a BigInt,
 * an object that holds itself).
 */
function shown(value) {
	try {
		return JSON.stringify(value) ?? typeof value;
	} catch {
		return typeof value;
	}
}

/** What is wrong with a value for a key, as the end of a sentence that begins with the key, or null. */
function wrongWith(spec, value) {
	if (spec.plural) {
		if (!isRecord(value) || !hasText(value.one) || !hasText(value.other)) {
			return `wants { one: '…', other: '…' }, each with a text; got ${shown(value)}`;
		}
		const forms = Object.keys(value);
		const noForm = forms.filter((form) => !PLURAL_FORMS.includes(form));
		if (noForm.length > 0) return `has the form ${noForm.join(', ')}, which no language has (the forms are ${PLURAL_FORMS.join(', ')})`;
		const blank = forms.filter((form) => !hasText(value[form]));
		if (blank.length > 0) return `has no text for its form ${blank.join(', ')}`;
	} else if (!hasText(value)) {
		return `wants a text; got ${shown(value)}`;
	}
	const strange = strangeSlots(spec, spec.plural ? Object.values(value) : [value]);
	if (strange.length === 0) return null;
	return `uses ${asSlots(strange)}, which it does not have (${spec.params.length > 0 ? `its slots are ${asSlots(spec.params)}` : 'it has no slots'})`;
}

/** How many letters to change, add or take out to turn one key into another, capitals aside. */
function lettersApart(from, to) {
	const [a, b] = [from.toLowerCase(), to.toLowerCase()];
	let row = Array.from({ length: b.length + 1 }, (_, at) => at);
	for (let i = 1; i <= a.length; i += 1) {
		const next = [i];
		for (let j = 1; j <= b.length; j += 1) {
			next.push(Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
		}
		row = next;
	}
	return row[b.length];
}

/** The key a wrong one was most likely meant to be, or null when none is near (ONE_LETTER_IN). */
function nearestKey(wrong, keys) {
	let nearest = null;
	let least = Math.ceil(wrong.length / ONE_LETTER_IN) + 1;
	for (const key of Object.keys(keys)) {
		const apart = lettersApart(wrong, key);
		if (apart < least) [nearest, least] = [key, apart];
	}
	return nearest;
}

/**
 * A site's own texts laid over the defaults: { words, problems }. `words` has every key of `keys`, in
 * their order: the site's value where it gave one (a key that is there and not `undefined`), else the
 * default. A value replaces its default whole, so a text that counts is given in every form it needs.
 * `problems` has a line for each value that cannot be used and for each key of the site's that `keys` does
 * not hold; a line begins with the file to change. A text may leave a slot out, but may not use one its
 * key does not have. Neither object is changed.
 */
export function mergeWords(defaults, own = {}, keys = KEYS) {
	const words = {};
	const problems = [];
	const given = isRecord(own) ? own : {};
	if (given !== own) problems.push(`${SITE_FILE}: wants an object of texts by key; got ${shown(own)}.`);
	for (const [key, spec] of Object.entries(keys)) {
		const isOwn = holds(given, key) && given[key] !== undefined;
		words[key] = isOwn ? given[key] : defaults[key];
		const wrong = wrongWith(spec, words[key]);
		const file = isOwn ? SITE_FILE : `${DEFAULTS_FILE} (a default, the same on every site)`;
		if (wrong !== null) problems.push(`${file}: ${key} ${wrong}. ${spec.purpose}`);
	}
	for (const key of Object.keys(given).filter((name) => !holds(keys, name))) {
		const near = nearestKey(key, keys);
		const hint = near === null ? `${DEFAULTS_FILE} lists them all.` : `the nearest is ${near}. ${keys[near].purpose}`;
		problems.push(`${SITE_FILE}: ${key} is no key; ${hint}`);
	}
	return { words, problems };
}
