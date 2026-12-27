/**
 * scripts/lib/print/pdfsBrowser.mjs: one ready-made PDF of one page, in a fresh browser context of one shared
 * Chrome. It drives the edition's handle with the proof's own pieces (proofBrowser.mjs) in the proof's order:
 * the page loaded and settled, ready(), enter with the PDF's options, count, Chrome's print to PDF, exit. What
 * differs from a proof's print, and why:
 *   - the page is loaded light: a ready-made PDF is light, so the reader's stored mode is light from the start;
 *   - before enter, every link to this machine's server is pointed at the site's own address (publicLinks), so
 *     the PDF's links reach the site and the edition sees the site's own links as its own, never as outside ones;
 *     a link within the page becomes "#id", which Chrome makes a jump inside the PDF;
 *   - Chrome draws no header or footer of its own (displayHeaderFooter false), so neither the local address nor
 *     the time of the run reaches paper; the edition's own head and foot are in its page margins;
 *   - nothing is written here: the bytes go back to be checked, and only a PDF that passes is written;
 *   - no measures in print media and no second round: the PDF is the product, the proof is the proof's.
 *
 * Functions handed to the page (publicLinks) run there, as text, so they use only their arguments and the
 * page's globals.
 *
 * HOW TO CHANGE IT
 *   The steps and their limits: printPdf, with the limits in proofSettings.mjs (shared with the proof). Which
 *   links are pointed at the site: publicLinks. Chrome's PDF settings: pdfSettings in proofBrowser.mjs, then
 *   PDF_SETTINGS here.
 */

import {
  countEdition, editionOptions, enterEdition, exitEdition, handleFacts, hydrated, loadPage, pdfSettings, readArticle,
  refuseOutside, settlePage, stepper, storeTheme,
} from './proofBrowser.mjs';
import { StepError } from './proofSafety.mjs';
import { LIMITS_MS, PICTURE_WAIT_MS, VIEWPORT } from './proofSettings.mjs';

/** What a ready-made PDF changes in the proof's PDF settings (pdfSettings): no header or footer of Chrome's. */
const PDF_SETTINGS = Object.freeze({ displayHeaderFooter: false, path: undefined });

/** A page path as a URL path: each part percent-encoded, as a build folder holds it decoded. */
export function urlPathOf(page) {
  return page.split('/').map(encodeURIComponent).join('/');
}

/**
 * Runs in the page: every link to this server points at the site's own address instead. A link within the page
 * becomes its "#id" alone. Returns how many links it changed.
 */
export function publicLinks({ publicOrigin }) {
  const here = new URL(window.location.href);
  let changed = 0;
  for (const link of document.querySelectorAll('a[href], area[href]')) {
    const written = link.getAttribute('href');
    let target;
    try {
      target = new URL(written, document.baseURI);
    } catch {
      continue;
    }
    if (target.origin !== here.origin) continue;
    const samePage = target.pathname === here.pathname && target.search === here.search;
    const wanted = samePage && target.hash !== '' ? target.hash : `${publicOrigin}${target.pathname}${target.search}${target.hash}`;
    if (wanted !== written) {
      link.setAttribute('href', wanted);
      changed += 1;
    }
  }
  return changed;
}

/**
 * One page's PDF: { status: 'printed', bytes, count, nodes, options, preset, version, links, refused, ms }.
 * `job` is { page, preset, options, tone, paper, pin }; `publicOrigin` the site's own address. A failed step
 * throws a StepError that names it; so does a page whose edition finds no article, since the site calls it
 * printable. `beat` is told of each step.
 */
export async function printPdf({ browser, origin, publicOrigin, job, offline, beat }) {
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
    await tab.evaluateOnNewDocument(storeTheme, job.tone);
    await step('load', LIMITS_MS.load, () => loadPage(tab, `${origin}${urlPathOf(job.page)}`));
    await step('handle', LIMITS_MS.handle, () => tab.waitForFunction(hydrated, { timeout: LIMITS_MS.handle }));
    await settle();
    const handle = await tab.evaluate(handleFacts);
    if (handle.hasKind && handle.kind === null) throw new StepError('handle', 'the edition finds no article on this page, which the site calls printable');
    if (handle.ready) await step('ready', LIMITS_MS.ready, () => tab.evaluate(() => window.__pe.ready()));
    const nodes = await readArticle(tab);
    const links = await tab.evaluate(publicLinks, { publicOrigin });
    const axes = { tone: job.tone, paper: job.paper, pin: job.pin };
    const chosen = await tab.evaluate(editionOptions, { preset: job.preset, extra: job.options, axes });
    if (chosen.error) throw new StepError('options', chosen.error);
    const said = await step('enter', LIMITS_MS.enter, () => tab.evaluate(enterEdition, chosen.options));
    if (said !== null && said.entered === false) {
      throw new StepError('enter', `the edition did not enter (${said.reason ?? 'no reason given'}${said.error ? `: ${said.error}` : ''})`);
    }
    await settle();
    const count = await step('count', LIMITS_MS.count, () => tab.evaluate(countEdition));
    const pin = said?.options?.pin ?? chosen.options.pin;
    const bytes = await step('pdf', LIMITS_MS.pdf, () => tab.pdf({ ...pdfSettings({ paper: job.paper, pin, file: undefined }), ...PDF_SETTINGS }));
    await step('exit', LIMITS_MS.exit, () => tab.evaluate(exitEdition));
    ms.browser = Math.round(performance.now() - started);
    return {
      status: 'printed', bytes: Buffer.from(bytes), count, nodes, options: said?.options ?? chosen.options, preset: said === null ? job.preset : said.preset ?? null,
      version: handle.version, links, refused, ms,
    };
  } finally {
    await context.close().catch(() => {});
  }
}
