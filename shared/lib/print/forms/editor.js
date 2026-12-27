/**
 * forms/editor.js: the paper form of a code editor (the shared CodeEditor). Whatever state an
 * editor is in, it prints as the same thing: a listing like any other code block on the sheet (its
 * file name, its language, the code as the reader left it), the last output when there is one, and
 * one line with the address and a QR code to run it online. An editor's hints and solution do not
 * print (decision 11): an output that holds a hint is left out. An editor with no code in it yet is
 * its file name on that line: a listing of one empty line said nothing and stood 31 px tall (14 of them
 * on one page). The shape every paper form has is written out in forms/frame.js.
 *
 * WHERE THE CODE COMES FROM
 *   loaded (desktop)   its print copy, which the editor writes when the page hears "beforeprint":
 *                      apply() pokes it first (beforeprint and afterprint, once per enter; the
 *                      engine's own print listeners ignore events while it is busy, lifecycle.js)
 *   loaded (touch)     the reading view's lines (a closed fold's included), without their buttons
 *   not loaded yet     the frame the server drew for it holds the code it opens on
 *   An editor that loads while the edition is on takes that frame's place on the page, right after the listing
 *   made for the frame: the stylesheet keeps it off paper there (_paper-forms.scss, `.pe-editor + section`), and
 *   the next dressing finds it loaded.
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc-forms.js:224-267   KEYWORDS, tokens, listingLines, listing: a stand-in for the site's
 *                                own highlighter, so a listing is coloured by the same stylesheet
 *   print-poc-forms.js:571-618   the listing with the reader's code, its output and the card
 *   print-poc.js:372-376         poke
 *   The listing is made at enter, from the code the poke just refreshed: it is quick, and code made
 *   at idle could be older than the reader's last change. Word keys: cardEditor, cardEditorRun,
 *   cardEditorOutput, cardEditorOutputLegend.
 *
 * HOW TO CHANGE IT
 *   A language's keywords: KEYWORDS; a file ending's language: EXTENSIONS. How the editor's parts
 *   are found: shared in selectors.js; the classes of the listing it makes: HOOKS.docusaurus. The
 *   look: .pe-editor in the stylesheet (_paper-forms.scss). To change when this form runs among
 *   the forms: `order`. A site switches it off with `forms: { editor: false }`.
 */

import { isOurs } from '../page.js';
import { EDITOR_PLACE, anchorUrl, codeFact, make, online, standIn } from './frame.js';

/** The keywords of the languages the stand-in highlighter knows; any other is read as JavaScript. */
const KEYWORDS = (() => {
	const javascript = 'async await break case catch class const continue default delete do else export extends finally for from function if import in instanceof let new of return static super switch this throw try typeof var void while yield true false null undefined';
	return Object.freeze({
		python: new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(' ')),
		javascript: new Set(javascript.split(' ')),
		typescript: new Set(`${javascript} interface type enum implements declare readonly public private protected abstract as`.split(' ')),
	});
})();

/** Languages whose comments start with a hash (and whose strings may be tripled). */
const HASH_COMMENTS = /^(python|ruby|bash|shell|r|perl|yaml)$/;

/** The pieces of the highlighter's pattern: strings, comments of both kinds, numbers, names. */
const DOUBLE_QUOTED = /"(?:\\.|[^"\\\n])*"/;
const SINGLE_QUOTED = /'(?:\\.|[^'\\\n])*'/;
const BACK_QUOTED = /`(?:\\.|[^`\\])*`/;
const TRIPLE_QUOTED = /"{3}[^]*?"{3}|'{3}[^]*?'{3}/;
const HASH_COMMENT = /#.*/;
const SLASH_COMMENT = /\/\/.*|\/\*[^]*?\*\//;
const NUMBER = /\b(\d+(?:\.\d+)?)\b/;
const NAME = /\b([A-Za-z_]\w*)\b/;

/** A file's ending, and the language it names. */
const ENDING = /\.([a-z0-9]+)$/i;
const EXTENSIONS = Object.freeze({
	py: 'python', js: 'javascript', mjs: 'javascript', jsx: 'jsx', ts: 'typescript', tsx: 'tsx', sql: 'sql', java: 'java', c: 'c', h: 'c', cpp: 'cpp',
	cc: 'cpp', cs: 'csharp', go: 'go', rs: 'rust', rb: 'ruby', sh: 'bash', php: 'php', kt: 'kotlin', swift: 'swift', r: 'r', lua: 'lua', hs: 'haskell',
	scala: 'scala', pl: 'perl',
});

/** Where ctx.cache remembers the enter (by its ledger) whose editors were last poked. */
const POKED = 'form:editor:poked';

/**
 * Code cut into [kind, text] pieces: string, comment, number, keyword, function, class-name or
 * plain (the kinds Prism names, so the stylesheet's colours for code apply).
 */
export function tokens(code, lang) {
	const hash = HASH_COMMENTS.test(lang);
	const words = KEYWORDS[lang] || KEYWORDS.javascript;
	const quoted = hash ? [TRIPLE_QUOTED, DOUBLE_QUOTED, SINGLE_QUOTED] : [DOUBLE_QUOTED, SINGLE_QUOTED, BACK_QUOTED];
	const comment = hash ? HASH_COMMENT : SLASH_COMMENT;
	const pattern = new RegExp(`(${quoted.map((part) => part.source).join('|')})|(${comment.source})|${NUMBER.source}|${NAME.source}`, 'g');
	const out = [];
	let last = 0;
	for (let match = pattern.exec(code); match; match = pattern.exec(code)) {
		if (match.index > last) out.push(['plain', code.slice(last, match.index)]);
		let kind = 'plain';
		if (match[1]) kind = 'string';
		else if (match[2]) kind = 'comment';
		else if (match[3]) kind = 'number';
		else if (words.has(match[4])) kind = 'keyword';
		else if (/^\s*\(/.test(code.slice(pattern.lastIndex, pattern.lastIndex + 8))) kind = 'function';
		else if (/^[A-Z][a-z]/.test(match[4])) kind = 'class-name';
		out.push([kind, match[0]]);
		last = pattern.lastIndex;
	}
	if (last < code.length) out.push(['plain', code.slice(last)]);
	return out;
}

/** One line of a listing: its pieces, then the line's end. */
function lineOf(ctx, pieces) {
	return make(ctx.doc, 'span', ctx.sel.hooks.docusaurus.codeLineClass, [pieces, '\n']);
}

/** Code as the lines of a listing, each word coloured by its kind; none when nothing is written in it. */
function codeLines(ctx, code, lang) {
	const { codeWordClass } = ctx.sel.hooks.docusaurus;
	if (!/\S/.test(code)) return [];
	const lines = [[]];
	for (const [kind, text] of tokens(code.replace(/\n+$/, ''), lang)) {
		text.split('\n').forEach((piece, index) => {
			if (index > 0) lines.push([]);
			if (piece) lines[lines.length - 1].push(make(ctx.doc, 'span', `${codeWordClass} ${kind}`, [piece]));
		});
	}
	return lines.map((pieces) => lineOf(ctx, pieces));
}

/**
 * A listing set as the site's code blocks are: its title (when there is one), its language as a
 * class, the legend the stylesheet prints in its corner (data-pe-lang) when given, and its lines
 * (with none, the title bar stands alone).
 */
export function listing(ctx, { title, lang, legend, lines }) {
	const { codeBlockClass, codeBlockTitleClass, codeBlockContentClass, codeLanguagePrefix } = ctx.sel.hooks.docusaurus;
	const language = lang ? ` ${codeLanguagePrefix}${lang.replace(/[^\w-]/g, '')}` : '';
	const block = make(ctx.doc, 'div', codeBlockClass + language);
	if (legend) block.setAttribute('data-pe-lang', legend);
	if (title) block.appendChild(make(ctx.doc, 'div', codeBlockTitleClass, [title]));
	if (lines.length) block.appendChild(make(ctx.doc, 'div', codeBlockContentClass, [make(ctx.doc, 'pre', null, [make(ctx.doc, 'code', null, lines)])]));
	return block;
}

/** The text of an element without what sits in its buttons. */
function textOutside(element, buttons) {
	let text = '';
	for (const node of element.childNodes) {
		if (node.nodeType === 3) text += node.nodeValue;
		else if (node.nodeType === 1 && !node.matches(buttons)) text += textOutside(node, buttons);
	}
	return text;
}

/** A loaded editor's code: its print copy, or the lines of its reading view; null when it has neither. */
function loadedCode(ctx, editor) {
	const { shared } = ctx.sel;
	const copy = editor.querySelector(shared.editorPrintCopy);
	if (copy) return copy.textContent;
	const lines = Array.from(editor.querySelectorAll(shared.editorLine));
	if (lines.length === 0) return null;
	return lines.map((line) => {
		const part = line.querySelector(shared.editorLineCode);
		return part ? textOutside(part, shared.editorLineButton).replace(/\n$/, '') : '';
	}).join('\n');
}

/** An editor's file name and language, and the language its file name says when it shows no version. */
function nameAndLanguage(ctx, element) {
	const { shared } = ctx.sel;
	const title = element.querySelector(shared.editorTitle);
	const version = element.querySelector(shared.editorVersion);
	const name = title ? title.textContent.trim() : '';
	const ending = (ENDING.exec(name) || [])[1] || '';
	const lang = version ? version.textContent.trim().split(/\s+/)[0].toLowerCase() : EXTENSIONS[ending.toLowerCase()] || '';
	return { name, lang };
}

/** What prints for one editor or one frame waiting for its editor: { name, lang, code, output }, or null. */
function partsOf(ctx, element) {
	const { shared } = ctx.sel;
	const { name, lang } = nameAndLanguage(ctx, element);
	if (element.matches(shared.editor)) {
		const code = loadedCode(ctx, element);
		return code === null ? null : { name, lang, code, output: element.querySelector(shared.editorOutput) };
	}
	return { name, lang, code: element.querySelector(shared.editorWaitingCode).textContent, output: null };
}

/** The last output as a listing of plain lines, or null: none, an empty one, or one that holds a hint. */
function outputListing(ctx, output) {
	if (!output || output.querySelector(ctx.sel.shared.editorHint) || !output.textContent.trim()) return null;
	const text = (output.innerText || output.textContent).replace(/\n+$/, '');
	const lines = text.split('\n').map((line) => lineOf(ctx, [line]));
	return listing(ctx, { title: ctx.t('cardEditorOutput'), lang: '', legend: ctx.t('cardEditorOutputLegend'), lines });
}

/**
 * Lets every editor refresh its print copy now, once per enter: by the refresh the editor has hung on the copy
 * itself (components/CodeEditor/usePrintRefresh.js > peRefresh), then by "beforeprint" and "afterprint" for a
 * copy that listens for the event alone. (A page that the browser has paused for a print a script began hears
 * no event the page sends itself (../paused.js): by the events alone, code typed since the page loaded was not
 * on that paper, by test.)
 */
function poke(ctx) {
	if (ctx.cache.get(POKED) === ctx.ledger) return;
	ctx.cache.set(POKED, ctx.ledger);
	for (const copy of Array.from(ctx.text.querySelectorAll(ctx.sel.shared.editorPrintCopy))) {
		try {
			if (typeof copy.peRefresh === 'function') copy.peRefresh();
		} catch {
			// (the copy keeps the text it has)
		}
	}
	ctx.win.dispatchEvent(new ctx.win.Event('beforeprint'));
	ctx.win.dispatchEvent(new ctx.win.Event('afterprint'));
}

export default {
	id: 'editor',
	order: 130,

	find(ctx) {
		const { shared } = ctx.sel;
		const editors = Array.from(ctx.text.querySelectorAll(shared.editor)).filter((editor) => !isOurs(editor));
		const waiting = Array.from(ctx.text.querySelectorAll(shared.editorFrame))
			.filter((frame) => !isOurs(frame) && !frame.closest(`[data-pe-hide], ${shared.editor}`) && frame.querySelector(shared.editorWaitingCode));
		return [...editors, ...waiting];
	},

	apply(element, ctx) {
		if (element.matches(ctx.sel.shared.editor)) poke(ctx);
		const parts = partsOf(ctx, element);
		if (!parts) return;
		const code = listing(ctx, { title: parts.name, lang: parts.lang, legend: '', lines: codeLines(ctx, parts.code, parts.lang) });
		const line = online(ctx, { label: ctx.t('cardEditor'), key: 'cardEditorRun', target: anchorUrl(ctx, element), icon: 'play', place: EDITOR_PLACE });
		standIn(ctx, element, make(ctx.doc, 'div', 'pe-editor', [code, outputListing(ctx, parts.output), line]));
	},

	facts(element, ctx) {
		const parts = partsOf(ctx, element);
		if (!parts) return { what: 'left as it is', why: 'no code found' };
		return { what: element.matches(ctx.sel.shared.editor) ? 'listing' : 'listing of a waiting editor', lines: codeLines(ctx, parts.code, parts.lang).length, output: outputListing(ctx, parts.output) !== null, ...codeFact(ctx, anchorUrl(ctx, element)) };
	},
};
