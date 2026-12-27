/**
 * readyPdf.test.mjs: the ready-made PDF's link in the options step (../Studio/ReadyPdf.jsx, placed by
 * ../Studio/Panel.jsx) rendered on the server through the shared render hooks, with a words table that marks
 * every text it gives ('w:<key>'):
 *   - one real link to the PDF's address, with the download attribute, named by pdfDownload and described by
 *     its facts (pdfFacts: the sheets, and the size in the words of fileSizeKB or fileSizeMB);
 *   - it sits in the panel's foot, after Print and its note, and the foot has nothing of it without a PDF;
 *   - every text it shows comes from the words: none is written into the component.
 * Whether the dialog asks for the manifest, and when, is the lab's browser proof's; the lookup itself is
 * shared/lib/print/__tests__/pdfs.test.mjs. To change it: a new part of the link gets a case here. Run with
 * `node --test` on this file in a site.
 */

import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

register('../../../__tests__/renderHooks.mjs', import.meta.url);
register('./studioHooks.mjs', import.meta.url);

const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const { KEYS, makeT } = await import('../../../lib/print/words.js');
const { normalize } = await import('../../../lib/print/options.js');
const { default: Panel } = await import('../Studio/Panel.jsx');
const { default: ReadyPdf } = await import('../Studio/ReadyPdf.jsx');

/** Every key's text: 'w:<key>' and then its slots, so every text shown can be traced to a key. */
const WORDS = Object.freeze(Object.fromEntries(
	Object.entries(KEYS).map(([key, spec]) => {
		const slots = spec.params.map((slot) => ` {${slot}}`).join('');
		return [key, spec.plural ? { one: `w:${key}:one${slots}`, other: `w:${key}:other${slots}` } : `w:${key}${slots}`];
	}),
));
const t = makeT(WORDS, { lang: 'en' });
const BASE = 'pe1';
const PDF = Object.freeze({ address: '/pdf/docs/print-lab/stress.pdf', sheets: 6, bytes: 3645667 });
const NO_ACT = Object.freeze({ choose() {}, preset() {}, reset() {}, print() {}, foldSections() {}, scrolled() {} });

/** The panel's markup for a page with one section, with `pdf` as its node. */
function panel(pdf) {
	return renderToStaticMarkup(createElement(Panel, {
		base: BASE, t, options: normalize({}, null, 'en-US'), facts: { has: { sections: 1, subsections: 0, tabLabels: [] } }, siteDefaults: null,
		sections: [{ id: 's1', n: 1, label: 'page:Section1' }], count: 6, pending: false, exactBrowser: true, stacked: [], sectionsOpen: false,
		original: null, diagnostics: null, pdf, act: NO_ACT,
	}));
}

test('one real link to the PDF, with the download attribute, named by its word and described by its facts', () => {
	const html = renderToStaticMarkup(createElement(ReadyPdf, { base: BASE, t, pdf: PDF }));
	assert.equal(html, '<p class="pe-s-pdf">'
		+ '<a class="pe-s-link" href="/pdf/docs/print-lab/stress.pdf" download="" aria-describedby="pe1-pdf">w:pdfDownload</a>'
		+ '<span id="pe1-pdf">w:pdfFacts:other 6 w:fileSizeMB 3.5</span></p>');
	const one = renderToStaticMarkup(createElement(ReadyPdf, { base: BASE, t, pdf: { ...PDF, sheets: 1, bytes: 20000 } }));
	assert.match(one, /<span id="pe1-pdf">w:pdfFacts:one 1 w:fileSizeKB 20<\/span>/, 'one sheet, a small file');
});

test('every text it shows comes from the words', () => {
	const html = renderToStaticMarkup(createElement(ReadyPdf, { base: BASE, t, pdf: PDF }));
	const texts = html.replace(/<[^>]+>/g, '\n').split('\n').map((text) => text.trim()).filter(Boolean);
	assert.deepEqual(texts, ['w:pdfDownload', 'w:pdfFacts:other 6 w:fileSizeMB 3.5']);
	for (const key of ['pdfDownload', 'pdfFacts']) assert.equal(KEYS[key].required, false, `${key}: only a site that makes PDFs needs it`);
	assert.equal(KEYS.pdfFacts.plural, 'n');
});

test('it sits in the foot after Print and its note; without a PDF the foot has nothing of it', () => {
	const html = panel(createElement(ReadyPdf, { base: BASE, t, pdf: PDF }));
	const foot = html.slice(html.indexOf('<div class="pe-s-foot">'));
	const print = foot.indexOf('class="pe-s-print"');
	const note = foot.indexOf('class="pe-s-note"');
	const link = foot.indexOf('class="pe-s-pdf"');
	assert.ok(print > 0 && note > print && link > note, `Print at ${print}, its note at ${note}, the PDF at ${link}`);
	assert.ok(foot.endsWith('</p></div>'), 'the last thing in the foot');
	assert.equal(panel(null).includes('pe-s-pdf'), false);
	assert.equal(panel(undefined).includes('pe-s-pdf'), false);
});
