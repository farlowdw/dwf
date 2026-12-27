/**
 * measure/marks.js: the names of the marks the break rules set on the page, in one table. The pieces that
 * set them at enter are measure/keeps.js (text that stays together) and measure/boxes.js (boxes that stay
 * whole); the settle's rounds set the others (measure/breaks.js). The stylesheet's rules for them are in
 * shared/css/print (_headings, _admonitions, _pictures, _type, _dropdowns-tabs, _furniture, _code).
 *
 * HOW TO CHANGE IT
 *   A new mark is a new name here, set through ctx.ledger by the piece that owns it, read by a rule of the
 *   stylesheet. Say in the piece's own file what the mark means and when it is set.
 */

/** The marks of the break rules. */
export const MARKS = Object.freeze({
	figure: 'data-pe-figure',
	lead: 'data-pe-lead',
	whole: 'data-pe-whole',
	tall: 'data-pe-tall',
	// (the first block in flow of a box held whole that is not its first child: measure/boxes.js > readForemost)
	foremost: 'data-pe-foremost',
	solid: 'data-pe-solid',
	short: 'data-pe-short',
	need: 'data-pe-need',
	needProperty: '--pe-need',
	needNo: 'data-pe-need-no',
	top: 'data-pe-top',
	topNo: 'data-pe-top-no',
	tabEnd: 'data-pe-tab-end',
	// (the room under a tab panel that a hole's squeeze drew smaller: the stylesheet reads it for that room whether
	// it stands as the panel's padding or, under the mark above, as its margin; measure/holes.js > drawSpaces)
	roomProperty: '--pe-panel-room',
	cut: 'data-pe-cut',
	cutProperty: '--pe-rule-cut',
	// (a listing a sheet cuts with rows of blank under its last line there: its frame as a picture that ends
	// under that line; measure/breaks.js > frameEnds)
	framed: 'data-pe-framed',
	frameProperty: '--pe-frame-cut',
	// (a box of the site's own that a sheet cuts with blank under its last line there: its frame as a picture
	// that ends under that line. The mark's value is what the frame is drawn with, the picture's own inset the
	// rule's width; measure/breaks.js > boxEnds)
	boxed: 'data-pe-boxed',
	boxProperty: '--pe-box-cut',
	boxWidth: '--pe-box-w',
	// (on such a box for the length of one read, never kept: its own rule and fill show again, so that they can
	// be read under the tone that stands; measure/breaks.js > boxLook)
	boxLooked: 'data-pe-box-look',
	// (a box that sticks, kept where it stands in the text: forms/fixed.js writes it, css/print/_page.scss holds the
	// box with !important, which the mark of a cut box cannot place; measure/breaks.js > lookOf)
	unfixed: 'data-pe-unfix',
	tight: 'data-pe-tight',
	edge: 'data-pe-edge',
	// (a table whose rule lay on the edge of the sheet it opens: measure/heads.js)
	clear: 'data-pe-clear',
	// (the running text's own: measure/keeps.js sets them and says what each means)
	next: 'data-pe-next',
	empty: 'data-pe-empty',
	opens: 'data-pe-opens',
	// (a paragraph that keeps so many lines at a sheet's foot; a block held to the loose words over it)
	lines: 'data-pe-lines',
	held: 'data-pe-held',
	abreast: 'data-pe-abreast',
	loose: 'data-pe-loose',
	pile: 'data-pe-pile',
	free: 'data-pe-free',
	// (a space between two blocks that a squeeze drew smaller: measure/holes.js)
	given: 'data-pe-given',
	// (the text a hole's repair let go of the block it was held to, on purpose: measure/holes.js > releaseLead)
	parted: 'data-pe-parted',
});
