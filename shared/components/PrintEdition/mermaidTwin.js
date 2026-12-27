/**
 * mermaidTwin.js — draws the second copy of a Mermaid diagram, in the colour mode the page is NOT in, for the
 * print edition. The print plugin's Mermaid follower (shared/plugins/print/theme/Mermaid) fetches this file
 * as a lazy chunk ("print-mermaid") at idle, on a printable page that has a diagram, and puts what it draws
 * into a hidden element right after the diagram's own box; forms/mermaid.js shows it on paper when the
 * edition's tone asks for it.
 *
 * HOW IT DRAWS
 *   Through the theme's own Mermaid (its loadMermaid, handed in), but with the theme in an init directive
 *   written before the diagram's text, never through mermaid.initialize(): initialize changes Mermaid's one
 *   global config, which a drawing of the theme's own that waits in Mermaid's queue would then read. A
 *   directive holds for its own drawing only. A front matter that names a theme of its own keeps it (no
 *   directive): the author's theme wins in both modes, as it does on screen; so does an author's own init
 *   directive, which comes after this one.
 *   Every id of the drawing is then made its own (ownIds): two drawings of one diagram otherwise share ids
 *   such as an arrow head's marker, and a reference goes to the first element of that id in the page.
 *
 * A GANTT CHART IS DRAWN FOR THE SHEET
 *   Mermaid draws any other diagram as large as its content is; a Gantt chart as wide as the window it finds, 1400 px
 *   on a desk. Shrunk to a sheet's column its words came at 3.6 pt
 *   (/docs/references/docusaurus-input-output-templates/). So the copy of a chart is drawn as wide as the column and
 *   prints at its own size, its words at 7.5 pt (CHART). The chart on the page is no drawing for paper in either
 *   tone then, so there are two copies: the first in the mode the page is not in, as every twin's; the second in the
 *   page's own, marked with OWN_MODE. The form shows the one for the edition's tone and takes the page's chart
 *   off paper (forms/mermaid.js).
 *   Mermaid sets as many dates on a chart's axis at any width: on the narrower one they touched, or ran into each
 *   other. Every second one goes, or every third (thinDates()); its line stays.
 *
 * HOW TO CHANGE IT
 *   What a drawing's theme comes from: withTheme(). Which references follow a renamed id: ownIds() (an id,
 *   url(#…), href and xlink:href, aria-labelledby and aria-describedby, and #id in the drawing's style
 *   rules). A chart's look on paper: CHART. How close two dates may stand: LETTER and APART. Another kind of diagram
 *   as wide as the window: isChart() and settings of its own beside CHART. Tests: __tests__/mermaidTwin.test.mjs.
 */

/** How many drawings this page made: each gets an id of its own. */
let drawn = 0;

/** A front matter block as Mermaid finds one (mermaid's extractFrontMatter): at the very start of the text. */
const FRONT_MATTER = /^-{3}\s*[\n\r](.*?)[\n\r]-{3}\s*[\n\r]+/s;

/** A front matter line that names a theme. */
const THEME_LINE = /^\s*theme\s*:/m;

/** The mark of a twin's second drawing: the one in the mode the page is in. (forms/mermaid.js knows it by this name.) */
export const OWN_MODE = 'data-pe-own-mode';

/**
 * How a chart is drawn for paper, as settings of Mermaid's. It is as wide as a sheet's column (it draws no more than its
 * width less half of the 75 px it keeps free to its right: 654 of the 663 px of a Letter sheet; A4 has 641). Its words
 * are 10 px. Its bars, gaps and title are so low that it is as high as the wide chart was once that was shrunk
 * (99 px and 93 on the page above): at Mermaid's own heights that page had a sheet more and one half empty, since the
 * diagram under the chart no longer fitted. Its lines are as fine as they came.
 */
const CHART = {
	gantt: { useWidth: 692, barHeight: 12, barGap: 2, fontSize: 10, sectionFontSize: 10, titleTopMargin: 41, gridLineStartPadding: 45 },
	themeCSS: '.titleText{font-size:12px} .vertText{font-size:10px} .task{stroke-width:1px} .tick line{stroke-width:.5px}',
};

/** The same for a chart that has its dates over it as well: they stand where the title would be, so it goes higher. */
const CHART_TOP_AXIS = { ...CHART, gantt: { ...CHART.gantt, titleTopMargin: 32 } };

/** A chart's line for today, as Mermaid writes it out, with its place; and the name of a section that has none. */
const TODAY = /<g class="today"><line\b[^>]*\bx1="([-\d.]+)"[^>]*><\/line><\/g>/;
const NO_NAME = /<text\b[^>]*>(?:<tspan\b[^>]*><\/tspan>)*<\/text>/g;

/** What a letter of a date on a chart's axis takes, in px (Mermaid sets them at 10 px: 5.3 in its own fonts), and the least room between two dates. */
const LETTER = 6;
const APART = 8;

/** A line on a chart's axis with its date, as Mermaid's axis writes it out: its place, and the date's text. */
const TICK = /(<g\b[^>]*\bclass="tick"[^>]*\btransform="translate\(([-\d.]+)[^>]*>[\s\S]*?)(<text\b[^>]*>([^<]*)<\/text>)(?=<\/g>)/g;

/** True for a diagram Mermaid draws as wide as the window: a Gantt chart. (A directive or a comment may come before its first word.) */
export function isChart(text) {
	return /^\s*gantt\b/.test(text.replace(FRONT_MATTER, '').replace(/%%\{[\s\S]*?\}%%|%%[^\n]*/g, ''));
}

/**
 * The diagram's text drawn in `themeName` (null: as Mermaid is set now, in the theme the page's own drawings have)
 * and with `settings` of Mermaid's: an init directive after its front matter, if it has one.
 */
export function withTheme(text, themeName, settings = {}) {
	const front = FRONT_MATTER.exec(text);
	const named = themeName && !(front && THEME_LINE.test(front[1])) ? { theme: themeName } : {};
	const wanted = { ...named, ...settings };
	if (Object.keys(wanted).length === 0) return text;
	const directive = `%%{init: ${JSON.stringify(wanted)}}%%\n`;
	return front ? `${front[0]}${directive}${text.slice(front[0].length)}` : `${directive}${text}`;
}

/** A chart's markup with as many dates on each of its axes as have room there: the first, then every second, or every third. */
export function thinDates(svg) {
	const axes = [];
	for (const { index, 2: place, 4: date } of svg.matchAll(TICK)) {
		const at = Number(place);
		const axis = axes.at(-1);
		// (the dates of an axis follow each other to the right; a second axis, over the chart, starts at the left again)
		if (axis && at > axis.at(-1).at) axis.push({ index, at, date });
		else axes.push([{ index, at, date }]);
	}
	const gone = new Set();
	for (const axis of axes) {
		const room = Math.max(...axis.map(({ date }) => date.length)) * LETTER + APART;
		let step = 1;
		while (step < axis.length && axis.some(({ at }, n) => n + step < axis.length && axis[n + step].at - at < room)) step += 1;
		axis.forEach(({ index }, n) => { if (n % step !== 0) gone.add(index); });
	}
	return svg.replace(TICK, (whole, line, place, text, date, index) => (gone.has(index) ? line : whole));
}

/**
 * A chart's markup without what nobody sees of it: the line for today where that lies outside what the chart shows
 * (some 340 000 px to the right of a chart of 2014), and the empty name of tasks that are in no section (at the
 * drawing's corner). Both count as drawn when its white margins are looked for (forms/mermaid.js: closeMargins()).
 */
export function withoutUnseen(svg) {
	const outside = (place) => place < 0 || place > CHART.gantt.useWidth;
	return svg.replace(TODAY, (whole, place) => (outside(Number(place)) ? '' : whole)).replace(NO_NAME, '');
}

/** Text for a regular expression that matches `text` literally. */
function literal(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * The SVG markup with every id renamed `<root>-<id>` (the root's own id and ids already under it stay), and
 * every reference to one renamed with it. It reads the markup as the browser writes it out (attributes in
 * double quotes); a reference in a tag's attribute or in a <style> counts, text in a label does not.
 */
export function ownIds(svg, root) {
	const renamed = new Map();
	for (const [, id] of svg.matchAll(/<[^<>]*?\sid="([^"]+)"/g)) {
		if (id !== root && !id.startsWith(`${root}-`)) renamed.set(id, `${root}-${id}`);
	}
	if (renamed.size === 0) return svg;
	const to = (id) => renamed.get(id) ?? id;
	const anyId = [...renamed.keys()].sort((a, b) => b.length - a.length).map(literal).join('|');
	const hashRef = new RegExp(`#(${anyId})(?![\\w-])`, 'g');
	const inTags = (markup, pattern, change) => markup.replace(/<[^<>]+>/g, (tag) => tag.replace(pattern, change));
	let out = inTags(svg, /(\sid=")([^"]+)(")/g, (whole, open, id, close) => `${open}${to(id)}${close}`);
	out = inTags(out, /(\s(?:xlink:)?href=")#([^"]+)(")/g, (whole, open, id, close) => `${open}#${to(id)}${close}`);
	out = inTags(out, /(\saria-(?:labelledby|describedby)=")([^"]+)(")/g, (whole, open, list, close) => `${open}${list.split(/\s+/).map(to).join(' ')}${close}`);
	out = inTags(out, /url\(([^)]*)\)/g, (whole, inside) => `url(${inside.replace(hashRef, (ref, id) => `#${to(id)}`)})`);
	return out.replace(/(<style[^>]*>)([\s\S]*?)(<\/style>)/g, (whole, open, css, close) => `${open}${css.replace(hashRef, (ref, id) => `#${to(id)}`)}${close}`);
}

/**
 * One drawing by Mermaid: its SVG markup, its ids its own. A diagram Mermaid cannot draw rejects, and the error
 * drawing Mermaid leaves in the page is taken away, as the theme's own component does.
 */
async function drawOne(mermaid, text) {
	drawn += 1;
	const id = `pe-mermaid-${drawn}`;
	try {
		const { svg } = await mermaid.render(id, text);
		return ownIds(svg, id);
	} catch (error) {
		document.querySelector(`#d${id}`)?.remove();
		throw error;
	}
}

/**
 * Draws `text` in Mermaid's theme `themeName` with the theme's own Mermaid (`loadMermaid` resolves to it) and
 * resolves to the drawing's SVG markup; for a Gantt chart to that of two drawings (see the top of the file).
 */
export async function drawTwin({ loadMermaid, text, themeName }) {
	const mermaid = await loadMermaid();
	if (!isChart(text)) return drawOne(mermaid, withTheme(text, themeName));
	const settings = /\btopAxis\b/.test(text) ? CHART_TOP_AXIS : CHART;
	const forSheet = async (theme) => withoutUnseen(thinDates(await drawOne(mermaid, withTheme(text, theme, settings))));
	const other = await forSheet(themeName);
	const own = await forSheet(null);
	return `${other}${own.replace(/^<svg\b/, `<svg ${OWN_MODE}=""`)}`;
}
