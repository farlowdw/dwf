/**
 * diagnostics/report.js: gathers one diagnostic report: the browser and the page, the options and
 * which of them differ from the defaults, what the engine logged (its steps, its forms, its issues)
 * and what a look at the page finds, where every block landed and why each sheet ends where it
 * does, the style facts of the parts the report is about, the errors the page met, and what the
 * reader flagged and wrote. format.js writes it down. It runs when a report is asked for, never
 * while printing; __tests__/report.test.mjs.
 *
 * THE CONTRACT
 *   buildReport(source, extra) gives the report as text. lifecycle.js calls it for
 *   edition.report(extra) with
 *     source   { version, win, doc, site, config, caps, page, roots, options, preset, facts, log,
 *                measured, nameOf, console, sheetsOf }: `log` is the page view's log, `measured` the last
 *                settle's result or null (while the edition is off, the last stay's, kept until
 *                the next enter: env.measure says which), `roots` the page's article and text root or null,
 *                `nameOf(el)` an element's stable name, `console` what watchConsole() saw,
 *                `sheetsOf(elements)` the sheet each element is on now (null where not known): asked
 *                once, for the parts issues name inside a block that runs over several sheets
 *     extra    { note, flags, noText }: the reader's line; the parts he flagged, each { el, at,
 *              sheet } (el an element or its name, at the point he clicked in px from the
 *              block's corner, sheet where the preview showed it); noText true leaves every word
 *              of the page out (Shift held on Download)
 *   partsOf(edition) and partAt(edition, x, y, sheet) give the options step the blocks it can flag:
 *   [{ el, i, name, sheet }], in order, and the one under a point of the window.
 *   watchConsole(win) is started once, when the engine loads, and keeps the page's errors from
 *   then on: errors no script caught, promises refused with no one to hear, what failed to load,
 *   and the browser's own reports. It only listens: the page's console itself is left alone.
 *
 * WHAT IT HOLDS
 *   No cookie and no stored value (only whether options were stored), no address beyond its
 *   path, and of the page's words only the first characters of each block (none with noText).
 *
 * HOW TO CHANGE IT
 *   A new fact goes in the function of its record (envRecord, pageRecord, optionsRecord …), read
 *   from `source`; if lifecycle.js does not pass it yet, it is one more field where it calls
 *   buildReport. What a record may hold and how long: format.js. What is an issue: detectors.js.
 */

import { ROOT } from '../frame.js';
import { SEVERITIES, messageOf } from '../log.js';
import { textArea } from '../measure/constants.js';
import { defaultsFor } from '../options.js';
import { findByName } from '../page.js';
import { HOOKS, SELECTORS } from '../selectors.js';
import { createSession } from '../session.js';
import { LIMIT, drawnScale, inspect, loadingFaces, sheetEnding, slowSteps, typePt, windowRatio, zoomOf } from './detectors.js';
import { VERSION, formatReport, pathOf } from './format.js';

/**
 * Where the sheets and blocks of a report come from (env.measure): the edition is on and has
 * counted ('on'); it is off and they are the last stay's, kept from before it was left ('last'); or
 * nothing was measured ('none'). The second line of a report made while the edition is off says it.
 */
const MEASURE_COMMENTS = Object.freeze({
	last: '# edition off: sheets and blocks are the last stay\'s, kept from before it was left; no look at the laid-out page (shrunk, wrapped-code, clipped, overflow of elements), no fits, no styles',
	none: '# edition off and nothing measured: no sheets, no block placed, no look at the laid-out page',
});

/** The computed style facts a style record gives of an element, and of each box around it. */
const STYLE_FACTS = Object.freeze([
	'display', 'position', 'float', 'boxSizing', 'width', 'height', 'maxWidth', 'marginTop', 'marginBottom', 'paddingTop',
	'paddingBottom', 'fontSize', 'lineHeight', 'whiteSpace', 'overflowX', 'overflowY', 'breakBefore', 'breakAfter', 'breakInside',
	'transform', 'zoom', 'columnCount',
]);
const AROUND_FACTS = Object.freeze(['display', 'position', 'width', 'overflowX', 'overflowY', 'breakBefore', 'breakAfter', 'breakInside', 'transform', 'zoom']);

/** The most boxes a style record climbs, and the most style records a report holds. */
const MOST_AROUND = 12;
const MOST_STYLES = 60;

/** The class names a block record keeps. */
const MOST_CLASSES = 3;

/** The most errors watchConsole keeps. */
const MOST_SEEN = 60;

/** An HTTP status from which a load failed. */
const FAILED_STATUS = 400;

/** The time now, in ms, from the page's clock. */
function now(win) {
	return win && win.performance ? win.performance.now() : 0;
}

/** Rounds to tenths. */
function tenths(number) {
	return Math.round(number * 10) / 10;
}

/** An element's box against the text root's, in layout px (the preview's drawing scale taken out). */
function boxOf(element, text) {
	if (typeof element.getBoundingClientRect !== 'function') return {};
	const scale = drawnScale(text) || 1;
	const box = element.getBoundingClientRect();
	const origin = text.getBoundingClientRect();
	return { x: tenths((box.left - origin.left) / scale), y: tenths((box.top - origin.top) / scale), w: tenths(box.width / scale), h: tenths(box.height / scale) };
}

/**
 * The blocks of the page in order, each { el, i, tag, sheet, x, y, w, h, spans, why }: the
 * measure's when it measured, else the text root's children with their boxes and no sheet.
 */
function blockList(measured, text) {
	if (measured && Array.isArray(measured.blocks) && measured.blocks.length > 0) return measured.blocks;
	if (!text) return [];
	return Array.from(text.children, (el, i) => ({ el, i, tag: el.localName, sheet: null, spans: null, why: null, ...boxOf(el, text) }));
}

/** Finds a block's index from any element in it, or from a name; null when it is in none. */
function indexer(blocks, text) {
	const byElement = new Map(blocks.map((block) => [block.el, block.i]));
	return (target) => {
		let node = typeof target === 'string' ? findByName(target, text) : target;
		while (node && node.nodeType === 1 && !byElement.has(node)) node = node.parentElement;
		return node && byElement.has(node) ? byElement.get(node) : null;
	};
}

/** The parts of the page the options step can flag, in order: [{ el, i, name, sheet, spans }]. */
export function partsOf(edition) {
	const ctx = edition && edition.ctx;
	if (!ctx) return [];
	return blockList(edition.measured, ctx.text).map((block) => ({ el: block.el, i: block.i, name: ctx.log.el(block.el), sheet: block.sheet, spans: block.spans }));
}

/** True when a part is on the given sheet, or when either is not known. */
function onSheet(part, sheet) {
	if (!Number.isInteger(sheet) || !Number.isInteger(part.sheet)) return true;
	return part.sheet <= sheet && sheet <= part.sheet + Math.max(1, part.spans || 1) - 1;
}

/** How far a point is from a box, in px across plus px down; 0 inside it. */
function distanceFrom(box, x, y) {
	const across = x < box.left ? box.left - x : x > box.right ? x - box.right : 0;
	const down = y < box.top ? box.top - y : y > box.bottom ? y - box.bottom : 0;
	return across + down;
}

/**
 * The part under a point of the window (x, y in client px), or null for a point outside the
 * article. `sheet`, when the preview says which sheet it shows, leaves out the blocks of other
 * sheets. Between blocks, the nearest one.
 */
export function partAt(edition, x, y, sheet) {
	const article = edition && edition.ctx && edition.ctx.root;
	if (!article || distanceFrom(article.getBoundingClientRect(), x, y) > 0) return null;
	let best = null;
	for (const part of partsOf(edition).filter((one) => onSheet(one, sheet))) {
		const box = part.el.getBoundingClientRect();
		if (box.height === 0 && box.width === 0) continue;
		const away = distanceFrom(box, x, y);
		if (best === null || away < best.away) best = { part, away };
		if (away === 0) break;
	}
	return best ? best.part : null;
}

/** The first words of a block, its white space folded. */
function snippetOf(element) {
	return element.textContent.replace(/\s+/g, ' ').trim();
}

/** A block's first class names. */
function classesOf(element) {
	return (element.getAttribute('class') || '').split(/\s+/).filter(Boolean).slice(0, MOST_CLASSES).join(' ') || null;
}

/** How a block was made to fit, read from the page: code's type size, a table's scale, a picture's share. */
function fitOf(element, view) {
	const { docusaurus } = SELECTORS;
	if (typeof view.win.getComputedStyle !== 'function') return null;
	const code = element.matches(docusaurus.codeBlock) ? element : element.querySelector(docusaurus.codeBlock);
	const pre = code && code.querySelector('pre');
	if (pre) return { kind: 'code', pt: tenths(typePt(pre, view.text, view.win)) };
	const table = element.localName === 'table' ? element : element.querySelector('table');
	const cell = table && table.querySelector('td, th');
	if (cell) return { kind: 'table', scale: Math.round((typePt(cell, view.text, view.win) / view.textPt) * 100) / 100 };
	const fitted = element.querySelector('[data-pe-fitted]') || (element.hasAttribute('data-pe-fitted') ? element : null);
	if (fitted) return { kind: 'picture', scale: Number(fitted.getAttribute('data-pe-fitted')) / 100 };
	return null;
}

/** The forms that touched each block, by block index: id of the last one. */
function formsByBlock(forms, indexOf) {
	const touched = new Map();
	for (const form of forms) for (const item of form.items || []) {
		const i = indexOf(item.el);
		if (i !== null) touched.set(i, form.id);
	}
	return touched;
}

/**
 * One record per block, in order. `laidOut` false (the edition is off) leaves out what only the
 * page laid out for paper can tell (fit), and the name of a block the edition made and took away.
 */
function blockRecords(blocks, view, touched, words, laidOut) {
	return blocks.map((block) => ({
		i: block.i,
		name: block.el.isConnected === false ? null : view.nameOf(block.el),
		tag: block.tag,
		cls: classesOf(block.el),
		sheet: block.sheet,
		spans: block.spans,
		x: block.x,
		y: block.y,
		w: block.w,
		h: block.h,
		why: block.why,
		fit: laidOut ? fitOf(block.el, view) : null,
		form: touched.get(block.i) || null,
		keepWith: block.why === 'keep' ? block.i + 1 : null,
		text: words ? snippetOf(block.el) : null,
	}));
}

/** One record per sheet: how full, its first and last block, and why it ends where it does. */
function sheetRecords(measured) {
	if (!measured || !Array.isArray(measured.perSheet)) return [];
	const left = (measured.holes && measured.holes.left) || [];
	return measured.perSheet.map((sheet) => {
		const ending = sheetEnding(measured, sheet.n);
		const hole = left.find((one) => one.sheet === sheet.n) || null;
		return { ...sheet, why: ending.why, next: ending.next, chain: ending.chain, hole };
	});
}

/** The browser, the site, the paper and the state of the edition. */
function envRecord(source, measured) {
	const { win, doc, site, caps, options, facts } = source;
	const html = doc.documentElement;
	const area = measured && measured.textArea ? measured.textArea : textArea(options);
	// The faces' own states: the set's status also reads 'loading' while a face of the same rule is swapped, with nothing to wait for.
	const loading = loadingFaces(doc);
	const entered = Boolean(facts && facts.entered);
	return {
		reportVersion: VERSION,
		feature: source.version,
		buildId: site.buildId,
		site: `${site.url || ''}${site.baseUrl || ''}` || null,
		url: win.location ? win.location.pathname : null,
		time: new Date().toISOString(),
		userAgent: win.navigator ? win.navigator.userAgent : null,
		engine: caps.engine,
		exactCount: caps.exactCount,
		dpr: win.devicePixelRatio,
		// null where the window cannot tell (detectors.js zoomOf); the ratio it is read from beside it.
		zoom: zoomOf(win),
		windowRatio: windowRatio(win),
		viewport: [win.innerWidth, win.innerHeight],
		lang: win.navigator ? win.navigator.language : null,
		pageLang: html.getAttribute('lang'),
		colorMode: html.getAttribute(ROOT.ui) || html.getAttribute(HOOKS.docusaurus.themeAttribute),
		colorModeChoice: html.getAttribute(HOOKS.docusaurus.themeChoiceAttribute),
		paper: options.paper,
		pin: options.pin,
		textArea: [area.w, area.h],
		fontsReady: loading ? loading.length === 0 : null,
		fontsLoading: loading && loading.length > 0 ? loading.slice(0, LIMIT.fontsNamed) : null,
		online: win.navigator ? win.navigator.onLine : null,
		entered,
		measure: !measured ? 'none' : entered ? 'on' : 'last',
		studio: facts ? facts.studio : null,
		tone: facts ? facts.tone : null,
		sheets: measured ? measured.sheets : null,
		exact: measured ? measured.exact : null,
		rounds: measured ? measured.rounds : null,
		converged: measured ? measured.converged : null,
		shrink: measured && typeof measured.shrink === 'number' ? measured.shrink : null,
		measureMs: measured ? measured.ms : null,
	};
}

/** The page: what the plugin knows of it and what it holds, as counts. */
function pageRecord(source) {
	const { page, roots, facts } = source;
	const text = roots && roots.text;
	const counts = text ? {
		elements: text.querySelectorAll('*').length,
		headings: text.querySelectorAll(SELECTORS.html.headings).length,
		words: snippetOf(text).split(' ').filter(Boolean).length,
		anchors: text.querySelectorAll('[id]').length,
	} : {};
	const has = facts && facts.has ? { ...facts.has } : null;
	if (has) delete has.tabLabels;
	return {
		permalink: page ? page.permalink : null,
		kind: (roots && roots.kind) || (page ? page.kind : null),
		title: page ? page.title : null,
		pluginId: page ? page.pluginId : null,
		unlisted: page ? page.unlisted : null,
		...counts,
		has,
	};
}

/** The options in force, the ones that differ from the defaults (and the defaults they replace). */
function optionsRecord(source) {
	const { win, config, options, preset } = source;
	// The engine's own defaults: the paper from the browser's language, as options.js reads it.
	const defaults = defaultsFor(config.defaults);
	const differs = (key) => JSON.stringify(options[key] === undefined ? null : options[key]) !== JSON.stringify(defaults[key] === undefined ? null : defaults[key]);
	const changed = Object.keys(options).filter(differs);
	const stored = Object.keys(createSession(() => win.sessionStorage).load()).length > 0;
	return { effective: options, changed, defaults: Object.fromEntries(changed.map((key) => [key, defaults[key]])), preset, stored };
}

/** The flags, each with its block and sheet. */
function flagRecords(flags, blocks, indexOf, nameOf) {
	return (Array.isArray(flags) ? flags : []).map((flag) => {
		const target = flag && flag.el;
		const i = indexOf(target);
		const block = i === null ? null : blocks[i];
		const name = typeof target === 'string' ? target : target ? nameOf(target) : null;
		return { sheet: Number.isInteger(flag.sheet) ? flag.sheet : block ? block.sheet : null, block: i, name, at: flag.at || null };
	});
}

/** The block an issue names an element in, when that block runs over several sheets and the issue names no sheet; else null. */
function spreadBlock(entry, blocks, indexOf) {
	const data = entry.data && typeof entry.data === 'object' ? entry.data : {};
	if ((data.sheet !== undefined && data.sheet !== null) || (data.blocks !== undefined && data.blocks !== null) || !data.el) return null;
	const i = indexOf(data.el);
	const block = i === null ? null : blocks[i];
	return block && Number.isInteger(block.sheet) && block.spans > 1 ? block : null;
}

/**
 * The exact sheet of each element issues name inside a block that runs over several sheets, asked of
 * the edition once (source.sheetsOf: the sheets as the options step shows them, or a measure now):
 * Map(the element's name as the issue gives it -> sheet). An answer outside its block's sheets is not
 * taken. Empty when the edition cannot say (it is off, or the browser cannot count sheets).
 */
function exactSheets(source, entries, blocks, indexOf, text) {
	const exact = new Map();
	if (typeof source.sheetsOf !== 'function') return exact;
	const asked = [];
	for (const entry of entries) {
		const block = spreadBlock(entry, blocks, indexOf);
		const { el } = entry.data || {};
		if (!block || exact.has(el) || asked.some((one) => one.name === el)) continue;
		const element = typeof el === 'string' ? findByName(el, text) : el;
		if (element && element.nodeType === 1) asked.push({ name: el, element, block });
	}
	if (asked.length === 0) return exact;
	const answers = source.sheetsOf(asked.map((one) => one.element)) || [];
	asked.forEach(({ name, block }, at) => {
		const sheet = answers[at];
		if (Number.isInteger(sheet) && sheet >= block.sheet && sheet <= block.sheet + block.spans - 1) exact.set(name, sheet);
	});
	return exact;
}

/**
 * An issue as the report writes it: { code, severity, sheet, lastSheet, blocks, data, count }.
 * An element named by its block alone, in a block that runs over several sheets, is on the sheet
 * the edition says it is on (`exact`, from exactSheets); where the edition cannot say, somewhere on
 * those sheets: `sheet` is the block's first and `lastSheet` its last (a listing in a tab set of 20
 * sheets was written as on the first, and was on the 15th).
 */
function issueRecord(entry, blocks, indexOf, exact = new Map()) {
	const { sheet = null, blocks: named = null, ...data } = entry.data && typeof entry.data === 'object' ? entry.data : {};
	const i = named === null && data.el ? indexOf(data.el) : null;
	const own = named !== null ? named : i !== null ? [i] : null;
	const first = own && own.length > 0 ? blocks[own[0]] : null;
	const spread = sheet === null && i !== null && first && Number.isInteger(first.sheet) && first.spans > 1;
	const known = spread && exact.has(data.el) ? exact.get(data.el) : null;
	return {
		code: entry.code,
		severity: entry.severity,
		sheet: sheet !== null ? sheet : known !== null ? known : first ? first.sheet : null,
		lastSheet: spread && known === null ? first.sheet + first.spans - 1 : null,
		blocks: own,
		data: Object.keys(data).length > 0 ? data : null,
		count: entry.count || 1,
	};
}

/** Most severe first, then by sheet, then by code. */
function bySeverity(a, b) {
	const rank = (record) => SEVERITIES.indexOf(record.severity);
	const sheet = (record) => (Number.isInteger(record.sheet) ? record.sheet : Infinity);
	return rank(b) - rank(a) || sheet(a) - sheet(b) || String(a.code).localeCompare(String(b.code));
}

/** The issues: those logged, and those a look at the page finds that the log does not hold already. */
function issueRecords(logged, found, blocks, indexOf, exact) {
	const seen = new Set(logged.map((entry) => `${entry.code}\n${entry.data && entry.data.el}`));
	const fresh = found.filter((entry) => !seen.has(`${entry.code}\n${entry.data && entry.data.el}`));
	return [...logged, ...fresh].map((entry) => issueRecord(entry, blocks, indexOf, exact)).sort(bySeverity);
}

/** The steps, each fitting rule's and furniture piece's own facts put beside its time. */
function stepRecords(steps, facts) {
	const pieces = (facts && facts.steps) || {};
	return steps.map(({ run, name, ms, data }) => {
		const ids = data && data.pieces ? Object.keys(data.pieces).filter((id) => pieces[id]) : [];
		const more = ids.length > 0 ? { facts: Object.fromEntries(ids.map((id) => [id, pieces[id]])) } : {};
		return { name, ms, run, data: data ? { ...data, ...more } : null };
	});
}

/** The forms, each item with the block it touched. */
function formRecords(forms, indexOf) {
	return forms.map(({ id, n, applied, failed, notReady, items }) => ({
		id, found: n, applied, failed, notReady, items: (items || []).map((item) => ({ block: indexOf(item.el), ...item })),
	}));
}

/** An element's style facts, and the boxes around it up to the article. */
function styleRecord(element, block, view, article) {
	const pick = (node, keys) => {
		const style = view.win.getComputedStyle(node);
		return Object.fromEntries(keys.map((key) => [key, style[key]]).filter(([, value]) => value !== undefined && value !== ''));
	};
	const around = [];
	for (let node = element.parentElement; node && around.length < MOST_AROUND; node = node.parentElement) {
		around.push({ name: view.nameOf(node), ...pick(node, AROUND_FACTS) });
		if (node === article) break;
	}
	return { block, el: view.nameOf(element), computed: pick(element, STYLE_FACTS), ancestors: around };
}

/** Style records for the flagged parts and the elements the issues name, once each. */
function styleRecords(flags, issues, view, indexOf, article) {
	if (typeof view.win.getComputedStyle !== 'function' || !view.text) return [];
	const targets = [];
	for (const flag of flags) if (flag.el) targets.push(flag.el);
	for (const entry of issues) if (entry.data && entry.data.el) targets.push(entry.data.el);
	const done = new Set();
	const records = [];
	for (const target of targets) {
		const element = typeof target === 'string' ? findByName(target, view.text) : target;
		if (!element || done.has(element) || records.length >= MOST_STYLES) continue;
		done.add(element);
		records.push(styleRecord(element, indexOf(element), view, article));
	}
	return records;
}

/** The loads that failed since the page was opened, from the browser's own list of what it fetched. */
function failedLoads(win) {
	const entries = win.performance && typeof win.performance.getEntriesByType === 'function' ? win.performance.getEntriesByType('resource') : [];
	return entries.filter((entry) => entry.responseStatus >= FAILED_STATUS)
		.map((entry) => ({ level: 'error', kind: 'load', what: entry.initiatorType, status: entry.responseStatus, src: pathOf(entry.name) }));
}

/**
 * One of the browser's own reports as a console record: where it came from, and for a load the
 * page's rules refused, what was refused (host and path only) and by which rule.
 */
function reportRecord(report) {
	const body = report.body || {};
	const record = { level: 'warn', kind: report.type, text: body.message, src: pathOf(body.sourceFile || report.url) };
	if (report.type === 'csp-violation') {
		record.blocked = String(body.blockedURL || '').replace(/^[a-z][\w+.-]*:\/\//i, '').replace(/[?#].*$/, '');
		record.directive = body.effectiveDirective;
	}
	return record;
}

/**
 * Starts keeping the page's errors: errors no script caught, refused promises nobody heard, what
 * failed to load, and the browser's own reports (deprecations, interventions, refused loads).
 * Returns { read(), stop() }. It only listens; the page's own console is never replaced.
 */
export function watchConsole(win) {
	const seen = [];
	let missed = 0;
	const keep = (record) => {
		if (seen.length < MOST_SEEN) seen.push({ ...record, at: Math.round(now(win)) });
		else missed += 1;
	};
	const onError = (event) => {
		const target = event.target;
		if (target && target !== win && target.nodeType === 1) {
			keep({ level: 'error', kind: 'load', what: target.localName, src: pathOf(target.currentSrc || target.src || target.href) });
		} else {
			keep({ level: 'error', kind: 'error', text: messageOf(event.error || event.message), src: event.filename ? `${pathOf(event.filename)}:${event.lineno}` : null });
		}
	};
	const onRefused = (event) => keep({ level: 'error', kind: 'rejection', text: messageOf(event.reason) });
	win.addEventListener('error', onError, true);
	win.addEventListener('unhandledrejection', onRefused);
	let observer = null;
	if (typeof win.ReportingObserver === 'function') {
		observer = new win.ReportingObserver((reports) => {
			for (const report of reports) keep(reportRecord(report));
		}, { buffered: true });
		observer.observe();
	}
	return {
		read: () => (missed > 0 ? [...seen, { level: 'warn', kind: 'missed', count: missed }] : seen.slice()),
		stop() {
			win.removeEventListener('error', onError, true);
			win.removeEventListener('unhandledrejection', onRefused);
			if (observer) observer.disconnect();
		},
	};
}

/** One report as text: `source` from lifecycle.js, `extra` from the caller (see the header). */
export function buildReport(source, extra = {}) {
	const started = now(source.win);
	const given = extra && typeof extra === 'object' ? extra : {};
	const problems = [];
	const attempt = (part, run, fallback) => {
		try {
			return run();
		} catch (error) {
			problems.push({ code: 'failed:report', severity: 'warn', data: { part, message: messageOf(error) } });
			return fallback;
		}
	};
	const text = source.roots ? source.roots.text : null;
	const entered = Boolean(source.facts && source.facts.entered);
	const measured = source.measured || null;
	const view = { win: source.win, doc: source.doc, text, options: source.options, log: source.log, nameOf: source.nameOf, textPt: 0 };
	view.textPt = attempt('type', () => (text && typeof source.win.getComputedStyle === 'function' ? typePt(text, text.parentElement, source.win) : 0), 0);
	const read = source.log.read();
	const blocks = attempt('blocks', () => blockList(measured, text), []);
	const indexOf = indexer(blocks, text);
	// Laid out for paper: only while the edition is on. Off, a look at the page would read the screen's layout.
	const laidOut = entered && typeof source.win.getComputedStyle === 'function';
	const found = laidOut && text ? attempt('inspect', () => inspect(view), []) : attempt('slow', () => slowSteps(read.steps, read.run), []);
	const flags = Array.isArray(given.flags) ? given.flags : [];
	const exact = attempt('exact sheets', () => exactSheets(source, [...read.issues, ...found], blocks, indexOf, text), new Map());
	const report = {
		env: attempt('env', () => envRecord(source, measured), null),
		page: attempt('page', () => pageRecord(source), null),
		options: attempt('options', () => optionsRecord(source), null),
		note: typeof given.note === 'string' && given.note.trim() !== '' ? { text: given.note.trim() } : null,
		flags: attempt('flags', () => flagRecords(flags, blocks, indexOf, source.nameOf), []),
		issues: attempt('issues', () => issueRecords(read.issues, found, blocks, indexOf, exact), []),
		steps: attempt('steps', () => stepRecords(read.steps, source.facts), []),
		forms: attempt('forms', () => formRecords(read.forms, indexOf), []),
		sheets: attempt('sheets', () => sheetRecords(measured), []),
		blocks: attempt('block records', () => blockRecords(blocks, view, formsByBlock(read.forms, indexOf), !given.noText, laidOut), []),
		styles: laidOut ? attempt('styles', () => styleRecords(flags, [...read.issues, ...found], view, indexOf, source.roots && source.roots.article), []) : [],
		console: attempt('console', () => [...(source.console || []), ...failedLoads(source.win)], []),
	};
	report.issues.push(...problems.map((entry) => issueRecord(entry, blocks, indexOf)));
	const comments = entered ? [] : [MEASURE_COMMENTS[measured ? 'last' : 'none']];
	return formatReport(report, { text: !given.noText, ms: tenths(now(source.win) - started), comments });
}
