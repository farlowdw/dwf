/**
 * qr/draw.js: draws a code made by encode.js as an SVG picture for the print edition, with the site's mark in
 * its middle when asked. It builds text or a detached element and touches no page: putting the element in, and
 * taking it out again, is the caller's. Tests: ../__tests__/qr-draw.test.mjs.
 *
 *   draw({ matrix, size, over, plate, mark, label })             -> '<svg ...>...</svg>', or '' for a failed encode
 *   drawElement(doc, { matrix, size, over, plate, mark, label }) -> the same picture as an element of doc, or null
 *
 * WHAT IT DRAWS
 *   matrix  what encode() returned.
 *   size    the final width and height of the picture's box, a CSS length such as '0.82in'. It is written into the
 *           picture, so the edition measures the right size before any stylesheet applies.
 *   over    { across, right, up }, for a code that is drawn over the edges of its box: across is the width of what is
 *           drawn as a share of the box's; right and up are how far its middle stands to the right of the box's and over
 *           it, as shares of the same (up: 0 when left out). The layout knows the box alone; that the paper around it is
 *           clear is the caller's business. Left out, what is drawn fills the box.
 *   plate   false on the white sheet: a white ground with a quiet zone of QUIET_ON_PAPER modules, which the
 *           sheet around it widens. true on the dark sheet: a white plate with rounded corners that brings the
 *           standard's quiet zone of QUIET_ON_PLATE modules with it.
 *   mark    { href, share }: the site's mark in the middle. href is its picture, best a data: address made in
 *           the edition's ready(), so that nothing is fetched at print time. share is the mark's width as a share
 *           of the code's, quiet zone left out (MARK_SHARE when left out, never more than MARK_SHARE_MAX). The mark
 *           sits on a white square of whole modules that holds it with at least half a module to spare on each
 *           side. The square never grows past the matrix's markSide (encode.js): on a version that cannot spare the
 *           room the mark is drawn smaller, and on a code below level Q it is left out, so the code still reads.
 *   label   what a screen reader says for the picture, one of the edition's texts. Without it the picture is hidden
 *           from screen readers.
 *   The dark modules are one path, so a renderer leaves no seam between them; crispEdges keeps their edges sharp
 *   on screen.
 *
 * HOW TO CHANGE IT
 *   The quiet zones, the plate's corner and the mark's shares are the constants below. MARK_SHARE and
 *   MARK_SHARE_MAX were chosen by printing codes at the edition's sizes to PDF, rendering the sheets at 150, 100
 *   and 72 dots per inch and reading them back with a real reader, on white and on the dark sheet's plate: a new
 *   value is proven the same way. What decides whether a code reads is mostly the size of a module in the
 *   rendering: every clean code read from 1.75 pixels a module, at each of the three resolutions, and most from 1.5
 *   (after a camera's damage it takes 2.85). A code at level H or Q holds less, so it needs more modules than at M,
 *   and the plate's wider quiet zone leaves each module smaller in the same box: the caller sizes the picture for
 *   that (address.js, which every code of the edition goes through).
 */

/** The SVG namespace, for drawElement and for the markup's root. */
const SVG_NS = 'http://www.w3.org/2000/svg';

/** The quiet zone on the white sheet, in modules: the paper around the code adds to it. */
export const QUIET_ON_PAPER = 1;

/** The quiet zone on the dark sheet's plate, in modules: the standard's four. */
export const QUIET_ON_PLATE = 4;

/** The plate's corner radius, in modules. */
const PLATE_RADIUS = 2;

/** The mark's width as a share of the code's, quiet zone left out, when the caller names none. */
export const MARK_SHARE = 0.22;

/**
 * The widest a mark may be, as a share of the code's width. Wider ones, about a third of the code, often failed to
 * read above version 32 even inside the room encode() allows; up to 0.30 every code below version 38 read.
 */
export const MARK_SHARE_MAX = 0.3;

/** A number for an attribute, with at most three decimals. */
const num = (value) => String(Math.round(value * 1000) / 1000);

/** A value escaped for an attribute in double quotes. */
const escape = (value) => String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * The square the mark sits on, in modules: { start, side, width }. start is its first row and column, side its
 * width in whole modules (odd, so that it centres on the middle module), width the mark's own width, at most
 * MARK_SHARE_MAX of the code's. null when no mark fits: a share not above 0, or less than three modules of room
 * (always so below level Q).
 */
export function markArea(matrix, share) {
	if (!(share > 0)) return null;
	const width = Math.min(share, MARK_SHARE_MAX) * matrix.size;
	let side = Math.ceil(width + 1);
	if (side % 2 === 0) side += 1;
	side = Math.min(side, matrix.markSide);
	if (side < 3) return null;
	return { start: (matrix.size - side) / 2, side, width: Math.min(width, side - 1) };
}

/** The picture as a small tree of { name, attrs, children }, which draw() and drawElement() write out. */
function picture({ matrix, size, over = null, plate = false, mark, label } = {}) {
	if (!matrix || !Array.isArray(matrix.modules)) return null;
	const n = matrix.size;
	const quiet = plate ? QUIET_ON_PLATE : QUIET_ON_PAPER;
	const whole = n + 2 * quiet;
	const area = mark && mark.href ? markArea(matrix, mark.share ?? MARK_SHARE) : null;
	const inside = (i) => area !== null && i >= area.start && i < area.start + area.side;
	let d = '';
	matrix.modules.forEach((row, y) => {
		for (let x = 0; x < n; x++) {
			if (!row[x] || (inside(x) && inside(y))) continue;
			const from = x;
			while (x + 1 < n && row[x + 1] && !(inside(x + 1) && inside(y))) x++;
			d += `M${from + quiet} ${y + quiet}h${x - from + 1}v1h-${x - from + 1}z`;
		}
	});
	const ground = { width: whole, height: whole, fill: '#fff' };
	if (plate) ground.rx = PLATE_RADIUS;
	const children = [{ name: 'rect', attrs: ground }, { name: 'path', attrs: { d, fill: '#000' } }];
	if (area) {
		const at = num(quiet + (n - area.width) / 2);
		const width = num(area.width);
		children.push({ name: 'image', attrs: { href: mark.href, x: at, y: at, width, height: width, preserveAspectRatio: 'xMidYMid meet' } });
	}
	// The box in the picture's own units, a module each: all of it, or less for a code that is drawn over its edges.
	const box = over ? whole / over.across : whole;
	const from = [(whole - box) / 2 - (over ? over.right * box : 0), (whole - box) / 2 + (over && over.up ? over.up * box : 0)];
	const attrs = { viewBox: [...from, box, box].map(num).join(' '), 'shape-rendering': 'crispEdges' };
	if (over) attrs.overflow = 'visible';
	if (size) Object.assign(attrs, { width: String(size), height: String(size) });
	Object.assign(attrs, label ? { role: 'img', 'aria-label': String(label) } : { 'aria-hidden': 'true' });
	return { name: 'svg', attrs, children };
}

/** A tree written as markup. The root also names the namespace, so the text stands alone as an .svg file. */
function markup({ name, attrs, children = [] }, root = true) {
	const all = root ? { xmlns: SVG_NS, ...attrs } : attrs;
	const text = Object.entries(all).map(([key, value]) => ` ${key}="${escape(value)}"`).join('');
	if (children.length === 0) return `<${name}${text}/>`;
	return `<${name}${text}>${children.map((child) => markup(child, false)).join('')}</${name}>`;
}

/** A tree made into elements of doc, detached from the page. */
function element(doc, { name, attrs, children = [] }) {
	const node = doc.createElementNS(SVG_NS, name);
	for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
	for (const child of children) node.appendChild(element(doc, child));
	return node;
}

/** The code as SVG markup, or '' when the matrix holds no modules (a failed encode). */
export function draw(options) {
	const tree = picture(options);
	return tree === null ? '' : markup(tree);
}

/** The code as a detached SVG element of doc, or null when the matrix holds no modules. */
export function drawElement(doc, options) {
	const tree = picture(options);
	return tree === null ? null : element(doc, tree);
}
