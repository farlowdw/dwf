/**
 * scripts/__tests__/proofStructure.test.mjs: how `shared:print-proof` counts what a PDF holds beside its ink. The
 * bookmarks and the heading tags are counted on hand-made objects of the shape pdf.js gives, and structureOf's calls
 * on a stand-in for pdf.js. One test reads two small PDFs written here (sheetsOf) with the pdfjs-dist the site has;
 * on a site without it that test is skipped, with the reason. No browser.
 *
 * HOW TO CHANGE IT
 *   A new number of structureOf gets a test of its count on hand-made objects, and a piece in sheetsOf.
 */

import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadPdfjs } from '../lib/print/proofPdf.mjs';
import { bookmarksIn, headingsIn, structureOf } from '../lib/print/proofStructure.mjs';

const PDFJS = loadPdfjs(path.dirname(fileURLToPath(import.meta.url)));

/** A node of a structure tree with its children; without any, one piece of content, as a tag around text has. */
function tag(role, ...children) {
  return { role, children: children.length > 0 ? children : [{ type: 'content', id: 'p3R_mc0' }] };
}

/** A stand-in for pdf.js with one document, whose sheets have the given structure trees; `calls` notes what is let go. */
function pdfjsWith({ trees, outline }, calls = []) {
  const doc = {
    numPages: trees.length,
    getOutline: async () => outline,
    getPage: async (number) => ({
      getStructTree: async () => {
        if (trees[number - 1] instanceof Error) throw trees[number - 1];
        return trees[number - 1];
      },
      cleanup: () => calls.push(`sheet ${number}`),
    }),
    destroy: async () => { calls.push('document'); },
  };
  return { getDocument: () => ({ promise: Promise.resolve(doc) }) };
}

/** A PDF of numbered objects, with a correct cross-reference table. */
function pdfOf(objects) {
  let out = '%PDF-1.7\n';
  const offsets = objects.map((body, index) => {
    const offset = out.length;
    out += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

function stream(content) {
  return `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
}

/**
 * Two sheets: a heading and a paragraph, then a heading under it. `whole`: with their tags and an outline of two
 * entries, one inside the other; else the same ink with neither, as a page printed from behind a modal dialog.
 */
function sheetsOf({ whole }) {
  const sheet = (parents, contents) => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] ${whole ? `/StructParents ${parents} ` : ''}` +
    `/Resources << /Font << /F1 5 0 R >> >> /Contents ${contents} 0 R >>`;
  return pdfOf([
    `<< /Type /Catalog /Pages 2 0 R${whole ? ' /Outlines 8 0 R /MarkInfo << /Marked true >> /StructTreeRoot 11 0 R' : ''} >>`,
    '<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
    sheet(0, 6),
    sheet(1, 7),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    stream('/H1 << /MCID 0 >> BDC BT /F1 18 Tf 72 700 Td (One) Tj ET EMC /P << /MCID 1 >> BDC BT /F1 12 Tf 72 660 Td (Words) Tj ET EMC'),
    stream('/H2 << /MCID 0 >> BDC BT /F1 14 Tf 72 700 Td (Two) Tj ET EMC'),
    '<< /Type /Outlines /First 9 0 R /Last 9 0 R /Count 2 >>',
    '<< /Title (One) /Parent 8 0 R /First 10 0 R /Last 10 0 R /Count 1 /Dest [3 0 R /XYZ 0 792 0] >>',
    '<< /Title (Two) /Parent 9 0 R /Dest [4 0 R /XYZ 0 792 0] >>',
    '<< /Type /StructTreeRoot /K 12 0 R /ParentTree 16 0 R /ParentTreeNextKey 2 >>',
    '<< /Type /StructElem /S /Document /P 11 0 R /K [13 0 R 14 0 R 15 0 R] >>',
    '<< /Type /StructElem /S /H1 /P 12 0 R /Pg 3 0 R /K 0 >>',
    '<< /Type /StructElem /S /P /P 12 0 R /Pg 3 0 R /K 1 >>',
    '<< /Type /StructElem /S /H2 /P 12 0 R /Pg 4 0 R /K 0 >>',
    '<< /Nums [0 [13 0 R 14 0 R] 1 [15 0 R]] >>',
  ]);
}

test('bookmarksIn counts every entry of an outline, those inside others too', () => {
  const outline = [
    { title: 'Page', items: [{ title: 'One', items: [{ title: 'Deeper', items: [] }] }, { title: 'Two', items: [] }] },
    { title: 'Notes', items: [] },
  ];
  assert.equal(bookmarksIn(outline), 5);
});

test('bookmarksIn is 0 for a PDF with no outline, and for one with an empty outline', () => {
  assert.equal(bookmarksIn(null), 0);
  assert.equal(bookmarksIn([]), 0);
});

test('headingsIn counts H and H1 to H6 at any depth of the tree', () => {
  const tree = tag('Root', tag('Document', tag('H1'), tag('NonStruct', tag('H2'), tag('Art', tag('H6'))), tag('H')), tag('H3'));
  assert.equal(headingsIn(tree), 5);
});

test('headingsIn counts no other tag, however alike its name', () => {
  assert.equal(headingsIn(tag('Root', tag('P'), tag('TH'), tag('THead'), tag('H7'), tag('Hn'), tag('h1'), tag('Link'))), 0);
});

test('headingsIn is 0 for a sheet of a PDF without tags, whose tree is null, and for a sheet with an empty tree', () => {
  assert.equal(headingsIn(null), 0);
  assert.equal(headingsIn({ role: 'Root', children: [] }), 0);
});

test('structureOf adds the heading tags of every sheet up, and lets each sheet and the document go', async () => {
  const calls = [];
  const trees = [tag('Root', tag('H1'), tag('H2')), tag('Root', tag('P')), tag('Root', tag('H2'))];
  const pdfjs = pdfjsWith({ trees, outline: [{ title: 'One', items: [{ title: 'Two', items: [] }] }] }, calls);
  assert.deepEqual(await structureOf(pdfjs, new Uint8Array(4)), { sheets: 3, bookmarks: 2, headings: 3 });
  assert.deepEqual(calls, ['sheet 1', 'sheet 2', 'sheet 3', 'document']);
});

test('structureOf lets the document go when a sheet cannot be read, and the failure is the caller\'s', async () => {
  const calls = [];
  const pdfjs = pdfjsWith({ trees: [tag('Root', tag('H1')), new Error('a broken sheet')], outline: null }, calls);
  await assert.rejects(structureOf(pdfjs, new Uint8Array(4)), /a broken sheet/);
  assert.deepEqual(calls, ['sheet 1', 'document']);
});

test('structureOf reads a PDF with bookmarks and tags, and the same sheets with neither', { skip: PDFJS === null && 'pdfjs-dist is not installed in this site' }, async () => {
  assert.deepEqual(await structureOf(PDFJS.pdfjs, sheetsOf({ whole: true })), { sheets: 2, bookmarks: 2, headings: 2 });
  assert.deepEqual(await structureOf(PDFJS.pdfjs, sheetsOf({ whole: false })), { sheets: 2, bookmarks: 0, headings: 0 });
});
