/**
 * scripts/lib/print/proofPages.mjs: which pages a proof prints. By default, every page of the build that
 * Docusaurus itself marks as a doc, a blog post or an MDX page: the class on the <html> of the page's built
 * index.html, the kinds of page the print edition serves. Lists of posts, tag pages, a page written as a React
 * component and the like are left out, and counted. The edition still has the last word on a page it is given:
 * a page its handle calls no article is reported as not printable, never as a failure.
 *
 * HOW TO CHANGE IT
 *   Another kind of printable page: a class in PRINTABLE_CLASSES. A folder never worth walking: SKIPPED_FOLDERS.
 *   The site's own rules (its print lists) are applied after this, by proofSite.mjs, with the decision of
 *   shared:print-pdfs (pdfsSite.mjs printablePages).
 */

import fs from 'node:fs';
import path from 'node:path';
import { BUILD_ENTRY } from '../settings.mjs';

/** Docusaurus's class on <html> for each kind of page the edition prints. */
const PRINTABLE_CLASSES = Object.freeze({ 'docs-doc-page': 'doc', 'blog-post-page': 'post', 'mdx-page': 'page' });

/** Folders at the top of a build that hold no pages: the bundles. A page's own folder of that name is walked. */
const SKIPPED_FOLDERS = new Set(['assets']);

/** The opening of a built page is enough to read its <html> tag. */
const HEAD_BYTES = 16_384;

const HTML_CLASS = /<html\b[^>]*?\bclass="([^"]*)"/i;

/** The kind of page a built index.html is, from the class on its <html>, or null when it is none of them. */
export function kindOfHtml(text) {
  const classes = (text.match(HTML_CLASS)?.[1] ?? '').split(/\s+/);
  const found = classes.find((name) => PRINTABLE_CLASSES[name] !== undefined);
  return found === undefined ? null : PRINTABLE_CLASSES[found];
}

function headOf(file) {
  const handle = fs.openSync(file, 'r');
  try {
    const buffer = Buffer.alloc(HEAD_BYTES);
    const read = fs.readSync(handle, buffer, 0, HEAD_BYTES, 0);
    return buffer.toString('utf8', 0, read);
  } finally {
    fs.closeSync(handle);
  }
}

/** "/docs/intro" for build/docs/intro/index.html, "/" for build/index.html. */
function pageOf(folder, file) {
  const relative = path.relative(folder, path.dirname(file)).split(path.sep).join('/');
  return relative === '' ? '/' : `/${relative}`;
}

/** Every page of a build folder, sorted: { printable: [{ page, kind }], other: number }. */
export function buildPages(folder) {
  const printable = [];
  let other = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory() && !(dir === folder && SKIPPED_FOLDERS.has(entry.name))) walk(full);
      else if (entry.isFile() && entry.name === BUILD_ENTRY) {
        const kind = kindOfHtml(headOf(full));
        if (kind === null) other += 1;
        else printable.push({ page: pageOf(folder, full), kind });
      }
    }
  };
  walk(folder);
  printable.sort((a, b) => (a.page < b.page ? -1 : Number(a.page > b.page)));
  return { printable, other };
}

/** The pages ({ page, kind }) left after --only and --limit, in order. */
export function pickPages(pages, { only, limit }) {
  const kept = only === null ? pages : pages.filter(({ page }) => only(page));
  return limit === null ? kept : kept.slice(0, limit);
}
