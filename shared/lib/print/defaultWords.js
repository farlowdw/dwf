/**
 * defaultWords.js: the texts of the print edition, one for each key of KEYS (words.js), the same on every
 * site. A site that wants a text of its own writes that one text in its src/print/words.js. The print plugin
 * (shared/plugins/print) lays the site's texts over these at build time and stops the build on a text it cannot
 * use; the browser gets the result. No browser file imports this one, or a page would get the texts twice; only
 * dev-entry.js, which runs without the plugin, does. __tests__/words.test.mjs checks every text here.
 *
 * HOW TO CHANGE IT
 *   A text, on every site: change it here, to the right of its key. Keep the key, and keep each {slot} the text
 *   uses: the engine fills it (an address, a number). A slot may move inside the sentence. A text that counts
 *   something has one form for one and one for the rest: { one, other }. Texts are plain text, never HTML.
 *   KEYS says where each text shows and which slots it may use. Restart `npm start` to see the change. Then
 *   send it with `npm run shared:push -- -m "Subject"`, which commits shared/ alone and publishes it, and bring
 *   it into the other sites with `npm run shared:pull` there.
 *   A text, on one site: that site's src/print/words.js.
 *   A new key: its entry in KEYS (words.js), and its text here, at the same place in the list. No site needs an
 *   edit.
 *   The export stays a named one. The loader that reads a site's config hands on a default export in another
 *   form than plain Node does, and the plugin would then find no texts.
 */

export const DEFAULT_WORDS = Object.freeze({
	// The icon on the page, and the frame of the options step.
	button: 'Print or save as PDF',
	studioTitle: 'Print',
	studioClose: 'Close',
	studioTall: 'Taller panel',
	studioPrint: 'Print…',
	studioNote: 'Your printer’s own options come next.',

	// Tone.
	tone: 'Appearance',
	toneLight: 'Light',
	toneLightHint: 'For paper',
	toneDark: 'Dark',
	toneDarkHint: 'For screens',

	// Starting points.
	presets: 'Start from',
	presetScreen: 'As on screen',
	presetScreenHint: 'Only what is open now',
	presetComplete: 'Complete',
	presetCompleteHint: 'Everything opened up',
	presetCompact: 'Compact',
	presetCompactHint: 'Smaller type, tighter spacing',
	presetInk: 'Ink saver',
	presetInkHint: 'No tints, grey code',
	presetLarge: 'Large print',
	presetLargeHint: 'Bigger type',
	presetCustom: 'Custom',
	presetReset: 'Reset',

	// The groups of rows.
	groupContent: 'Content',
	groupPaperForms: 'What paper cannot show',
	groupCode: 'Code',
	groupPage: 'Page',
	groupHeadFoot: 'Running head and page numbers',
	groupMore: 'More',

	// Rows of the content group.
	optDetails: 'Collapsed sections',
	optDetailsOpen: 'Open all',
	optDetailsAsis: 'As shown',
	optTabs: 'Tabs',
	optTabsAll: 'All',
	optTabsActive: 'Selected',
	optTabsOff: 'Panels to print',
	optToc: 'Contents and section numbers',
	optTocDepth: 'Subsections',
	optTocDepthAuto: 'Auto',
	optTocDepth1: 'No',
	optTocDepth2: 'Yes',
	optRefs: 'References',
	optRefsNote: 'Cited works, listed at the end',
	optLinks: 'Link addresses',
	optLinksNote: 'Numbered, listed at the end',
	optSections: 'Sections',
	optSectionsAll: 'All',
	optSectionsNone: 'None',
	optSectionsAllLabel: 'Print every section',
	optSectionsNoneLabel: 'Print no section',
	optSectionsHint: 'Print only the parts you need',

	// Rows of the paper forms group.
	optAnim: 'Animations',
	optAnimFrames: 'Key frames',
	optAnimStill: 'One still',
	optVideo: 'Videos',
	optVideoPoster: 'Poster frame',
	optVideoCard: 'Link only',
	optDocs: 'Embedded PDF',
	optDocsPages: 'All pages',
	optDocsFirst: 'Preview',
	optDocsCard: 'Link',
	optQr: 'QR codes',
	optQrNote: 'Scan to open that spot online',
	originalLead: 'This page shows a PDF.',
	originalHint: 'For the sharpest copy, print the original.',
	originalOpen: 'Open the original',

	// Rows of the code group.
	optCode: 'Long lines',
	optCodeFit: 'Fit',
	optCodeWrap: 'Wrap',

	// Rows of the page group.
	optPaper: 'Paper',
	optPaperLetter: 'Letter',
	optPaperA4: 'A4',
	optPaperNote: 'For the sheet count and the page numbers',
	optSize: 'Text size',
	optSizeS: 'Small',
	optSizeM: 'Medium',
	optSizeL: 'Large',
	optSizeSShort: 'S',
	optSizeMShort: 'M',
	optSizeLShort: 'L',
	optFace: 'Typeface',
	optFaceClassic: 'Classic',
	optFaceSite: 'Site',
	optDensity: 'Spacing',
	optDensityRegular: 'Regular',
	optDensityCompact: 'Compact',
	optInk: 'Colour',
	optInkColor: 'Colour',
	optInkGray: 'Grey',
	optWide: 'Landscape for wide pieces',

	// Rows of the head and foot group.
	optDate: 'Print date',
	optPageNumbers: 'Page numbers',
	optPageNumbersBottomRight: 'Bottom right',
	optPageNumbersBottomCenter: 'Bottom centre',
	optPageNumbersTopRight: 'Top right',
	optPageNumbersOff: 'Off',
	optFootUrl: 'Page address',
	optHeadTitle: 'Site name and page title',

	// Rows of the last group.
	optBreaks: 'New sheet for each section',
	optHoles: 'Close gaps',
	optHolesNote: 'A picture that would leave a sheet half empty is drawn a little smaller',

	// The count, and the line that sums the choices up.
	sheetCount: { one: '{n} sheet', other: '{n} sheets' },
	sheetCountAbout: { one: 'About {n} sheet', other: 'About {n} sheets' },
	approxNote: 'The sheet count and the breaks are approximate in this browser.',
	summary: '{tone} · {preset}',
	summarySections: '{tone} · {preset} · Sections {chosen} / {total}',

	// The preview.
	previewLabel: 'Preview',
	previewPrevious: 'Previous sheet',
	previewNext: 'Next sheet',
	previewGoTo: 'Go to sheet',
	sheetNumber: 'Sheet {n}',
	sheetOf: 'Sheet {n} of {total}',
	previewFit: 'Fit to width',
	previewTurn: 'Landscape sheet for {piece} on sheet {sheet}',
	previewTurnBack: '{piece} is back on the portrait sheets, on sheet {sheet}.',
	previewTurned: '{piece} is now on landscape sheet {sheet}.',
	pieceTable: 'table {n}',
	pieceDiagram: 'diagram {n}',
	piecePicture: 'picture {n}',
	pieceCode: 'code block {n}',
	pieceFormula: 'formula {n}',

	// The diagnostics control.
	diagTitle: 'Diagnostics',
	diagFlagHint: 'Click a part of the preview to flag it.',
	diagFlags: { one: '{n} flag', other: '{n} flags' },
	diagNoteLabel: 'What looks wrong?',
	diagDownload: 'Download report',
	diagCopy: 'Copy report',
	diagCopied: 'Copied',
	diagPoint: 'Point at what looks wrong',
	diagPrevious: 'Previous part',
	diagNext: 'Next part',
	diagToggle: 'Flag this part',
	diagPart: 'Part {name}, sheet {sheet}',
	diagNoTextHint: 'Hold Shift while downloading to leave the page text out.',
	diagSaved: 'Saved',
	diagCopyFailed: 'The browser did not allow copying.',

	// The ready-made PDF.
	pdfDownload: 'Download PDF',
	pdfFacts: { one: '{n} sheet, {size}', other: '{n} sheets, {size}' },

	// The page's title while printing, which names the PDF.
	pdfTitle: '{title} - {site}',

	// On paper: the title block, the contents, the end of the edition.
	paperPrinted: 'Printed {date}',
	paperUnlisted: 'Unlisted page',
	paperLivePage: 'Live page',
	paperContents: 'Contents',
	paperReferences: 'References',
	paperLinks: 'Links',
	paperColophon: 'Printed from {url} on {date}. The page online may have changed since.',
	paperColophonNoDate: 'Printed from {url}. The page online may have changed since.',
	qrLiveLabel: 'QR code: link to the live page, {url}',
	qrSpotLabel: 'QR code: link to this place on the live page',

	// On paper: dropdowns and tabs.
	paperCollapsed: 'collapsed on this print',
	paperTabsPrinted: '{n} of {total} printed',
	paperTabsMissing: 'Not printed here: {labels}. Open these tabs at {url}',

	// On paper: the cards that stand for what paper cannot show.
	cardAnimation: 'Animation',
	cardAnimationFrames: '{shown} of {total} frames shown. Play it at {url}',
	cardAnimationOne: 'Frame {frame} of {total} shown. Play it at {url}',
	cardAnimationPlain: 'One frame shown. Play it at {url}',
	cardAnimationNone: 'Play it at {url}',
	cardDocument: 'Document',
	cardDocumentPages: { one: '{n} page', other: '{n} pages' },
	cardDocumentRead: 'Read it at {url}',
	cardDocumentPlain: 'A PDF is shown here. Read it at {url}',
	cardDocumentMore: { one: 'Page {from} is online.', other: 'Pages {from} to {to} are online.' },
	cardDocumentPage: '{name} · page {page} of {total}',
	paperSizeLetter: 'US Letter',
	paperSizeA4: 'A4',
	paperSizeLetterLandscape: 'US Letter, landscape',
	paperSizeInches: '{w} × {h} in',
	fileSizeKB: '{n} KB',
	fileSizeMB: '{n} MB',
	cardVideo: 'Video',
	cardVideoOn: 'Video · {host}',
	cardVideoWatch: 'Watch it at {url}',
	cardAudio: 'Audio',
	cardAudioListen: 'Listen to it at {url}',
	cardFrame: 'Embedded page',
	cardFrameOpen: 'Open it at {url}',
	cardGrid: 'Interactive table',
	cardGridUse: 'Sort, filter and export it at {url}',
	cardGridRows: { one: 'Row 1 of {total} is shown here.', other: 'Rows 1 to {shown} of {total} are shown here.' },
	cardEditor: 'Interactive',
	cardEditorRun: 'Edit and run this code at {url}',
	cardEditorOutput: 'Output',
	cardEditorOutputLegend: 'output',
});
