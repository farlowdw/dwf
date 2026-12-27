/**
 * selectors.js: the one file of the print engine that knows other people's names. Every class,
 * attribute, role and custom property that belongs to Docusaurus, Infima, KaTeX, Mermaid, Prism,
 * pdf.js, the PDF viewer, MUI, a shared component or a site's own component is written here
 * once, under a name, grouped by whose it is. The rest of the engine reads `ctx.sel.<owner>.<name>`
 * and never spells such a name itself. Pure data and one check; it loads in plain Node
 * (__tests__/selectors.test.mjs).
 *
 * WHAT IS IN IT
 *   SELECTORS   strings that `querySelector`, `matches` or `closest` take. One that starts with
 *               `:scope` is asked of the element its comment names, not of the document.
 *   HOOKS       everything else the engine leans on: attribute and property names, query
 *               parameters, patterns for addresses and file names, feature tests.
 *   Names marked "stylesheet" are used by shared/css/print only. They are listed so that
 *   checkSelectors() can tell when one stops matching; the stylesheet spells its own copy, and
 *   names the piece's tag beside a made-up class name (css/_print.scss, WHAT A SELECTOR COSTS).
 *
 * HOW TO CHANGE IT
 *   After an upgrade of Docusaurus (or of any library named here), change the strings below and
 *   nothing else: no other engine file holds one. A new selector goes under its owner with a
 *   comment that says what it finds. To have the engine notice when a selector stops matching,
 *   add a row to EXPECTED: `needs` names the selector whose presence on a page means this one
 *   must be there too (null: every printable page has it).
 */

/** Freezes an object and every object inside it. */
function deepFreeze(value) {
	for (const inner of Object.values(value)) {
		if (inner !== null && typeof inner === 'object' && !(inner instanceof RegExp)) deepFreeze(inner);
	}
	return Object.freeze(value);
}

/** Selectors, by owner. */
export const SELECTORS = deepFreeze({
	docusaurus: {
		// The page's own article: the first in the document (one inside the text comes later).
		article: 'article',
		// The text root of a docs page, inside the article.
		docText: '.theme-doc-markdown',
		// <html> on a blog post page, and the post's text root asked of its article.
		blogPostPage: 'html.blog-post-page',
		postText: ':scope > .markdown',
		// <html> on a standalone page written in MDX: there the article itself is the text root.
		mdxPage: 'html.mdx-page',
		// The header that holds the page title, asked of the text root (a post keeps it before the text).
		titleHeader: ':scope > header',
		// The page title, asked of the article: the first is tried, then the second.
		titleInHeader: 'header h1',
		anyTitle: 'h1',
		// A blog post's date, asked of the article.
		postDate: ':scope > header time',
		versionBadge: '.theme-doc-version-badge',
		versionBanner: '.theme-doc-version-banner',
		// The page's address as the site means it.
		canonical: 'link[rel="canonical"]',
		breadcrumbs: '.theme-doc-breadcrumbs',
		// Tag links of a docs page and of a blog post, asked of the article.
		tags: '.theme-doc-footer-tags-row a, footer a[href*="/tags/"]',
		// The notices of an unlisted page and of a draft.
		statusBanners: '.theme-unlisted-banner, .theme-draft-banner',
		// The notice of an unlisted page alone: the title block flags such a page where the shell does not say.
		unlistedBanner: '.theme-unlisted-banner',
		// The anchor link inside a heading: not part of the heading's text.
		hashLink: '.hash-link',

		// Tabs: a set, its tabs and its panels (the last two asked of the set).
		tabs: '.tabs-container',
		tabsOwnTabs: ':scope > ul[role="tablist"] > li[role="tab"]',
		tabsOwnPanels: ':scope > div > [role="tabpanel"]',
		tabList: '[role="tablist"]',
		tabPanel: '[role="tabpanel"]',

		// Code blocks. The parts carry hashed class names, matched by the part that stays.
		codeBlock: '.theme-code-block',
		codeBlockTitle: '[class*="codeBlockTitle"]',
		codeLineNumber: '[class*="codeLineNumber"]',
		codeBlockContent: '[class*="codeBlockContent"]',
		codeLineContent: '[class*="codeLineContent"]',
		codeHighlightedLine: '.theme-code-block-highlighted-line',
		codeButtons: '[class*="buttonGroup"]',

		// Admonitions and their hashed parts.
		admonition: '.theme-admonition',
		admonitionHeading: '[class*="admonitionHeading"]',
		admonitionIcon: '[class*="admonitionIcon"]',
		admonitionContent: '[class*="admonitionContent"]',

		// Dropdowns: the element, its summary (asked of it) and the body Docusaurus animates.
		details: 'details',
		detailsSummary: ':scope > summary',
		detailsBody: '[class*="collapsibleContent"]',
		// The theme's own Details (it writes data-collapsed); a site's component may draw a plain details.
		detailsTheme: 'details[data-collapsed]',

		// Pictures that differ by colour mode.
		themedImage: 'img[class*="themedComponent--"]',
		modeOnlyImage: 'img[src$="#gh-dark-mode-only"], img[src$="#gh-light-mode-only"]',

		// The app's root element.
		appRoot: '#__docusaurus',
		// Stylesheet: the layout boxes around the article, flattened so the article can be a sheet.
		layoutWrappers: '.main-wrapper, [class*="docsWrapper"], [class*="docRoot"], main[class*="docMainContainer"] > .container > .row, [class*="docItemCol"], [class*="docItemContainer"]',
		// Stylesheet: what belongs to the screen only.
		screenOnly: '.theme-doc-sidebar-container, .theme-doc-toc-mobile, .theme-doc-footer, .theme-back-to-top-button, [class*="announcementBar"], [class*="skipToContent"], [class*="docItemCol"] ~ .col',
		// Stylesheet: a contents list an author placed in the text.
		tocInline: '[class*="tableOfContentsInline"]',
		// Stylesheet: the back-links of footnotes and the boxes of task lists.
		footnoteBackref: '.data-footnote-backref',
		taskListBox: 'input[type="checkbox"]',
	},

	infima: {
		// Class of every text root; also how a rule tells the page's article from one in the text.
		markdown: '.markdown',
		// A blog post's author names, asked of the article's header.
		authorName: '.avatar__name',
		navbarTitle: '.navbar__title',
		navbarLogo: '.navbar__logo img',
		breadcrumbItem: '.breadcrumbs__item',
		breadcrumbActive: '.breadcrumbs__item--active',
		footerCopyright: '.footer__copyright',
		// Stylesheet: the strip of tabs above the panels.
		tabStrip: '.tabs',
		// Stylesheet: what belongs to the screen only.
		screenOnly: '.navbar, .navbar-sidebar, .navbar-sidebar__backdrop, footer.footer, .pagination-nav',
		// Stylesheet: the grid of cards on a category page.
		card: '.card',
		col: '.col',
		row: '.row',
		truncated: '.text--truncate',
	},

	katex: {
		inline: '.katex',
		display: '.katex-display',
		// The drawn copy of a formula, its lines and its equation tag.
		html: '.katex-html',
		base: '.base',
		tag: '.tag',
		// The number of a numbered formula, which the stylesheet counts (fit/equation-numbers.js).
		number: '.eqn-num',
		// Stacked parts, 2px wider than their box by design, and the box a colour box draws.
		stackOuter: '.vlist-t2',
		stack: '.vlist-t',
		stackSpacer: '.vlist-s',
		stretchy: '.stretchy',
		// The MathML copy and the TeX source inside it.
		mathml: '.katex-mathml',
		source: 'annotation',
		// What a piece of a formula (base) holds, asked of its parts: what draws nothing (its height, its spaces); a
		// bracket that opens and one that closes (! and ? count as closing); a relation and an operator, after which a
		// line may end; the powers and indices on a sign. And, among the pieces, a line end the formula has of its own.
		room: '.strut, .mspace',
		opening: '.mopen',
		closing: '.mclose',
		relation: '.mrel',
		operator: '.mbin',
		powers: '.msupsub',
		newline: '.newline',
	},

	mermaid: {
		// A diagram's box. Its drawing is the <svg> inside, once Mermaid has made it.
		container: '.docusaurus-mermaid-container',
		// Inside a drawing: the shapes, the two kinds of label, and what is never drawn itself.
		shapes: 'rect, path, polygon, circle, ellipse',
		textLabel: 'text',
		textRun: 'tspan',
		htmlLabel: 'foreignObject',
		htmlLabelParts: 'span, p, div, b, i, em, strong',
		definitions: 'defs, marker, clipPath, mask, symbol, pattern',
	},

	prism: {
		// One line of a listing, and one coloured word of it.
		line: '.token-line',
		word: '.token',
	},

	pdfViewer: {
		// The embedded PDF viewer (drawn by shared/components/PDFViewer) and its loading state.
		viewer: '.rpv-core__viewer',
		viewerByTestId: '[data-testid="core__viewer"]',
		loading: '.rpv-core__doc-loading',
		// The pages of the document a viewer has opened, asked of the viewer. A viewer opens its file only once it
		// has been on screen: until then there is nothing in its box.
		openedPages: '.rpv-core__inner-pages',
		// <body> while the viewer prints its own file: the edition stands aside.
		ownPrint: 'body.rpv-print__body-printing',
	},

	mui: {
		dataGrid: '[class*="DataGrid-root"]',
		dataGridPart: '[class*="DataGrid"]',
		// Any grid that says so by role; in practice the data grid.
		grid: '[role="grid"]',
		gridHeader: '[role="columnheader"]',
		gridRow: '[role="row"]',
		gridCell: '[role="gridcell"]',
	},

	shared: {
		// The code editor once loaded, and its parts.
		editor: 'section[data-ce-mode]',
		editorPrintCopy: 'pre[class*="printCopy_"]',
		editorLine: '[data-line]',
		editorLineCode: '[class*="code_"]',
		editorTitle: '[class*="identity_"] [class*="title_"]',
		editorVersion: '[class*="identity_"] [class*="versionText_"]',
		editorOutput: 'div[class*="output_"]',
		editorHint: 'p[class*="hint_"]',
		// The buttons inside a line of an editor's reading view (a fold's): no part of the code.
		editorLineButton: 'button',
		// The frame the server draws for an editor that has not loaded, and the code it holds.
		editorFrame: 'div[class*="frame_"]',
		editorWaitingCode: 'pre[class*="waitingCode_"], pre[class*="printOnly_"]',
		// Stylesheet: the dropdown component's box, and its open state.
		dropDownBox: '[class*="panel_"] > [class*="clip_"] > [class*="box_"]',
		dropDownOpen: '[class*="open_"]',
		// Stylesheet: a trigger of that component (right after it comes its panel, which holds a clip, which
		// holds the box), one that is shut, and the arrow on it, which says "press here" (asked of the trigger).
		dropDownTrigger: '[class*="trigger_"][aria-expanded]',
		dropDownShut: '[class*="trigger_"][aria-expanded="false"]',
		dropDownArrow: ':scope > [class*="title_"] [class*="arrow_"][aria-hidden="true"]',
		// Stylesheet: the line marks the hub configures for code blocks.
		lineError: '.code-block-error-line',
		lineSuccess: '.code-block-success-line',
		lineWarning: '.code-block-warning-line',
		lineAdded: '.code-block-added-line',
		lineRemoved: '.code-block-removed-line',
		lineMarks: '[class*="code-block-"]',
		// A citation: a link into the reference list page.
		citation: 'a[href*="/reference-list#"]',
		// The raised mark of an aside (the Asterisk component), whose text comes up in a tooltip (forms/asides.js).
		// It has no class: the component's own style raises it and gives it a cursor.
		asideMark: 'span[style*="super"][style*="cursor"]',
		// The number over an entry of the site's list of references (BibRef with listAll), a heading; the entry is the
		// element after it, and its last link leads to the work (forms/reference-list.js).
		workNumber: '.bibHeader',
	},

	site: {
		// Components that belong to one site and not to the hub. Stylesheet, but for pageMark.
		pageMark: '.page-mark',
		pageMarkBox: '.page-mark__box',
		pageMarkLabel: '.page-mark__label',
		browserWindow: '[class*="browserWindow_"]',
		feedback: '[class*="feedback_"]',
	},

	embeds: {
		// Frames, players and plain media.
		frame: 'iframe',
		player: '.react-player',
		media: 'video, audio',
		mediaSource: 'source',
		lazyImage: 'img[loading="lazy"]',
		// Stylesheet: the comments widget, and what the pseudocode library draws.
		comments: 'giscus-widget',
		pseudocode: '.ps-root',
		pseudocodeParts: '.ps-algorithm, .ps-algorithmic, .ps-line, .ps-linenum, .ps-comment, .with-caption',
	},

	undrawn: {
		// What stands on the page while a library from outside the site has not drawn it: not yet, or never
		// (a site read offline does not get the library). The source of a block of pseudocode, in the place
		// where the library puts its .ps-root.
		pseudocodeSource: 'pre.pseudocode',
	},

	ownList: {
		// Around a page's own list of links to its sections (furniture/ownlist.js): what is a control or a
		// control's label, which nobody uses on paper, and what is reading matter though it holds no word.
		control: 'button, input, select, textarea, label, script, style, [role="switch"], [role="tab"], [role="toolbar"]',
		matter: 'img, picture, video, audio, canvas, iframe, object, embed, table, pre, [role="img"], svg[role^="graphics"]',
	},

	html: {
		// Plain HTML the edition counts or marks. The first two are asked of the text root.
		sections: ':scope > h2',
		subsections: ':scope > h3',
		headings: 'h1, h2, h3, h4, h5, h6',
		link: 'a[href]',
		inPageLink: 'a[href^="#"]',
		outsideLink: 'a[href^="http"]',
		// An author's own paint, written as an inline style.
		inlineBackground: '[style*="background"]',
		inlineColour: '[style*="color"]',
		// Stylesheet: a right-aligned table column, widths an author put inside cells, spanning cells.
		rightAligned: '[style*="text-align:right"], [style*="text-align: right"]',
		inlineWidth: '[style^="width:"], [style*=";width:"], [style*=" width:"], [style^="min-width:"], [style*=";min-width:"], [style*=" min-width:"]',
		spanning: '[colspan], [rowspan]',
		// What the measure's walk over text skips: hidden text that is not a formula's drawn copy.
		hiddenText: '[aria-hidden="true"]:not(.katex-html)',
		// A control that says by itself that the part it opens is closed, and a switch that says it is off: a component
		// of a site's own may keep a part of the text behind either (forms/closed.js). The third: one that opens
		// something on top of the page, a menu or a dialog. The last two: a set of switches, one choice among several,
		// and a box of controls, which is no part of the text.
		closedControl: 'button[aria-expanded="false"], a[aria-expanded="false"], [role="button"][aria-expanded="false"]',
		switchOff: 'button[aria-pressed="false"], [role="button"][aria-pressed="false"]',
		opensOnTop: '[aria-haspopup]:not([aria-haspopup="false"])',
		switchSet: '[role="group"]',
		controlBox: '[role="toolbar"], [role="tablist"], [role="menubar"], [role="menu"], [role="radiogroup"], [role="tree"], [role="listbox"], form, nav',
		// A raised mark whose text is its title, and where its note goes on paper (forms/asides.js): what has no foot
		// of its own for a note, what words stand in, a box of words without a paragraph, a block inside such a box,
		// and the blocks a note may stand after on its way to the foot of a box.
		noteMark: 'sup[title], sup[aria-label]',
		footless: 'table, summary',
		paragraph: 'p, h1, h2, h3, h4, h5, h6',
		wordBox: 'li, dd, dt, figcaption, blockquote, div, section, article',
		blockWithin: 'ul, ol, dl, p, div, table, pre, blockquote, figure, details',
		flowing: 'p, ul, ol',
	},
});

/** Everything else the engine leans on, by owner. */
export const HOOKS = deepFreeze({
	docusaurus: {
		// <html data-has-hydrated="true"> once React has taken the page over.
		hydratedAttribute: 'data-has-hydrated',
		// The class of a docs page's text root: the edition lends it to the text root of a post
		// and of a standalone page, so one set of rules dresses all three.
		textClass: 'theme-doc-markdown',
		// The colour mode in use and the reader's stored choice, both on <html>.
		themeAttribute: 'data-theme',
		themeChoiceAttribute: 'data-theme-choice',
		// ?docusaurus-theme=dark opens a page in that mode.
		themeParameter: 'docusaurus-theme',
		// A code block's language is a class with this prefix; these values mean "no language".
		codeLanguagePrefix: 'language-',
		codeLanguagesUnnamed: ['a', 'text', 'plain', 'plaintext', 'txt', 'none'],
		// The first number of a numbered listing, in the <code> element's inline style.
		lineCountStyle: /line-count\s+(-?\d+)/,
		// The build's hash in an asset's file name, with the extension that follows it.
		assetHash: /-[0-9a-f]{32}(\.\w+)$/i,
		// Set to transparent on dropdowns in the edition (stylesheet).
		detailsDecorationProperty: '--docusaurus-details-decoration-color',
		// The attribute that is "true" on the selected tab of a set.
		tabSelectedAttribute: 'aria-selected',
		// The classes of a listing the edition makes (a code editor's), so that it is set as the site's code
		// blocks are: the block, its title and its content (the part the selectors above match, then a made-up
		// hash), one line and one word of it.
		codeBlockClass: 'theme-code-block',
		codeBlockTitleClass: 'codeBlockTitle_pe',
		codeBlockContentClass: 'codeBlockContent_pe',
		codeLineClass: 'token-line',
		codeWordClass: 'token',
	},

	infima: {
		// The class every text root carries.
		markdownClass: 'markdown',
		// Custom properties the edition reads (the last one it writes).
		alertBackgroundProperty: '--ifm-alert-background-color',
		alertBorderProperty: '--ifm-alert-border-color',
		backgroundProperty: '--ifm-background-color',
		primaryProperty: '--ifm-color-primary',
		fontFamilyProperty: '--ifm-font-family-base',
		fontColourProperty: '--ifm-font-color-base',
	},

	pdfjs: {
		// The names the library's UMD build sets on the global object.
		globalNames: ['pdfjsLib', 'pdfjs-dist/build/pdf'],
		// The worker file among what the page fetched, and a fetched PDF.
		workerResource: /pdf\.worker/,
		pdfResource: /\.pdf(\?|$)/i,
	},

	pdfViewer: {
		// Which file a viewer was given, and what it says of the document once it has opened it: read in React's own
		// record of the viewer's box (undrawn.reactRecords says what that is). A few steps up stands the component
		// that was given the file, its address in this property.
		fileProperty: 'fileUrl',
		// A few steps down, once the file is open, the one that shows it: the file it shows (its `data` is the
		// address, or the bytes of a file the reader opened), the document (its `numPages`), and every page's size.
		shownFileProperty: 'currentFile',
		documentProperty: 'doc',
		pageSizesProperty: 'pageSizes',
	},

	mui: {
		// How many rows a grid has in all, on the grid element.
		rowCountAttribute: 'aria-rowcount',
	},

	shared: {
		// Where the citation component expects the reference list page.
		referenceListPath: '/docs/reference-list',
	},

	wiring: {
		// The kinds of marked line every site's code blocks know, as its config hands them to Docusaurus: the class a
		// line gets, the directive that marks the line after it, and the two around a run of lines. A copy of
		// shared/wiring/index.cjs > MAGIC_COMMENTS, which plain Node loads at config time and a browser cannot;
		// __tests__/directives.test.mjs fails when the two differ.
		magicComments: [
			{ className: 'theme-code-block-highlighted-line', line: 'highlight-next-line', block: { start: 'highlight-start', end: 'highlight-end' } },
			{ className: 'code-block-error-line', line: 'highlight-error-next-line', block: { start: 'highlight-error-start', end: 'highlight-error-end' } },
			{ className: 'code-block-success-line', line: 'highlight-success-next-line', block: { start: 'highlight-success-start', end: 'highlight-success-end' } },
			{ className: 'code-block-warning-line', line: 'highlight-warning-next-line', block: { start: 'highlight-warning-start', end: 'highlight-warning-end' } },
			{ className: 'code-block-removed-line', line: 'highlight-remove-next-line', block: { start: 'highlight-remove-start', end: 'highlight-remove-end' } },
			{ className: 'code-block-added-line', line: 'highlight-add-next-line', block: { start: 'highlight-add-start', end: 'highlight-add-end' } },
		],
	},

	embeds: {
		// What a frame's address says it shows. Each pattern's first group is the video's id.
		youtubeEmbed: /^https?:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\/([\w-]{6,})/,
		vimeoEmbed: /^https?:\/\/player\.vimeo\.com\/video\/(\d+)/,
		// A video's poster frame at its host: {id} is the video's, {name} one of the sizes, largest first.
		youtubePoster: 'https://i.ytimg.com/vi/{id}/{name}.jpg',
		youtubePosterNames: ['maxresdefault', 'mqdefault'],
		// A player title that says nothing (the hosts' own English default).
		emptyPlayerTitle: /^(youtube |vimeo )?video player$/i,
		// A picture that moves.
		gif: /\.gif(\?|$)/i,
		// The class a script that enlarges a picture at a click puts on every picture it serves, a second or so
		// after the page has loaded (the zoom library's own name for it). It changes nothing a sheet shows.
		zoomClass: 'medium-zoom-image',
		// The hosts' own names, printed on a video's card, and the short address each gives a video ({id}).
		youtubeName: 'YouTube',
		vimeoName: 'Vimeo',
		youtubeWatch: 'https://youtu.be/{id}',
		vimeoWatch: 'https://vimeo.com/{id}',
		// A frame whose address is a page on the web (any other frame is passed over).
		webAddress: /^https?:\/\//,
	},

	undrawn: {
		// Where the address of a player's video is read, whether its host's script has drawn the frame in the
		// player's box (embeds.player) or not. The public place: an attribute a site may write on its player
		// (the player component hands every data- attribute on to its box).
		addressAttribute: 'data-video-url',
		// The private one: React's own record of an element it made, a property of the element whose name starts
		// with one of these (React 17 and later; React 16). The box's record leads to the component that was
		// given the address, as its `url`. (The PDF viewer's is read the same way: pdfViewer.)
		reactRecords: ['__reactFiber$', '__reactInternalInstance$'],
		// A video's address as an author gives it to a player: a page of its host, in the forms the player
		// component takes. The first group is the video's id. (A Vimeo address with a second part after the id
		// is a video that is not listed: without that part its page does not open, so it is not read here.)
		youtubePage: /^(?:(?:https?:)?\/\/)?(?:(?:www|m|music)\.)?(?:youtu\.be\/|youtube(?:-nocookie|education)?\.com\/(?:embed\/|v\/|watch\/|shorts\/|live\/|watch\?(?:[^#]*&)?v=))([\w-]{11})/,
		vimeoPage: /^(?:(?:https?:)?\/\/)?(?:www\.)?vimeo\.com\/(?:channels\/[\w-]+\/|groups\/[\w-]+\/videos\/)?(\d+)\/?(?:[?#]|$)/,
		// The same video's address in a frame, {id} the video's: what embeds.youtubeEmbed and embeds.vimeoEmbed read.
		youtubeFrame: 'https://www.youtube.com/embed/{id}',
		vimeoFrame: 'https://player.vimeo.com/video/{id}',
		// What stands where a video's id would in the address of a YouTube frame that shows a list, or a channel's
		// live broadcast: no page of a video opens at it.
		noVideoIds: ['videoseries', 'live_stream'],
	},

	browser: {
		// Dropdowns can be opened by CSS alone where this selector is supported.
		detailsContent: 'selector(::details-content)',
	},
});

/**
 * What a page must hold. `name` is a selector's path in SELECTORS; `needs` is the path of the
 * selector whose presence makes it expected, or null when every printable page has it.
 */
export const EXPECTED = deepFreeze([
	{ name: 'docusaurus.appRoot', needs: null },
	{ name: 'docusaurus.article', needs: null },
	{ name: 'docusaurus.canonical', needs: null },
	{ name: 'docusaurus.tabList', needs: 'docusaurus.tabs' },
	{ name: 'docusaurus.tabPanel', needs: 'docusaurus.tabs' },
	{ name: 'docusaurus.codeBlockContent', needs: 'docusaurus.codeBlock' },
	{ name: 'prism.line', needs: 'docusaurus.codeBlock' },
	{ name: 'docusaurus.admonitionHeading', needs: 'docusaurus.admonition' },
	{ name: 'docusaurus.detailsBody', needs: 'docusaurus.detailsTheme' },
	{ name: 'katex.inline', needs: 'katex.display' },
	{ name: 'katex.html', needs: 'katex.inline' },
	{ name: 'mui.gridRow', needs: 'mui.grid' },
	{ name: 'mui.gridHeader', needs: 'mui.grid' },
]);

/** What `ctx.sel` is: the selectors by owner, with the hooks beside them. */
export const sel = Object.freeze({ ...SELECTORS, hooks: HOOKS });

/** The selector at a path such as 'docusaurus.tabs'. */
export function selectorAt(path) {
	const [owner, name] = path.split('.');
	return SELECTORS[owner] && SELECTORS[owner][name];
}

/**
 * The expected selectors that match nothing in `root` (a document): [{ name, selector, needs }].
 * A row whose `needs` selector is absent from the page is not asked. An empty list means no
 * drift was seen on this page; it says nothing about what the page does not hold.
 */
export function checkSelectors(root) {
	const found = (selector) => {
		try {
			return root.querySelector(selector) !== null;
		} catch {
			return false;
		}
	};
	const drifted = [];
	for (const { name, needs } of EXPECTED) {
		if (needs !== null && !found(selectorAt(needs))) continue;
		const selector = selectorAt(name);
		if (!found(selector)) drifted.push({ name, selector, needs });
	}
	return drifted;
}
