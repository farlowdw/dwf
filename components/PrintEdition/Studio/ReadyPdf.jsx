/**
 * ReadyPdf.jsx — the page's ready-made PDF in the options step's foot, under Print and its note: one real link
 * to the file, with the download attribute, and its sheets and size beside it (the owner's decision 24: the
 * print icon for every reader, a download where a ready file exists). Studio.jsx asks for the page's entry
 * when the dialog first opens (shared/lib/print/pdfs.js > findReadyPdf; the manifest is fetched once per
 * window, and only where the site makes PDFs) and draws this only when the manifest lists the page. Pure:
 * __tests__/readyPdf.test.mjs renders it on the server.
 *
 * PROPS
 *   base  the dialog's id; the facts' id is made from it (the link is described by them)
 *   t     the words (engine.t): pdfDownload, pdfFacts, fileSizeKB or fileSizeMB; only a site that makes
 *         PDFs needs the first two, so they are not required (shared/lib/print/words.js)
 *   pdf   { address, sheets, bytes } from the manifest
 *
 * HOW TO CHANGE IT
 *   The words: the keys above. The look: .pe-s-pdf in styles.module.css (the link is a .pe-s-link). Where it
 *   sits: the pdf prop of Panel.jsx.
 */

import React from 'react';
import { sizeWords } from '../../../lib/print/pdfs.js';

export default function ReadyPdf({ base, t, pdf }) {
	const size = sizeWords(pdf.bytes);
	const facts = `${base}-pdf`;
	return (
		<p className="pe-s-pdf">
			<a className="pe-s-link" href={pdf.address} download="" aria-describedby={facts}>
				{t('pdfDownload')}
			</a>
			<span id={facts}>{t('pdfFacts', { n: pdf.sheets, size: t(size.key, { n: size.n }) })}</span>
		</p>
	);
}
