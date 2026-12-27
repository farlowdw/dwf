/**
 * scripts/lib/print/pdfsSite.mjs: what `shared:print-pdfs` must know of a site before it prints anything. Its
 * config, loaded as Docusaurus loads it (loadSiteConfig from the site's own @docusaurus/core, which takes the mix
 * of import and require the sites write); the print plugin's options, from the plugins entry whose name resolves
 * to the plugin's own file, as the plugin finds itself; the plugin's `pdfs` option read into settings; and the
 * pages of a build that the site itself calls printable: each built page's facts (its kind, permalink, docs
 * plugin id, unlisted banner) as Docusaurus wrote them into the HTML, decided by rules.js's isPrintable with the
 * site's print lists, the same function the site's icon and the plugin's check use.
 *
 * The pdfs option: false (the default) makes nothing; true makes them with every default; an object sets any of
 * PDFS_DEFAULTS' keys. The tone is always light. Its rules are shared/lib/print/pdfs.js > readPdfs, the same
 * the print plugin applies when the site builds; pdfsSettings turns a problem into a refusal.
 *
 * HOW TO CHANGE IT
 *   What the pdfs option may set, and its defaults: shared/lib/print/pdfs.js. How a built page shows its
 *   facts: pageFacts. Which pages are printable is
 *   rules.js's, never this file's.
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isPrintable, readSettings } from '../../../components/PrintEdition/rules.js';
import { PDFS_DEFAULTS, PDF_TONE, readPdfs } from '../../../lib/print/pdfs.js';
import { EXIT, ScriptError } from '../exitCodes.mjs';
import { BUILD_ENTRY } from '../settings.mjs';
import { buildPages } from './proofPages.mjs';

/** Docusaurus's own loader of a site's config, from the site's @docusaurus/core. */
const CONFIG_LOADER = '@docusaurus/core/lib/server/config.js';

/** The print plugin's own file: a plugins entry whose name resolves to it is the plugin. */
const PLUGIN_FILE = fileURLToPath(new URL('../../../plugins/print/index.js', import.meta.url));

/** What the pdfs option may set, and the tone of every PDF: shared/lib/print/pdfs.js holds them. */
export { PDFS_DEFAULTS, PDF_TONE };

function refusal(message) {
  return new ScriptError(`${message} Nothing was printed.`, EXIT.REFUSED);
}

/**
 * The site's config as Docusaurus validates it, or a refusal with the loader's message. Loading runs the
 * config file, as a build does.
 */
export async function loadSiteConfig(root) {
  let loader;
  try {
    loader = createRequire(path.join(root, 'package.json'))(CONFIG_LOADER);
  } catch (error) {
    throw refusal(`The site's @docusaurus/core could not be loaded (${error.code ?? error.message}): run npm ci first.`);
  }
  try {
    const { siteConfig } = await loader.loadSiteConfig({ siteDir: root });
    return siteConfig;
  } catch (error) {
    throw refusal(`docusaurus.config.js did not load: ${error.message}`);
  }
}

/** The real file a plugin name resolves to from the site, or null. */
function realFileOf(resolve, name) {
  try {
    return fs.realpathSync(resolve(name));
  } catch {
    return null;
  }
}

/**
 * The print plugin's options as the site hands them over (printPlugin() passes a function), or null when the
 * site's plugins name no print plugin.
 */
export function printPluginOptions(plugins, root) {
  // Resolved from the site's folder, as Docusaurus resolves a plugin's name: './shared/plugins/print' or a path.
  const resolve = createRequire(path.join(root, 'package.json')).resolve;
  const plugin = realFileOf((name) => name, PLUGIN_FILE);
  for (const entry of plugins ?? []) {
    const [name, handed] = Array.isArray(entry) ? entry : [entry];
    if (typeof name === 'string' && plugin !== null && realFileOf(resolve, name) === plugin) {
      return typeof handed?.options === 'function' ? handed.options() ?? {} : {};
    }
  }
  return null;
}

/**
 * The pdfs option as settings: null when it is off, else { dir, paper, preset, options } with the defaults
 * filled in (shared/lib/print/pdfs.js > readPdfs). Anything it cannot be is a refusal that names the key.
 */
export function pdfsSettings(option) {
  const { settings, problem } = readPdfs(option);
  if (problem) throw refusal(problem);
  return settings;
}

/**
 * What a run takes from the config: the site's address, whether and how its pages print, and the settings
 * rules.js decides with. `plugin` is false when the site has no print plugin; `pdfs` is null when the option is
 * off.
 */
export function siteFacts(siteConfig, root) {
  const options = printPluginOptions(siteConfig.plugins, root);
  const customFields = siteConfig.customFields ?? {};
  return {
    url: siteConfig.url,
    origin: new URL(siteConfig.url).origin,
    baseUrl: siteConfig.baseUrl ?? '/',
    plugin: options !== null,
    pdfsOption: options?.pdfs ?? false,
    pdfs: pdfsSettings(options?.pdfs),
    rules: readSettings(customFields, options?.excludeDocsPlugins ?? []),
  };
}

/** Text with the entities React and Helmet write turned back into characters. */
function decodeEntities(text) {
  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'' };
  return text.replace(/&(#x[0-9a-f]+|#[0-9]+|amp|lt|gt|quot|apos);/gi, (whole, name) => {
    if (name[0] !== '#') return NAMED[name.toLowerCase()];
    const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

/** The decoded value of attribute `name` in the first tag that matches `tag`, or null. */
function attributeOf(html, tag, name) {
  const value = html.match(tag)?.[0].match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  return value === undefined ? null : decodeEntities(value);
}

/** A path as its build folder spells it: percent-decoding undone where it can be. */
function plainPath(address) {
  try {
    return decodeURI(address);
  } catch {
    return address;
  }
}

/**
 * The facts rules.js decides a built page by, as Docusaurus wrote them, or null for a page that is none of the
 * kinds that print. On <html>: docs-doc-id-<id> on a doc (docs-doc-page alone is on every docs route, the
 * generated category index too), blog-post-page on a post's own page, mdx-page on a Markdown page of the pages
 * plugin (a React page has no mark), plugin-id-<id> on every plugin's page. The permalink is the canonical
 * link's path, which the build wrote from the route; `page` stands in when a page has none.
 */
export function pageFacts(html, page) {
  const classes = (attributeOf(html, /<html\b[^>]*>/i, 'class') ?? '').split(/\s+/);
  const kind = classes.some((name) => name.startsWith('docs-doc-id-')) ? 'doc'
    : classes.includes('blog-post-page') ? 'post'
      : classes.includes('mdx-page') ? 'page' : null;
  if (kind === null) return null;
  const canonical = attributeOf(html, /<link\b[^>]*\brel="canonical"[^>]*>/i, 'href');
  return {
    kind,
    permalink: canonical === null ? page : plainPath(canonical.replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]*/i, '') || '/'),
    pluginId: classes.find((name) => name.startsWith('plugin-id-'))?.slice('plugin-id-'.length) ?? 'default',
    unlisted: /\bclass="[^"]*\btheme-unlisted-banner\b/.test(html),
    pageType: kind === 'page' ? 'mdx' : undefined,
  };
}

/** The built file of a page path: build/docs/a/index.html for /docs/a. */
export function htmlFileOf(build, page) {
  return path.join(build, ...page.split('/').filter(Boolean), BUILD_ENTRY);
}

/**
 * The pages of a build that print, sorted: { pages: [{ page, kind, permalink }], off, other }. `off` counts the
 * pages of a printing kind that the site's lists or settings switch off; `other` the pages of no printing kind.
 */
export function printablePages(build, rules) {
  const { printable: candidates, other } = buildPages(build);
  const pages = [];
  let off = 0;
  let notArticles = 0;
  for (const { page } of candidates) {
    const facts = pageFacts(fs.readFileSync(htmlFileOf(build, page), 'utf8'), page);
    if (facts === null) notArticles += 1;
    else if (isPrintable(facts, rules)) pages.push({ page, kind: facts.kind, permalink: facts.permalink });
    else off += 1;
  }
  return { pages, off, other: other + notArticles };
}
