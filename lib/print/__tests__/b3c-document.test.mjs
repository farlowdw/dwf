/**
 * b3c-document.test.mjs: a second reading of how large the form of an embedded PDF draws a page (../forms/document.js,
 * sizesOf), with the documents its own tests leave out: a cover and a title page (few letters, whose size the file does
 * tell), a scan with a stamp, slides and odd papers, and what each option makes of the same page. Run with
 * `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A case marked `todo` shows a fault as it stands: its reason says what came out on paper. Once the form is mended the
 *   case passes, and the mark goes. A page is `paper` (width and height in points) and `type`: runs of [how many
 *   letters, their size in points].
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { runApply, runReady } from '../registry.js';
import documentForm from '../forms/document.js';
import { formsView, listsOf, viewerBox } from './formsPage.mjs';

const FILE = 'https://site.test/assets/files/made-up-0123456789abcdef0123456789abcdef.pdf';
const LETTER = [612, 792];
const SLIDE = [960, 540];

/** pdf.js, as far as the form asks it: one page of `paper` with the runs of `type`. */
function pdfjs(paper, type) {
	const page = {
		getViewport: ({ scale }) => ({ width: paper[0] * scale, height: paper[1] * scale, transform: [1, 0, 0, -1, 0, paper[1]] }),
		render: () => ({ promise: Promise.resolve() }),
		getTextContent: async () => ({ items: type.map(([letters, size]) => ({ str: 'x'.repeat(letters), transform: [size, 0, 0, size, 72, 72], width: size * letters * 0.5, height: size })) }),
	};
	return {
		GlobalWorkerOptions: { workerSrc: '/vendor/pdf.worker.js' },
		Util: { transform: (a, b) => [a[0] * b[0], a[1] * b[0], a[0] * b[2], a[3] * b[3], a[0] * b[4] + a[4], a[3] * b[5] + a[5]] },
		getDocument: () => ({ promise: Promise.resolve({ numPages: 3, getPage: async () => page, destroy: async () => {} }) }),
	};
}

/** What the form says of the first page: how tall it is drawn where nothing closes a hole (points), the smallest share of it, and both where it ends the text. */
async function drawnAt(options, paper, type) {
	let box;
	const view = formsView({
		bridge: { load: async () => pdfjs(paper, type) },
		build: (doc) => {
			box = viewerBox(doc, { file: FILE });
			return [box];
		},
	});
	view.win.performance.getEntriesByType = (kind) => (kind === 'resource' ? [{ name: FILE, decodedBodySize: 1000 }] : []);
	view.win.fetch = async () => ({ ok: true, status: 200, arrayBuffer: async () => new ArrayBuffer(0) });
	const chosen = { paper: 'letter', docs: 'first', ...options };
	await runReady(view.contextFor(chosen, { idle: true }), listsOf(documentForm));
	runApply(view.contextFor(chosen), listsOf(documentForm));
	const page = box.nextSibling.querySelector('.pe-doc-page');
	const said = (name) => Number.parseFloat(page.style.getPropertyValue(name));
	return { tall: said('--pe-doc-tall'), share: said('--pe-doc-share'), tallLast: said('--pe-doc-tall-last'), shareLast: said('--pe-doc-share-last') };
}

test('a cover or a title page is drawn no taller than its words need', async () => {
	// (before the cure: a page of fewer than 200 letters is taken for a scan, however large they are, and the first page of a document often has no more. Drawn on a real page (/docs/noteworthy-books/how-to-solve-it with a made-up file in the place of its own), a cover of 34 letters at 18 and 30 pt and a title page of 99 letters at 12 to 26 pt came 7.6 in tall for 2.7, on a second sheet, and left the first one half empty)
	// (the words at 6.5 pt, the least the form itself asks for, or the 3.7 in of a first page)
	const needs = (size) => Math.max(3.7 * 72, (792 * 6.5) / size) + 0.1;
	const cover = await drawnAt({}, LETTER, [[13, 18], [21, 30]]);
	assert.ok(cover.tall <= needs(18), `a cover: ${cover.tall} pt`);
	const title = await drawnAt({}, LETTER, [[40, 12], [28, 14], [31, 26]]);
	assert.ok(title.tall <= needs(12), `a title page: ${title.tall} pt`);
});

test('a scan has no letters, or a stamp\'s: small ones, which say the page needs its width', async () => {
	const scan = await drawnAt({}, LETTER, []);
	assert.equal(scan.tall, 547);
	assert.deepEqual(await drawnAt({}, LETTER, [[60, 8]]), scan);
});

test('the page of a document is as large in one tone, size of type or wide choice as in another: paper and density alone change it', async () => {
	const type = [[900, 30]];
	const usual = await drawnAt({}, LETTER, type);
	for (const options of [{ tone: 'dark' }, { ink: 'gray' }, { size: 's' }, { size: 'l' }, { wide: 'landscape' }, { breaks: 'section' }, { details: 'asis' }]) assert.deepEqual(await drawnAt(options, LETTER, type), usual, JSON.stringify(options));
	assert.equal((await drawnAt({ density: 'compact' }, LETTER, type)).tall, 207.8);
	assert.equal((await drawnAt({ paper: 'a4' }, LETTER, type)).tall, usual.tall);
});

test('no choice draws a page under its words\' least size (0.72 of it for a first page alone), taller than its sheet, or by a share over 1', async () => {
	for (const paper of [LETTER, [595, 842], [420, 595], SLIDE, [2384, 1684], [300, 1400]]) {
		for (const size of [4, 6, 9, 10, 14, 24, 60]) {
			for (const options of [{}, { docs: 'pages' }, { density: 'compact' }, { paper: 'a4' }, { paper: 'a4', docs: 'pages', density: 'compact' }]) {
				const { tall, share, tallLast, shareLast } = await drawnAt(options, paper, [[900, size]]);
				const what = `${paper} at ${size} pt, ${JSON.stringify(options)}`;
				for (const [high, least] of [[tall, share], [tallLast, shareLast]]) {
					assert.ok(least > 0 && least <= 1, `${what}: a share of ${least}`);
					// (a sheet's text is 9.4 in high on Letter, 10.1 on A4; no page is drawn larger than life)
					assert.ok(high <= Math.min(paper[1] + 0.1, 10.2 * 72), `${what}: ${high} pt tall`);
					const across = Math.min(paper[0], (high * paper[0]) / paper[1]);
					const words = ((high * least) / paper[1]) * size;
					// (a page of very small type is as large as the sheet takes it, or as it is in life, and no smaller; a first
					// page alone may be drawn down to 0.72 of the size its words can be read at, to close a hole or save a sheet)
					const bar = options.docs === 'pages' ? 6.5 : 6.5 * 0.72;
					if (words < bar - 0.01) assert.ok(least === 1 && (across >= 470 || high >= 600 || high >= paper[1] - 0.1), `${what}: words of ${words.toFixed(2)} pt in a page ${across.toFixed(0)} by ${high} pt`);
					// (and where its sheet has the room, every page has the size its words can be read at, or all the sheet takes)
					const whole = (high / paper[1]) * size;
					if (whole < 6.5 - 0.01) assert.ok(across >= 470 || high >= 600 || high >= paper[1] - 0.1, `${what}: words of ${whole.toFixed(2)} pt at its whole height, a page ${across.toFixed(0)} by ${high} pt`);
				}
			}
		}
	}
});
