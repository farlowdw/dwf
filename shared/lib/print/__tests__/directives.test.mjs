/**
 * directives.test.mjs: marked lines of code that the site's code blocks did not read
 * (../fit/directives.js): the engine's copy of the kinds of marked line against the hub's own list
 * (shared/wiring/index.cjs) and against the selectors the stylesheet's names are kept under; which lines
 * a listing's directives mark, case by case and beside Docusaurus's own function, run from the
 * installed file on the same snippets; and on a fake page the lines left out and the
 * classes given, in the languages of the table only, the issue with its counts, the log, and the
 * page given back to the letter. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new kind of marked line needs no case: the cases run over every kind of the list. A language added to
 *   UNREAD gets a line in the fake page's cases. Docusaurus v4 drops the function the comparison
 *   runs: that test then skips, and the cases above it are what holds the rules.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import directives, { UNREAD, readDirectives } from '../fit/directives.js';
import { HOOKS, SELECTORS } from '../selectors.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const require = createRequire(import.meta.url);
const { MAGIC_COMMENTS } = require('../../../wiring/index.cjs');
const KINDS = HOOKS.wiring.magicComments;

/** What readDirectives says of some lines, in short: the places left out, and { place: classes }. */
function read(texts, markers = ['#']) {
	const found = readDirectives(texts, KINDS, markers);
	return found && { out: found.out, marks: Object.fromEntries(found.marks) };
}

const PLAIN = 'theme-code-block-highlighted-line';
const WRONG = 'code-block-error-line';

test('the kinds of marked line are the hub\'s own list, and each class is one the selectors know', () => {
	assert.deepEqual(KINDS, MAGIC_COMMENTS, 'selectors.js > HOOKS.wiring.magicComments and shared/wiring/index.cjs > MAGIC_COMMENTS');
	const known = [SELECTORS.docusaurus.codeHighlightedLine, SELECTORS.shared.lineError, SELECTORS.shared.lineSuccess, SELECTORS.shared.lineWarning, SELECTORS.shared.lineAdded, SELECTORS.shared.lineRemoved];
	assert.deepEqual(KINDS.map(({ className }) => `.${className}`).sort(), known.slice().sort());
});

test('a next-line directive marks the line after it, a start and an end the lines between them, in every kind', () => {
	for (const { className, line, block } of KINDS) {
		assert.deepEqual(read(['a', `# ${line}`, 'b', 'c']), { out: [1], marks: { 2: [className] } }, line);
		assert.deepEqual(read(['a', `# ${block.start}`, 'b', 'c', `# ${block.end}`, 'd']), { out: [1, 4], marks: { 2: [className], 3: [className] } }, block.start);
	}
	assert.equal(read(['a', 'b', '']), null, 'no directive, nothing to do');
	assert.equal(read([]), null);
});

test('only a line that is nothing but the directive in a comment counts', () => {
	for (const text of ['x # highlight-next-line', '# highlight-next-line please', '# highlight-nextline', '# Highlight-Next-Line', 'highlight-next-line', '-- highlight-next-line', '#: highlight-start']) {
		assert.equal(read([text, 'a']), null, text);
	}
	for (const text of ['#highlight-next-line', '   #   highlight-next-line  ', '\t# highlight-next-line\n']) assert.deepEqual(read([text, 'a']).out, [0], JSON.stringify(text));
	assert.deepEqual(read(['.* highlight-next-line', 'a'], ['.*']).out, [0], 'a marker stands for its own characters');
	assert.equal(read(['ab highlight-next-line', 'a'], ['.*']), null);
});

test('the odd cases read as Docusaurus reads them', () => {
	assert.deepEqual(read(['# highlight-start', 'a', 'b']), { out: [0], marks: {} }, 'a start without an end marks nothing');
	assert.deepEqual(read(['a', 'b', '# highlight-end', 'c']), { out: [2], marks: { 0: [PLAIN], 1: [PLAIN] } }, 'an end without a start marks from the first line');
	assert.deepEqual(read(['a', '# highlight-start', '# highlight-end', 'b']), { out: [1, 2], marks: { 0: [PLAIN], 3: [PLAIN] } }, 'a run of no lines marks the line on either side');
	assert.deepEqual(read(['# highlight-start', 'a', '# highlight-start', 'b', '# highlight-end', 'c']), { out: [0, 2, 4], marks: { 3: [PLAIN] } }, 'a second start moves the first');
	assert.deepEqual(read(['# highlight-start', 'a', '# highlight-end', 'b', '# highlight-end']), { out: [0, 2, 4], marks: { 1: [PLAIN], 3: [PLAIN] } }, 'a second end marks from the same start');
	assert.deepEqual(read(['a', '# highlight-next-line']), { out: [1], marks: {} }, 'nothing after the last line');
	assert.deepEqual(read(['# highlight-next-line', '# highlight-error-next-line', 'a']), { out: [0, 1], marks: { 2: [PLAIN, WRONG] } }, 'two directives, one line');
	assert.deepEqual(read(['# highlight-start', 'a', '# highlight-error-start', 'b', '# highlight-end', 'c', '# highlight-error-end']), { out: [0, 2, 4, 6], marks: { 1: [PLAIN], 3: [PLAIN, WRONG], 5: [WRONG] } }, 'kinds overlap');
});

/**
 * Docusaurus's own reading, from the installed theme-common: (code) => the kept lines and the classes of
 * each, in Python, whose comments are the ones the snippets use. The file holds React code as well, so its
 * upper part is run alone. null where the package is not there or no longer has the function.
 */
function docusaurusReading() {
	const file = 'node_modules/@docusaurus/theme-common/lib/utils/codeBlockUtils.js';
	for (let folder = path.dirname(fileURLToPath(import.meta.url)); path.dirname(folder) !== folder; folder = path.dirname(folder)) {
		const place = path.join(folder, file);
		if (!fs.existsSync(place)) continue;
		const source = fs.readFileSync(place, 'utf8').split('const CodeBlockContext')[0].replace(/^import .*$/gm, '').replace(/^export /gm, '');
		if (!source.includes('function parseLines(')) return null;
		// (its reader of line ranges is another package's, which shared/ does not lean on: what the function asks of
		// it is said here, the numbers of "3,5-7," in their order; a range that runs backwards, "5-4" or "0--1", as an
		// end right after its start writes it, is counted down, as that package does)
		const rangeParser = (text) => text.split(',').flatMap((part) => {
			const [, first, last = first] = /^(-?\d+)(?:-(-?\d+))?$/.exec(part) || [];
			if (first === undefined) return [];
			const [from, to] = [Number(first), Number(last)];
			return Array.from({ length: Math.abs(to - from) + 1 }, (_, k) => from + (to < from ? -k : k));
		});
		// eslint-disable-next-line no-new-func
		const { parseLines } = new Function('clsx', 'rangeParser', `${source}\nreturn { parseLines };`)(null, rangeParser);
		return (code) => parseLines(code, { language: 'python', magicComments: MAGIC_COMMENTS, metastring: undefined });
	}
	return null;
}

/** A run of numbers that is the same every time (a small congruential generator). */
function numbersFrom(seed) {
	let state = seed;
	return (below) => {
		state = (state * 1103515245 + 12345) % 2147483648;
		return Math.floor((state / 2147483648) * below);
	};
}

test('beside Docusaurus\'s own function: the same lines kept and the same lines marked, on 600 made-up snippets', (t) => {
	const theirs = docusaurusReading();
	if (theirs === null) return t.skip('no parseLines in the installed Docusaurus (v4?)');
	const all = KINDS.flatMap(({ line, block }) => [line, block.start, block.end]);
	const next = numbersFrom(7);
	let marked = 0;
	for (let round = 0; round < 600; round += 1) {
		// (few kinds and few words, so that starts and ends of one kind meet often)
		const some = all.slice(0, 3 + next(4) * 3);
		const texts = Array.from({ length: 1 + next(9) }, () => (next(2) ? `${' '.repeat(next(3))}# ${some[next(some.length)]}` : `line ${next(5)}`));
		const own = readDirectives(texts, KINDS, ['#']) || { out: [], marks: new Map() };
		const kept = texts.map((_, at) => at).filter((at) => !own.out.includes(at));
		const { code, lineClassNames } = theirs(texts.join('\n'));
		assert.equal(kept.map((at) => texts[at]).join('\n'), code, texts.join(' | '));
		kept.forEach((at, n) => {
			const names = own.marks.get(at) || [];
			marked += names.length;
			assert.deepEqual(names.slice().sort(), Array.from(new Set(lineClassNames[n] || [])).sort(), `line ${n} of ${texts.join(' | ')}`);
		});
	}
	assert.ok(marked > 200, `${marked} marks compared`);
	return undefined;
});

/** A listing as Docusaurus writes it, its lines the engine's own mark on `made` ones. */
function listing(doc, language, lines, { numbered = false, made = false } = {}) {
	const code = h(doc, 'code', {}, lines.map((line) => h(doc, 'span', { class: 'token-line' }, numbered ? h(doc, 'span', { class: 'codeLineNumber_n1' }) : null, h(doc, 'span', { class: 'token plain' }, line), h(doc, 'br', {}))));
	return h(doc, 'div', { class: `language-${language} theme-code-block`, ...(made ? { 'data-pe-gen': '' } : {}) }, h(doc, 'div', { class: 'codeBlockContent_c1' }, h(doc, 'pre', {}, code)));
}

/** The lines of a listing as they stand: 'out' for a line left out, else its classes beyond the line's own. */
const lines = (block) => Array.from(block.querySelectorAll('.token-line'), (line) => (line.getAttribute('data-pe-hide') ? 'out' : Array.from(line.classList).slice(1).join(' ')));

test('on a page: the lines are left out and the marks given, in the languages of the table alone', () => {
	const view = fakeView();
	const rows = ['+---+', '# highlight-next-line', '| 1 |', '# highlight-error-start', '| 2 |', '| 3 |', '# highlight-error-end', '+---+'];
	const sql = view.text.appendChild(listing(view.doc, 'sql', rows, { numbered: true }));
	const other = view.text.appendChild(listing(view.doc, 'SQL', ['# highlight-next-line', 'a']));
	const left = [
		listing(view.doc, 'md', ['# highlight-next-line', 'a']),
		listing(view.doc, 'python', ['# highlight-next-line', 'a']),
		listing(view.doc, 'sqlite', ['# highlight-next-line', 'a']),
		listing(view.doc, 'sql', ['-- highlight-next-line', '// highlight-next-line', 'a']),
		listing(view.doc, 'sql', ['# a remark', 'select 1']),
		listing(view.doc, 'sql', ['# highlight-next-line', 'a'], { made: true }),
	].map((block) => view.text.appendChild(block));
	const texts = left.map((block) => pageText(view.doc).length && lines(block).join());
	const before = pageText(view.doc);
	const ctx = view.contextFor({});
	directives.apply(ctx);

	assert.deepEqual(lines(sql), ['', 'out', PLAIN, 'out', WRONG, WRONG, 'out', '']);
	assert.equal(sql.querySelector('[data-pe-hide]').getAttribute('data-pe-hide'), 'directive');
	assert.deepEqual(lines(other), ['out', PLAIN], 'a language is read whatever its case, as Docusaurus reads it');
	assert.deepEqual(left.map((block) => lines(block).join()), texts, 'Markdown shows how to write one; Python\'s was Docusaurus\'s to read; the rest are no directives, or the engine\'s own');

	const { issues, steps } = view.log.read();
	assert.deepEqual(issues.map(({ code, severity, data }) => [code, severity, data]), [['unread-directives', 'info', { language: 'sql', lines: 4, listings: 2 }]]);
	const { listings } = steps.find((step) => step.name === 'fit:directives').data;
	assert.deepEqual(listings.map(({ directives: count, marked }) => [count, marked]), [[3, 3], [1, 1]]);
	assert.ok(listings.every(({ el }) => typeof el === 'string' && el !== ''));

	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a page without such a directive is not touched, and no issue is raised', () => {
	const view = fakeView();
	view.text.appendChild(listing(view.doc, 'sql', ['select 1 -- one', '# two']));
	const ctx = view.contextFor({});
	directives.apply(ctx);
	assert.equal(ctx.ledger.size, 0);
	assert.deepEqual(view.log.read().issues, []);
	assert.deepEqual(Object.keys(UNREAD), ['sql'], 'a language joins the table with a case of its own here');
});
