/**
 * scripts/lib/print/proofStructure.mjs: what a PDF holds for a reader who moves about in it, counted with the
 * site's pdf.js: its sheets, its bookmarks (every entry of the outline) and its heading tags (H and H1 to H6 in the
 * structure tree, which a screen reader goes by). Chrome writes the last two from the page's accessibility tree,
 * and a page that a modal dialog has made inert is not in that tree: printed then, it looks the same on paper and
 * has neither. The counting is two plain functions over what pdf.js answers; structureOf alone asks it.
 *
 * HOW TO CHANGE IT
 *   What counts as a heading tag: HEADING_ROLE. One more number: a function here that counts it, its field in
 *   structureOf, and its name in STRUCTURE_FIELDS (proofJudge.mjs), which holds it against the other PDF's.
 */

/** The structure types of a heading: H, or H1 to H6 with its level. */
const HEADING_ROLE = /^H[1-6]?$/;

/** The entries of an outline as pdf.js gives it (getOutline), those inside others too; 0 for a PDF with none. */
export function bookmarksIn(outline) {
  return (outline ?? []).reduce((total, entry) => total + 1 + bookmarksIn(entry.items), 0);
}

/**
 * The heading tags in one sheet's structure tree as pdf.js gives it (getStructTree), at any depth; 0 for a sheet of
 * a PDF without tags, whose tree is null. The leaves (a piece of content, a link) have neither a role nor children.
 */
export function headingsIn(node) {
  if (node === null) return 0;
  const own = HEADING_ROLE.test(node.role) ? 1 : 0;
  return (node.children ?? []).reduce((total, child) => total + headingsIn(child), own);
}

/**
 * { sheets, bookmarks, headings } of a PDF. The heading tags are added up sheet by sheet, so a heading that goes on
 * over a sheet's end counts on both. A sheet that Chrome drew as one group keeps its tags' number on that group,
 * where pdf.js does not look: its headings are not counted.
 */
export async function structureOf(pdfjs, bytes) {
  const doc = await pdfjs.getDocument({
    data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0,
  }).promise;
  try {
    let headings = 0;
    for (let number = 1; number <= doc.numPages; number += 1) {
      const page = await doc.getPage(number);
      headings += headingsIn(await page.getStructTree());
      page.cleanup();
    }
    return { sheets: doc.numPages, bookmarks: bookmarksIn(await doc.getOutline()), headings };
  } finally {
    await doc.destroy();
  }
}
