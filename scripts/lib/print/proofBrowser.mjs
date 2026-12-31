/**
 * scripts/lib/print/proofBrowser.mjs: one print of one page, in a fresh browser context of one shared Chrome, so
 * no storage is left by the print before. It loads the page with the reader's colour mode stored, waits until it
 * is settled, and drives the edition through its handle, `window.__pe`: ready() when the handle has it, enter
 * with the print's options, the wait for what they ask for (settlePage), count, Chrome's print to PDF, the
 * measures in print media, the page set up again the way the options step sets it up (enter with { studio: true },
 * count; unless the run says --no-studio-path), exit, and a second round on and off. The prototype's handle and the
 * engine's both work: the prototype's enter returns a promise and its handle has no ready() and no report(); the
 * engine's enter is synchronous. It reads, and judges nothing: proofJudge.mjs does that.
 *
 * None of that opens the dialog a reader prints from. printWithDialog does: in a tab of its own it prints the page as
 * it stands, clicks the print icon, and prints once more with the options step open. What a browser puts into a PDF
 * beside the ink depends on what stands open over the page: behind a modal dialog a page gets no bookmarks and no
 * tags.
 *
 * Functions handed to the page (storeTheme, hydrated, settlePage, pageState and the rest) run there, as text, so
 * they use only their arguments and the page's globals. The ones a print needs whatever it is for are exported,
 * with readArticle and refuseOutside: shared:print-pdfs drives the handle with them in the same order.
 *
 * Chrome starts with shared:compare's flags, less the one that maps a few hosts to nowhere: a reader online
 * reaches a video's poster frame, so the proof does too. --offline refuses every request that leaves the machine, and
 * starts Chrome with one host to reach, for what is no request of a tab's (chromeArgs).
 * With --scale it also starts at that display scale, and layoutScale reads back the scale it lays pages out at.
 *
 * HOW TO CHANGE IT
 *   The edition's own names the proof reads (its contents list, its added nodes, the prototype's late pieces):
 *   EDITION. Which text is the article's: CONTROL_TEXT, TOOL_TEXT, WAITING_FRAME, GRID. What may not be wider
 *   than the sheet: WIDE_PIECES. Which page of an embedded PDF a text node is on: DOC_PAGE. The print icon:
 *   PRINT_ICON; when the options step is open and at rest: optionsAtRest. The switches Chrome starts with:
 *   chromeArgs. Which marks of the engine's say a sheet cuts a box: CUT_BOX. Limits and sizes: proofSettings.mjs.
 */

import { MARKS } from '../../../lib/print/measure/marks.js';
import { BROWSER_START_TIMEOUT_MS, CHROME_ARGS, RESOLVER_SWITCH, onlyHostSwitches } from '../compareSettings.mjs';
import {
  HAIRLINE_PX, LIMITS_MS, MIN_TEXT_CHARS, PAPERS, PDF_MARGIN_IN, PICTURE_WAIT_MS, PX_PER_IN, READER_THEME, ROUND_PAUSE_MS,
  VIEWPORT, sheetMargins,
} from './proofSettings.mjs';
import { StepError, withLimit } from './proofSafety.mjs';

/** Chrome's own switch for the scale it lays every page out at. */
const SCALE_SWITCH = '--force-device-scale-factor=';

/** Requests that never leave the machine, whatever their address. */
const LOCAL_PROTOCOLS = ['data:', 'blob:', 'about:'];

/** The element whose text is the article: the prototype names it (window.__peRoot); otherwise each kind's own. */
const ROOT_SELECTOR = 'article .theme-doc-markdown, html.blog-post-page article > .markdown, html.mdx-page article';

/** The print icon on a page's title line: the class components/PrintEdition/PrintButton.jsx gives its button. */
const PRINT_ICON = '.pe-print-btn';

/**
 * The edition's names, as the prototype gives them and the engine keeps them: its contents list (an entry links to
 * its heading's id and shows the sheet number), what it adds (data-pe-gen) and leaves out of paper (data-pe-skip),
 * the unit that holds a piece on a landscape sheet of its own (measure/landscape.js),
 * and the pieces the prototype adds to the article a moment after the page loads, which the restore leaves out
 * of the comparison (the engine's are part of the page from the start, so leaving them out changes nothing).
 */
const EDITION = Object.freeze({
  contentsLink: '.pe-toc li a',
  contentsSheet: '.pe-toc-page',
  added: '[data-pe-gen]',
  skipped: '[data-pe-skip]',
  landscape: '.pe-land',
  attributePrefix: 'data-pe',
  late: Object.freeze({ nodes: `${PRINT_ICON}, .pe-toc-slot, .pe-footer-slot`, classes: ['pe-title-row', 'pe-crumbs-row'] }),
});

/** Text that is a control or is not compared as words (maths, the edition's own): never looked for on paper. */
const CONTROL_TEXT = [
  'style', 'script', '.katex', EDITION.added, '.hash-link', '[class*="buttonGroup"]', 'ul[role="tablist"]', 'button',
  '[role="button"]', 'label[class*="MuiFormControlLabel"]', 'select', '[class*="indexTools_"]', '.data-footnote-backref',
  'object', '[class*="feedback_"]', 'giscus-widget',
].join(', ');

/**
 * The code editor's and the PDF viewer's controls. Their code and the document's words count; these do not. Among them
 * is the cover that says an editor is still loading: a page can count as loaded with its editors on their way.
 */
const TOOL_TEXT = [
  'section[data-ce-mode] [class*="toolbar_"]', 'section[data-ce-mode] [class*="cover_"]', 'section[data-ce-mode] [class*="visuallyHidden_"]',
  'section[data-ce-mode] [class*="output_"] p[class*="hint_"]', 'section[data-ce-mode] .monaco-editor',
  '.rpv-core__viewer [class*="rpv-default-layout__toolbar"]', '.rpv-core__viewer [class*="rpv-default-layout__sidebar"]',
  '.rpv-core__viewer .rpv-core__annotation-layer',
].join(', ');

/** An editor that has not loaded: the frame the server drew. Its code counts; the rest of the frame is controls. */
const WAITING_FRAME = Object.freeze({ frame: 'div[class*="frame_"]', code: 'pre[class*="waitingCode_"], pre[class*="printOnly_"]' });

/** One page of an embedded PDF in the viewer (react-pdf-viewer): its test id ends in the page's index from 0. */
const DOC_PAGE = '[data-testid^="core__page-layer-"]';

/** A data grid: its heading cells and cells are text, its tool bar and paging line are controls. */
const GRID = Object.freeze({ root: '[class*="DataGrid-root"]', cells: '[role="columnheader"], [role="gridcell"]' });

/** What is measured against the text area's right side. A display formula is read by its inner pieces. */
const WIDE_PIECES = 'table, .katex-display .katex-html > .base, :not(.katex-display) > .katex, img, svg, pre, canvas, iframe, video, [class*="pe-"]';

/** At most this many pieces wider than the sheet are named per print. */
const WIDE_NAMED = 8;

/** The engine's mark on a box that a sheet cuts, whose value is the frame's look, and what it draws the frame with. */
const CUT_BOX = Object.freeze({ mark: MARKS.boxed, properties: Object.freeze([MARKS.boxProperty, MARKS.boxWidth]) });

/**
 * The switches the proof's Chrome starts with: shared:compare's, less the resolver's, which would stop a reader's own
 * requests. At a scale of 1, a headless Chrome's own, none is added for it. With --offline `onlyHost` is the one host
 * the browser may reach: refuseOutside refuses each request of a tab, and a connection a page opens ahead of one
 * (a preconnect, a frame), a web socket, WebRTC and what the browser itself asks a proxy for are none.
 */
export function chromeArgs(scale = 1, onlyHost = null) {
  const args = CHROME_ARGS.filter((arg) => !arg.startsWith(RESOLVER_SWITCH));
  return [...args, ...(scale === 1 ? [] : [`${SCALE_SWITCH}${scale}`]), ...(onlyHost === null ? [] : onlyHostSwitches(onlyHost))];
}

/**
 * Starts the proof's one Chrome, at the display scale `scale`: headless, over a pipe, with no signal handling of its
 * own. With `offline` it reaches the host of `origin` alone.
 */
export function launchBrowser(puppeteer, executablePath, { scale = 1, offline = false, origin } = {}) {
  return puppeteer.launch({
    executablePath,
    headless: true,
    pipe: true,
    args: chromeArgs(scale, offline ? new URL(origin).hostname : null),
    timeout: BROWSER_START_TIMEOUT_MS,
    protocolTimeout: LIMITS_MS.pdf + LIMITS_MS.load,
    handleSIGINT: false,
    handleSIGTERM: false,
    handleSIGHUP: false,
  });
}

/** Runs in a blank page: the width, in px, that a border of `px` is laid out with. */
export function usedBorder(px) {
  const box = document.createElement('div');
  box.style.borderTop = `${px}px solid`;
  document.documentElement.append(box);
  const width = Number.parseFloat(getComputedStyle(box).borderTopWidth);
  box.remove();
  return width;
}

/**
 * The display scale `browser` lays pages out at, read from a layout, on a blank page in a tab set up as a print's is.
 * window.devicePixelRatio cannot say it: that is VIEWPORT's, which every tab of the proof emulates.
 */
export async function layoutScale(browser) {
  const context = await browser.createBrowserContext();
  try {
    const tab = await context.newPage();
    await tab.setViewport(VIEWPORT);
    return 1 / await tab.evaluate(usedBorder, HAIRLINE_PX);
  } finally {
    await context.close().catch(() => {});
  }
}

/** Runs in the page before its scripts: the reader's stored colour mode. */
export function storeTheme(theme) {
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // storage refused: the page keeps its own default
  }
}

/** Runs in the page before its scripts, in the tab that opens the options step: no script there can ask for a print. */
export function neverPrint() {
  window.print = () => {};
}

export function hydrated() {
  return Boolean(window.__pe) && document.documentElement.getAttribute('data-has-hydrated') === 'true';
}

/**
 * Whether the options step is open and at rest, by the marks Studio.jsx and Panel.jsx (components/PrintEdition/Studio)
 * give it: the edition is on (html has data-pe); dialog.pe-studio is open and no longer data-busy, which it is until
 * its first preview shows; its count line, .pe-s-est, is not data-pending, which it is while a count is due.
 */
export function optionsAtRest() {
  return document.querySelector('html[data-pe] dialog.pe-studio[open]:not([data-busy]) .pe-s-est:not([data-pending])') !== null;
}

/**
 * What the edition's options ask for made (an embedded document's pages: the engine's faces() waits for it and dresses
 * the page with it; nothing to wait for outside the edition), fonts loaded, pictures loaded or given up on, two frames
 * drawn.
 */
export async function settlePage(pictureWaitMs) {
  if (window.__pe && typeof window.__pe.faces === 'function') await window.__pe.faces();
  await document.fonts.ready;
  const pending = Array.from(document.images).filter((img) => !img.complete);
  await Promise.all(pending.map((img) => new Promise((done) => {
    img.addEventListener('load', done, { once: true });
    img.addEventListener('error', done, { once: true });
    setTimeout(done, pictureWaitMs);
  })));
  await new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
}

function pause(ms) {
  return new Promise((done) => { requestAnimationFrame(() => setTimeout(done, ms)); });
}

/** What the handle offers. `kind` is its kind(), the answer to "is this an article": null for a page with none. */
export function handleFacts() {
  const pe = window.__pe;
  const hasKind = typeof pe.kind === 'function';
  return {
    version: typeof pe.version === 'string' ? pe.version : null,
    hasKind,
    kind: hasKind ? pe.kind() || null : null,
    ready: typeof pe.ready === 'function',
    report: typeof pe.report === 'function',
  };
}

/** The page as the reader has it: what leaving the edition must give back. */
function pageState({ rootSelector, edition }) {
  const html = document.documentElement;
  const root = (window.__peRoot && window.__peRoot()) || document.querySelector(rootSelector);
  const hash = (text) => {
    let value = 0;
    for (let index = 0; index < text.length; index += 1) value = (value * 31 + text.charCodeAt(index)) | 0;
    return value;
  };
  let stored = null;
  try {
    stored = localStorage.getItem('theme');
  } catch {
    // storage refused
  }
  const article = document.querySelector('article');
  let markup = '';
  if (article) {
    const copy = article.cloneNode(true);
    copy.querySelectorAll(edition.late.nodes).forEach((node) => node.remove());
    for (const name of edition.late.classes) {
      copy.querySelectorAll(`.${name}`).forEach((node) => {
        node.classList.remove(name);
        if (!node.getAttribute('class')) node.removeAttribute('class');
      });
    }
    markup = copy.outerHTML;
  }
  const focus = document.activeElement;
  const shown = (element) => element.getClientRects().length > 0;
  return {
    theme: html.getAttribute('data-theme'),
    themeChoice: html.getAttribute('data-theme-choice'),
    storedTheme: stored,
    root: html.getAttributeNames().sort().map((name) => `${name}=${html.getAttribute(name)}`).join(' '),
    title: document.title,
    focus: focus ? `${focus.tagName.toLowerCase()}${focus.id ? `#${focus.id}` : ''}` : null,
    scroll: [Math.round(window.scrollX), Math.round(window.scrollY)],
    detailsOpen: root ? Array.from(root.querySelectorAll('details')).filter((details) => details.open).length : 0,
    tabPanelsShown: root ? Array.from(root.querySelectorAll('[role="tabpanel"]')).filter(shown).length : 0,
    articleLength: markup.length,
    articleHash: hash(markup),
    leftoverNodes: document.querySelectorAll(edition.added).length,
    leftoverAttributes: Array.from(document.querySelectorAll('*'))
      .filter((element) => element.getAttributeNames().some((name) => name.startsWith(edition.attributePrefix))).length,
  };
}

/**
 * The article's own text, node by node, before the edition adds anything: what must reach paper. Each node says
 * whether the reader sees it on screen: a closed detail's text or an inactive tab's is there but not shown; a
 * node of an embedded PDF's viewer says which page it is on (docPage, from 0).
 */
function articleText({ rootSelector, controls, tools, waiting, grid, docPage, minChars }) {
  const root = (window.__peRoot && window.__peRoot()) || document.querySelector(rootSelector);
  if (!root) return [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const parent = node.parentElement;
    if (!parent || parent.closest(controls) || parent.closest(tools)) continue;
    const frame = parent.closest(waiting.frame);
    if (frame && frame.querySelector(waiting.code) && !parent.closest(waiting.code)) continue;
    // A box fixed to the window is screen furniture the edition leaves out: its words are not missing from paper.
    let fixed = false;
    for (let element = parent; element && element !== root && !fixed; element = element.parentElement) {
      fixed = getComputedStyle(element).position === 'fixed';
    }
    if (fixed) continue;
    if (parent.closest(grid.root) && !parent.closest(grid.cells)) continue;
    const text = node.nodeValue.replace(/\s+/g, '');
    if (text.length < minChars) continue;
    const layer = parent.closest(docPage);
    const page = layer ? Number((layer.getAttribute('data-testid') || '').split('-').pop()) : NaN;
    nodes.push({ text, shown: parent.checkVisibility({ visibilityProperty: true }), ...(Number.isInteger(page) ? { docPage: page } : {}) });
  }
  return nodes;
}

/** The print's options: the preset's patch from the handle, then --options, then the axes. */
export function editionOptions({ preset, extra, axes }) {
  const presets = window.__pe.PRESETS || {};
  if (preset !== null && !Object.prototype.hasOwnProperty.call(presets, preset)) {
    return { error: `the handle lists no preset ${preset} (it lists ${Object.keys(presets).join(', ') || 'none'})` };
  }
  return { options: { ...(preset === null ? {} : presets[preset]), ...extra, ...axes } };
}

/**
 * Enters the edition for paper. `false` is the prototype's "not the studio"; the engine reads it as no studio.
 * Returns what the engine's enter says of itself, { entered, reason, error, preset, options }, the options being
 * the ones in use after the site's defaults; the prototype's says nothing, so null.
 */
export async function enterEdition(options) {
  const said = await window.__pe.enter(options, false);
  if (said === null || typeof said !== 'object') return null;
  const { entered, reason, error, preset, options: inUse } = said;
  return JSON.parse(JSON.stringify({ entered, reason, error: error === null || error === undefined ? null : String(error), preset, options: inUse }));
}

/** The edition's count, without any element it may carry. */
export function countEdition() {
  const count = window.__pe.count();
  return JSON.parse(JSON.stringify(count ?? null, (key, value) => (value instanceof Node ? undefined : value)));
}

/** The contents list as the page printed it: each entry's heading id and the sheet number it shows. */
function contentsEntries({ link, sheet }) {
  return Array.from(document.querySelectorAll(link)).map((anchor) => {
    const target = (anchor.getAttribute('href') || '').slice(1);
    let id = target;
    try {
      id = decodeURIComponent(target);
    } catch {
      // not percent-encoded: the id as written
    }
    return { id, page: (anchor.querySelector(sheet) || {}).textContent || '' };
  });
}

/**
 * The boxes a sheet cuts, whose frame the engine draws as a picture there (CUT_BOX): { cut, frames }, how many there
 * are and one number made of all their frames, every length in them to a tenth of a px. Two prints with the same
 * number cut the same boxes at the same places. Neither number is right or wrong alone: --against compares them.
 */
export function cutBoxes({ mark, properties }) {
  const boxes = Array.from(document.querySelectorAll(`[${mark}]`));
  const frames = boxes.map((box) => [box.getAttribute(mark), ...properties.map((name) => box.style.getPropertyValue(name))].join('|')).join('~')
    .replace(/-?\d+\.\d+/g, (length) => String(Math.round(Number(length) * 10) / 10));
  let sum = 7;
  for (let index = 0; index < frames.length; index += 1) sum = (sum * 31 + frames.charCodeAt(index)) % 1_000_000_007;
  return { cut: boxes.length, frames: sum };
}

/** In print media at the sheet's text width: what reaches past the text area, and how far Chrome would shrink. */
function printMeasures({ rootSelector, pieces, skipped, landscape, named }) {
  const root = (window.__peRoot && window.__peRoot()) || document.querySelector(rootSelector);
  // A piece on a landscape sheet of its own is laid out for that sheet, wider than this window: the PDF's own
  // sizes judge it, and this reading leaves it out.
  const units = Array.from(document.querySelectorAll(landscape)).filter((unit) => !unit.hidden);
  for (const unit of units) unit.hidden = true;
  const shrink = document.documentElement.scrollWidth / window.innerWidth;
  for (const unit of units) unit.hidden = false;
  if (!root) return { wide: [], shrink };
  const limit = root.getBoundingClientRect().right + 1;
  const wide = [];
  for (const element of root.querySelectorAll(pieces)) {
    if (!element.getClientRects().length || element.closest(skipped) || element.closest(landscape)) continue;
    const box = element.getBoundingClientRect();
    if (box.right > limit && box.width > 4) {
      const cls = String(element.className.baseVal ?? element.className).split(' ')[0];
      wide.push({ what: `${element.tagName.toLowerCase()}.${cls}`, overBy: Math.round(box.right - limit), width: Math.round(box.width) });
    }
  }
  return { wide: wide.sort((a, b) => b.overBy - a.overBy).slice(0, named), shrink };
}

export function exitEdition() {
  window.__pe.exit();
}

/**
 * Enters again the way the options step does, { studio: true }, while the edition is on: the engine takes its
 * own stay down first. Returns { entered, reason } as the engine says it, or null from a handle that says nothing.
 */
async function enterStudio(options) {
  const said = await window.__pe.enter(options, { studio: true });
  if (said === null || typeof said !== 'object') return null;
  return { entered: said.entered !== false, reason: said.reason === null || said.reason === undefined ? null : String(said.reason) };
}

/** The engine's report text alone, or null when the handle writes none or fails to. */
function reportText() {
  const pe = window.__pe;
  if (typeof pe.report !== 'function') return null;
  try {
    return String(pe.report());
  } catch {
    return null;
  }
}

/**
 * The page set up again with the print's options the way the options step sets it up, settled and counted as the
 * print's own run was: { count, report }, or { error } when the engine would not enter.
 */
async function studioRun(tab, options) {
  const said = await tab.evaluate(enterStudio, options);
  if (said !== null && !said.entered) return { error: `the edition did not enter with { studio: true }: ${said.reason ?? 'no reason given'}` };
  await tab.evaluate(settlePage, PICTURE_WAIT_MS);
  const count = await tab.evaluate(countEdition);
  return { count, report: await tab.evaluate(reportText) };
}

/** On and off again with nothing between, as the second round of the restore. */
async function roundTrip(options) {
  await window.__pe.enter(options, false);
  window.__pe.exit();
}

/** The engine's report, when its handle writes one, and its facts as counts only: no text of the page. */
function engineFacts() {
  const pe = window.__pe;
  const counts = (value, depth) => {
    if (typeof value === 'number' || typeof value === 'boolean') return value;
    if (Array.isArray(value)) return value.length;
    if (value && typeof value === 'object' && depth < 2 && !(value instanceof Node)) {
      const out = {};
      for (const [key, item] of Object.entries(value)) {
        const counted = counts(item, depth + 1);
        if (counted !== undefined) out[key] = counted;
      }
      return out;
    }
    return undefined;
  };
  const failure = (error) => String((error && error.message) || error);
  let report = null;
  let reportError = null;
  if (typeof pe.report === 'function') {
    try {
      report = String(pe.report());
    } catch (error) {
      reportError = failure(error);
    }
  }
  let facts = null;
  try {
    facts = counts(typeof pe.facts === 'function' ? pe.facts() : pe.facts, 0) ?? null;
  } catch (error) {
    facts = { error: failure(error) };
  }
  return { report, reportError, facts };
}

/** Refuses every request that leaves the machine, and counts them by host. */
export async function refuseOutside(tab, origin, refused) {
  const { hostname } = new URL(origin);
  await tab.setRequestInterception(true);
  tab.on('request', (request) => {
    let target;
    try {
      target = new URL(request.url());
    } catch {
      request.abort().catch(() => {});
      return;
    }
    if (LOCAL_PROTOCOLS.includes(target.protocol) || target.hostname === hostname) {
      request.continue().catch(() => {});
      return;
    }
    refused[target.hostname] = (refused[target.hostname] ?? 0) + 1;
    request.abort().catch(() => {});
  });
}

/**
 * The runner of one print's steps: each under its limit, a failure turned into a StepError that names the step,
 * its time added to `ms`, and `beat` told when it ends.
 */
export function stepper({ ms, beat, page }) {
  return async (name, limit, work) => {
    const begun = performance.now();
    try {
      return await withLimit(work(), limit, name);
    } catch (error) {
      throw error instanceof StepError ? error : new StepError(name, error.message);
    } finally {
      ms[name] = (ms[name] ?? 0) + Math.round(performance.now() - begun);
      beat(`${page} ${name}`);
    }
  };
}

/** Loads a page until the network is all but quiet. An answer of 400 or more fails the load. */
export async function loadPage(tab, url) {
  const response = await tab.goto(url, { waitUntil: 'networkidle2', timeout: LIMITS_MS.load });
  if (response !== null && response.status() >= 400) throw new StepError('load', `the page answered ${response.status()}`);
}

/** The article's own text nodes in a loaded tab, read before the edition is entered: what coverage() weighs. */
export function readArticle(tab) {
  return tab.evaluate(articleText, {
    rootSelector: ROOT_SELECTOR, controls: CONTROL_TEXT, tools: TOOL_TEXT, waiting: WAITING_FRAME, grid: GRID, docPage: DOC_PAGE, minChars: MIN_TEXT_CHARS,
  });
}

/**
 * The sheet's text width in CSS px, for a paper and the print's sheet margins (sheetMargins): the window the
 * print-media measures are taken in.
 */
export function textWidthPx(paper, margins) {
  return Math.round((PAPERS[paper].widthIn - 2 * margins.side) * PX_PER_IN);
}

/** The arguments of Chrome's print to PDF for one print. `pin` on: the page's own CSS size wins. */
export function pdfSettings({ paper, pin, file }) {
  const margin = `${PDF_MARGIN_IN}in`;
  return {
    path: file,
    width: `${PAPERS[paper].widthIn}in`,
    height: `${PAPERS[paper].heightIn}in`,
    margin: { top: margin, right: margin, bottom: margin, left: margin },
    printBackground: false,
    displayHeaderFooter: true,
    outline: true,
    tagged: true,
    preferCSSPageSize: pin === 'on',
    timeout: LIMITS_MS.pdf,
  };
}

/**
 * One print: loads `job.page` from `origin` and returns what it read, { status, ... }. status 'not-printable' when
 * the handle calls the page no article; 'printed' with the options in use (the engine's enter gives them, after the
 * site's defaults; with the prototype's handle, the ones the print asked for), the page's states, text, count,
 * contents, the boxes a sheet cuts, measures, the engine's facts, the docs option in use, the options step's way
 * (`studio`: { count, report } or { error }; null with `studioPath` false) and the PDF's bytes. A failed step throws a
 * StepError that names it. `beat` is told of each step.
 */
export async function printOne({ browser, origin, job, file, offline, beat, studioPath = true }) {
  const started = performance.now();
  const ms = {};
  const refused = {};
  const context = await browser.createBrowserContext();
  try {
    const tab = await context.newPage();
    const step = stepper({ ms, beat, page: job.page });
    const settle = () => step('settle', LIMITS_MS.settle, () => tab.evaluate(settlePage, PICTURE_WAIT_MS));
    await tab.setViewport(VIEWPORT);
    if (offline) await refuseOutside(tab, origin, refused);
    await tab.evaluateOnNewDocument(storeTheme, READER_THEME);
    await step('load', LIMITS_MS.load, () => loadPage(tab, `${origin}${job.page}`));
    await step('handle', LIMITS_MS.handle, () => tab.waitForFunction(hydrated, { timeout: LIMITS_MS.handle }));
    await settle();
    const handle = await tab.evaluate(handleFacts);
    if (handle.hasKind && handle.kind === null) return { status: 'not-printable', handle, ms, refused };
    if (handle.ready) await step('ready', LIMITS_MS.ready, () => tab.evaluate(() => window.__pe.ready()));
    const looks = { rootSelector: ROOT_SELECTOR, edition: EDITION };
    const before = await tab.evaluate(pageState, looks);
    const nodes = await readArticle(tab);
    const chosen = await tab.evaluate(editionOptions, { preset: job.variant.preset, extra: job.variant.options, axes: { tone: job.tone, paper: job.paper, pin: job.pin } });
    if (chosen.error) throw new StepError('options', chosen.error);
    const entered = await step('enter', LIMITS_MS.enter, () => tab.evaluate(enterEdition, chosen.options));
    const inUse = entered?.options ?? chosen.options;
    const docs = entered?.options?.docs ?? chosen.options.docs ?? null;
    await settle();
    const count = await step('count', LIMITS_MS.count, () => tab.evaluate(countEdition));
    const entries = await tab.evaluate(contentsEntries, { link: EDITION.contentsLink, sheet: EDITION.contentsSheet });
    const boxes = await tab.evaluate(cutBoxes, CUT_BOX);
    const bytes = await step('pdf', LIMITS_MS.pdf, () => tab.pdf(pdfSettings({ paper: job.paper, pin: job.pin, file })));
    const measures = await step('measure', LIMITS_MS.measure, async () => {
      await tab.emulateMediaType('print');
      await tab.setViewport({ ...VIEWPORT, width: textWidthPx(job.paper, sheetMargins(inUse)), height: 1000 });
      await tab.evaluate(settlePage, PICTURE_WAIT_MS);
      const found = await tab.evaluate(printMeasures, { rootSelector: ROOT_SELECTOR, pieces: WIDE_PIECES, skipped: EDITION.skipped, landscape: EDITION.landscape, named: WIDE_NAMED });
      await tab.emulateMediaType('screen');
      await tab.setViewport(VIEWPORT);
      await tab.evaluate(settlePage, PICTURE_WAIT_MS);
      return found;
    });
    // The print's own run is in the report only while the edition is on: an exit starts the log anew.
    const engineOn = await tab.evaluate(engineFacts);
    // The options step's way in, with the same options, before the exit: it must break the page as the print did.
    const studio = studioPath ? await step('studio', LIMITS_MS.enter + LIMITS_MS.count, () => studioRun(tab, chosen.options)) : null;
    await step('exit', LIMITS_MS.exit, () => tab.evaluate(exitEdition));
    await settle();
    const after = await tab.evaluate(pageState, looks);
    const round = await step('round', LIMITS_MS.enter + LIMITS_MS.exit, async () => {
      await tab.evaluate(pause, ROUND_PAUSE_MS);
      const roundBefore = await tab.evaluate(pageState, looks);
      await tab.evaluate(roundTrip, chosen.options);
      await tab.evaluate(pause, ROUND_PAUSE_MS);
      return { roundBefore, roundAfter: await tab.evaluate(pageState, looks) };
    });
    const engineOff = await tab.evaluate(engineFacts);
    const engine = {
      report: engineOn.report ?? engineOff.report,
      reportError: engineOn.reportError ?? engineOff.reportError,
      facts: engineOn.facts ?? engineOff.facts,
      reportAfter: engineOff.report,
    };
    ms.browser = Math.round(performance.now() - started);
    return { status: 'printed', handle, options: inUse, docs, before, after, ...round, nodes, count, entries, boxes, bytes, measures, engine, studio, refused, ms };
  } finally {
    await context.close().catch(() => {});
  }
}

/**
 * The two prints of the dialog check, of `job.page` in a tab set up as printOne sets its own up, both with the
 * choices a reader starts with: `bare`, with no dialog open (the edition comes on as Chrome begins to print, and goes
 * after it), and `dialog`, from the options step, opened by a click on the print icon and left at rest. The paper is
 * one of those choices, so with the pin on both PDFs have its size, whatever `job.paper` says. Returns the bytes of
 * both, { bare, dialog }, and writes no file. A failed step throws a StepError that names it. `beat` is told of each
 * step.
 */
export async function printWithDialog({ browser, origin, job, offline, beat }) {
  const context = await browser.createBrowserContext();
  try {
    const tab = await context.newPage();
    const step = stepper({ ms: {}, beat, page: `${job.page} (dialog check)` });
    const iconShows = (name, limit) => step(name, limit, () => tab.waitForSelector(PRINT_ICON, { visible: true, timeout: limit }));
    const pdf = (name) => step(name, LIMITS_MS.pdf, () => tab.pdf(pdfSettings({ paper: job.paper, pin: job.pin })));
    await tab.setViewport(VIEWPORT);
    if (offline) await refuseOutside(tab, origin, {});
    await tab.evaluateOnNewDocument(neverPrint);
    await tab.evaluateOnNewDocument(storeTheme, READER_THEME);
    await step('load', LIMITS_MS.load, () => loadPage(tab, `${origin}${job.page}`));
    await step('handle', LIMITS_MS.handle, () => tab.waitForFunction(hydrated, { timeout: LIMITS_MS.handle }));
    await step('settle', LIMITS_MS.settle, () => tab.evaluate(settlePage, PICTURE_WAIT_MS));
    await step('ready', LIMITS_MS.ready, () => tab.evaluate(() => window.__pe.ready()));
    // The edition on once, and off: a face with a file of its own that no screen used is asked for now. The options
    // step waits for it, and a print with no dialog open cannot (lib/print/faces.js): laid out in the stand-in, its
    // sheets could be more or fewer, and that is not what is checked here.
    await step('faces', LIMITS_MS.enter + LIMITS_MS.settle, async () => {
      await tab.evaluate(enterEdition, null);
      await tab.evaluate(settlePage, PICTURE_WAIT_MS);
      await tab.evaluate(exitEdition);
    });
    await iconShows('icon', LIMITS_MS.handle);
    const bare = await pdf('pdf');
    // The icon is hidden while the edition is on: back in sight, the page is the reader's again.
    await iconShows('exit', LIMITS_MS.exit);
    const opening = LIMITS_MS.enter + LIMITS_MS.count;
    await step('options step', opening, async () => {
      await tab.click(PRINT_ICON);
      await tab.waitForFunction(optionsAtRest, { timeout: opening });
    });
    return { bare, dialog: await pdf('pdf from the options step') };
  } finally {
    await context.close().catch(() => {});
  }
}
