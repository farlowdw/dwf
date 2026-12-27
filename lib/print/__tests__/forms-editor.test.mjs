/**
 * forms-editor.test.mjs: the paper form of a code editor (../forms/editor.js) on a fake page: the
 * listing made from the editor's print copy, from the lines of its reading view (without their
 * buttons) and from the frame of an editor that has not loaded; the language from the version or
 * the file name; the last output with its legend from the words file; no output that holds a
 * hint (decision 11); an editor with no code, which is its title bar and the line under it; the
 * poke, once per enter: the refresh that hangs on each print copy, one that fails among them, then
 * the pair of events; and the stand-in highlighter's kinds. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new way an editor holds its code is a case that builds it and reads the listing. How a
 *   listing looks on paper is for a real page (dom-compare on /docs/backtracking).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { runApply } from '../registry.js';
import editor, { tokens } from '../forms/editor.js';
import { h, pageText } from './fakeDom.mjs';
import { formsView, issuesOf, listsOf, textOf } from './formsPage.mjs';

/** A loaded editor: its file name, the version it shows (or none), what holds its code, and its output. */
function loaded(doc, { title, version = null, code = [], output = null, mode = 'desktop' }) {
	return h(doc, 'section', { 'data-ce-mode': mode },
		h(doc, 'div', { class: 'identity_a1' }, h(doc, 'span', { class: 'title_b2' }, title), version === null ? null : h(doc, 'span', { class: 'versionText_c3' }, version)),
		...code,
		output);
}

/** The lines of a listing, as text. */
const linesOf = (block) => block.querySelectorAll('.token-line').map((line) => line.textContent);

test('a loaded editor prints its print copy as a listing in its language, then its output, then the way to run it', () => {
	let section;
	const view = formsView({
		build: (doc) => {
			section = loaded(doc, {
				title: 'main.py',
				version: 'Python 3.12',
				code: [h(doc, 'pre', { class: 'printCopy_d4' }, 'def area(r):\n    return 3.14 * r * r  # the circle\n')],
				output: h(doc, 'div', { class: 'output_e5' }, h(doc, 'pre', {}, '12.56\n\n')),
			});
			return [section];
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(editor));
	const form = section.nextSibling;
	assert.equal(section.getAttribute('data-pe-hide'), '');
	assert.equal(form.getAttribute('class'), 'pe-editor');
	const [code, output] = form.querySelectorAll('.theme-code-block');
	assert.equal(code.getAttribute('class'), 'theme-code-block language-python');
	assert.equal(code.hasAttribute('data-pe-lang'), false, 'the listing\'s language is its class');
	assert.equal(code.querySelector('.codeBlockTitle_pe').textContent, 'main.py');
	assert.deepEqual(linesOf(code), ['def area(r):\n', '    return 3.14 * r * r  # the circle\n']);
	assert.deepEqual(code.querySelectorAll('.token.keyword').map((word) => word.textContent), ['def', 'return']);
	assert.deepEqual(code.querySelectorAll('.token.function').map((word) => word.textContent), ['area']);
	assert.deepEqual(code.querySelectorAll('.token.number').map((word) => word.textContent), ['3.14']);
	assert.deepEqual(code.querySelectorAll('.token.comment').map((word) => word.textContent), ['# the circle']);
	assert.equal(output.getAttribute('class'), 'theme-code-block');
	assert.equal(output.getAttribute('data-pe-lang'), 'LEGEND', 'the legend is the words file\'s, never a word in the code');
	assert.equal(output.querySelector('.codeBlockTitle_pe').textContent, 'OUTPUT');
	assert.deepEqual(linesOf(output), ['12.56\n']);
	assert.equal(textOf(form.querySelector('.pe-online-text')), 'EDITORrun site.test/docs/sample#second-part');
	assert.equal(form.querySelector('.pe-online-qr svg').getAttribute('width'), '0.86in', 'the code of an editor\'s card');
	assert.deepEqual(issuesOf(view.log), []);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('an editor is poked once per enter, before its code is read: "beforeprint", then "afterprint"', () => {
	const view = formsView({
		build: (doc) => [1, 2].map((n) => loaded(doc, { title: `f${n}.js`, code: [h(doc, 'pre', { class: 'printCopy_d4' }, 'old')] })),
	});
	const heard = [];
	view.win.addEventListener('beforeprint', () => {
		heard.push('beforeprint');
		for (const copy of view.text.querySelectorAll('pre')) copy.childNodes[0].nodeValue = 'let fresh = 1;';
	});
	view.win.addEventListener('afterprint', () => heard.push('afterprint'));
	const first = view.contextFor();
	runApply(first, listsOf(editor));
	assert.deepEqual(heard, ['beforeprint', 'afterprint']);
	assert.deepEqual(view.text.querySelectorAll('.pe-editor .token-line').map((line) => line.textContent), ['let fresh = 1;\n', 'let fresh = 1;\n'], 'the code as the poke left it');
	first.ledger.restore();
	runApply(view.contextFor(), listsOf(editor));
	assert.deepEqual(heard, ['beforeprint', 'afterprint', 'beforeprint', 'afterprint'], 'a new enter pokes again');
});

/**
 * Two editors, the second in a tab that is not open, each with a print copy that carries a refresh of its own as the
 * code editor hangs it there (components/CodeEditor/usePrintRefresh.js), and nobody who hears the events: `did` names
 * in order what was called and sent, `typed` is what a refresh writes, and `lines` the listings on paper. `refresh`:
 * another one for a copy, by its number.
 */
function editorsWithRefresh({ refresh = {} } = {}) {
	const did = [];
	const typed = ['let one;', 'let two;'];
	const view = formsView({
		build: (doc) => {
			const [open, shut] = [1, 2].map((n) => loaded(doc, { title: `f${n}.js`, code: [h(doc, 'pre', { class: 'printCopy_d4' }, 'old')] }));
			return [open, h(doc, 'div', { role: 'tabpanel', hidden: '' }, shut)];
		},
	});
	view.text.querySelectorAll('.printCopy_d4').forEach((copy, at) => {
		copy.peRefresh = refresh[at + 1] || (() => {
			did.push(`copy ${at + 1}`);
			copy.textContent = typed[at];
		});
	});
	for (const type of ['beforeprint', 'afterprint']) view.win.addEventListener(type, () => did.push(type));
	return { view, did, typed, lines: () => view.text.querySelectorAll('.pe-editor').flatMap(linesOf) };
}

test('the refresh that hangs on each print copy is called before any code is read, once per enter, and the pair of events is sent after it: what was typed is on paper though nobody hears an event', () => {
	// ("A page that the browser has paused for a print a script began hears no event the page sends itself: by the events
	//  alone, code typed since the page loaded was not on that paper")
	const { view, did, typed, lines } = editorsWithRefresh();
	const first = view.contextFor();
	runApply(first, listsOf(editor));
	assert.deepEqual(did.splice(0), ['copy 1', 'copy 2', 'beforeprint', 'afterprint']);
	assert.deepEqual(lines(), ['let one;\n', 'let two;\n']);
	first.ledger.restore();
	typed[0] = 'let more;';
	runApply(view.contextFor(), listsOf(editor));
	assert.deepEqual(did, ['copy 1', 'copy 2', 'beforeprint', 'afterprint'], 'a new enter asks again');
	assert.deepEqual(lines(), ['let more;\n', 'let two;\n']);
	assert.deepEqual(issuesOf(view.log), []);
});

test('a refresh that fails leaves its copy the text it has, and the rest of the print as it is: the other copies are refreshed, the events are sent, nothing is logged', () => {
	const { view, did, lines } = editorsWithRefresh({ refresh: { 1: () => { throw new Error('no editor any more'); } } });
	const ctx = view.contextFor();
	runApply(ctx, listsOf(editor));
	assert.deepEqual(did, ['copy 2', 'beforeprint', 'afterprint']);
	assert.deepEqual(lines(), ['old\n', 'let two;\n']);
	assert.deepEqual(ctx.facts.forms.editor, { found: 2, applied: 2, failed: 0, notReady: 0 });
	assert.deepEqual(issuesOf(view.log), []);
	// (what hangs there and is no function is not called)
	const other = editorsWithRefresh({ refresh: { 1: 'later' } });
	runApply(other.view.contextFor(), listsOf(editor));
	assert.deepEqual([other.lines(), issuesOf(other.view.log)], [['old\n', 'let two;\n'], []]);
});

test('without a print copy the reading view\'s lines are the code, their buttons left out; the file name gives the language', () => {
	let section;
	const view = formsView({
		build: (doc) => {
			section = loaded(doc, {
				title: 'Fold.JS',
				mode: 'touch',
				code: [
					h(doc, 'div', { 'data-line': '1' }, h(doc, 'span', { class: 'code_x9' }, 'const a = 1;')),
					h(doc, 'div', { 'data-line': '2' }, h(doc, 'span', { class: 'code_x9' }, h(doc, 'button', {}, 'unfold'), 'function f() {}\n')),
					h(doc, 'div', { 'data-line': '3' }),
				],
			});
			return [section];
		},
	});
	runApply(view.contextFor(), listsOf(editor));
	const code = section.nextSibling.querySelector('.theme-code-block');
	assert.equal(code.getAttribute('class'), 'theme-code-block language-javascript');
	assert.deepEqual(linesOf(code), ['const a = 1;\n', 'function f() {}\n']);
});

test('an editor that has not loaded prints the code its frame holds; an output that holds a hint is left out', () => {
	let waiting;
	let hinted;
	const view = formsView({
		build: (doc) => {
			waiting = h(doc, 'div', { class: 'frame_f1' },
				h(doc, 'div', { class: 'identity_a1' }, h(doc, 'span', { class: 'title_b2' }, 'query.sql')),
				h(doc, 'pre', { class: 'waitingCode_w1' }, 'SELECT 1;'),
				h(doc, 'div', { class: 'output_e5' }, 'Run the query to see its rows'));
			hinted = loaded(doc, {
				title: 'q.py',
				code: [h(doc, 'pre', { class: 'printCopy_d4' }, 'pass')],
				output: h(doc, 'div', { class: 'output_e5' }, h(doc, 'p', { class: 'hint_h1' }, 'a hint')),
			});
			return [waiting, hinted, h(doc, 'div', { class: 'frame_f2' }, 'no code here')];
		},
	});
	runApply(view.contextFor(), listsOf(editor));
	const fromFrame = waiting.nextSibling;
	assert.equal(waiting.getAttribute('data-pe-hide'), '');
	assert.equal(fromFrame.querySelectorAll('.theme-code-block').length, 1, 'a frame\'s output is never printed');
	assert.equal(fromFrame.querySelector('.theme-code-block').getAttribute('class'), 'theme-code-block language-sql');
	assert.deepEqual(linesOf(fromFrame), ['SELECT 1;\n']);
	assert.equal(hinted.nextSibling.querySelectorAll('.theme-code-block').length, 1, 'no output with a hint');
	assert.equal(view.text.querySelectorAll('.pe-editor').length, 2, 'a frame with no code is left as it is');
});

test('an editor with no code in it has no listing, only its title bar on the line that leads back', () => {
	let sections;
	const view = formsView({
		build: (doc) => {
			const copy = (code) => [h(doc, 'pre', { class: 'printCopy_d4' }, code)];
			sections = [
				loaded(doc, { title: 'empty.py', version: 'Python 3.12', code: copy('') }),
				loaded(doc, { title: 'blank.py', code: copy('\n  \n\t\n') }),
				loaded(doc, { title: 'ran.py', code: copy('\n'), output: h(doc, 'div', { class: 'output_e5' }, h(doc, 'pre', {}, '1\n')) }),
				loaded(doc, { title: 'first.py', code: copy('\n\nx = 1\n') }),
			];
			return sections;
		},
	});
	const before = pageText(view.doc);
	const ctx = view.contextFor();
	runApply(ctx, listsOf(editor));
	for (const [at, name] of [[0, 'empty.py'], [1, 'blank.py']]) {
		const form = sections[at].nextSibling;
		const [block, line] = form.children;
		assert.equal(form.children.length, 2, name);
		assert.equal(block.children.length, 1, 'the title bar and nothing under it');
		assert.equal(block.querySelector('.codeBlockTitle_pe').textContent, name);
		assert.equal(form.querySelectorAll('.token-line').length, 0);
		assert.equal(line.classList.contains('pe-online'), true);
	}
	assert.deepEqual(sections[2].nextSibling.querySelectorAll('.theme-code-block').map((block) => linesOf(block)), [[], ['1\n']], 'its last output prints');
	assert.deepEqual(linesOf(sections[3].nextSibling), ['\n', '\n', 'x = 1\n'], 'code that opens with blank lines is code');
	assert.deepEqual(sections.map((section) => editor.facts(section, ctx).lines), [0, 0, 0, 3]);
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the stand-in highlighter: strings, comments and numbers by language, keywords, calls and class names', () => {
	const kinds = (code, lang) => tokens(code, lang).filter(([kind]) => kind !== 'plain');
	assert.deepEqual(kinds('x = """a\n# b"""  # c', 'python'), [['string', '"""a\n# b"""'], ['comment', '# c']]);
	assert.deepEqual(kinds('const s = `a${1}`; // c', 'javascript'), [['keyword', 'const'], ['string', '`a${1}`'], ['comment', '// c']]);
	assert.deepEqual(kinds('new Map(); print (2)', 'typescript'), [['keyword', 'new'], ['function', 'Map'], ['function', 'print'], ['number', '2']]);
	assert.deepEqual(kinds('let p: Point', 'rust'), [['keyword', 'let'], ['class-name', 'Point']]);
	assert.equal(tokens('a\nb', 'sql').map(([, text]) => text).join(''), 'a\nb', 'nothing is lost');
});
