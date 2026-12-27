/**
 * studioWords.test.mjs: the options step's words and stylesheets, read as files (../Studio/, and
 * ../../../css/print/_studio.scss):
 *   - every word key the step's own files use is in the engine's list of keys, and required, and so is every
 *     key the schema's rows, the starting points, the groups and the count ask for;
 *   - no reader-facing text is written into the step's components: JSX text and named attributes come from t;
 *   - the dialog's stylesheet changes no case, writes every font declaration validly, keeps the prototype's
 *     class names (every rule global), has an opaque panel, a print rule that leaves the dialog off paper and
 *     a rule for readers who ask for no motion; the page's rules are for the screen, under the open step;
 *   - the dialog itself covers the window, is see-through and sets no display (the layout is the shell's);
 *     where the preview is put away its stage paints the desk and is not hidden itself;
 *   - the stylesheet has no width, height or screen query: its layouts hang on attributes Studio.jsx writes;
 *   - "all: unset" stands in one rule of its own, lighter than every rule that draws the same control.
 * The step's own files are every file of ../Studio/ but Preview.jsx, Diagnostics.jsx and ReadyPdf.jsx (other
 * builders'; readyPdf.test.mjs holds the ready-made PDF's link to the same rules).
 * To change it: a new file of the step is read by itself; a new kind of check gets a test here. Run with
 * `node --test` on this file in a site.
 */

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSync, traverse } from '@babel/core';
import { KEYS } from '../../../lib/print/words.js';
import { OPTIONS, PRESET_WORDS } from '../../../lib/print/options.js';
import { CONTROLS, IN_FOOT, groupWord } from '../Studio/schema.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STUDIO = path.join(HERE, '..', 'Studio');
const PAGE_RULES = path.join(HERE, '..', '..', '..', 'css', 'print', '_studio.scss');

/** The files of the folder that are other builders'. */
const NOT_OURS = new Set(['Preview.jsx', 'Diagnostics.jsx', 'ReadyPdf.jsx']);
const OWN_FILES = fs.readdirSync(STUDIO).filter((file) => /\.(jsx?|mjs)$/.test(file) && !NOT_OURS.has(file));

/** Attributes whose text a reader hears or sees. */
const SPOKEN = new Set(['aria-label', 'aria-valuetext', 'aria-roledescription', 'aria-placeholder', 'title', 'alt', 'placeholder']);

const REACT_PRESET = createRequire(import.meta.url).resolve('@babel/preset-react');
const read = (file) => fs.readFileSync(path.join(STUDIO, file), 'utf8');

test('the step\'s own files are the ones expected, and each is read', () => {
	assert.deepEqual(OWN_FILES.sort(), ['Panel.jsx', 'Studio.jsx', 'dom.js', 'rows.jsx', 'schema.js']);
});

test('every word key the step\'s files use is in the engine\'s list, and required', () => {
	const used = new Set();
	for (const file of OWN_FILES) for (const match of read(file).matchAll(/\bt(?:\.parts)?\('([\w-]+)'/g)) used.add(match[1]);
	assert.ok(used.size >= 15, `the keys were read (${used.size})`);
	for (const key of used) assert.equal(KEYS[key]?.required, true, key);
});

test('every key the schema\'s rows, the starting points, the groups and the count ask for is there, and required', () => {
	const asked = new Set(['sheetCount', 'sheetCountAbout', 'presetCustom']);
	for (const entry of OPTIONS.filter((one) => CONTROLS.includes(one.control))) {
		for (const key of [entry.labelKey, entry.noteKey, ...Object.values(entry.valueKeys || {}), ...Object.values(entry.hintKeys || {}), ...Object.values(entry.shortKeys || {})]) {
			if (key) asked.add(key);
		}
		if (!IN_FOOT.includes(entry.key)) asked.add(groupWord(entry.group));
		assert.ok(entry.labelKey, `${entry.key} has a label`);
		if (entry.type === 'choice') for (const value of entry.values) assert.ok(entry.control === 'switch' || entry.valueKeys?.[value], `${entry.key}: ${value} has a name`);
	}
	asked.add(groupWord('start'));
	for (const words of Object.values(PRESET_WORDS)) {
		asked.add(words.labelKey);
		asked.add(words.hintKey);
	}
	for (const key of asked) assert.equal(KEYS[key]?.required, true, key);
	for (const key of ['sheetCount', 'sheetCountAbout']) assert.equal(KEYS[key].plural, 'n', `${key} has a form for one and one for the rest`);
});

test('no reader-facing text is written into the step\'s components: it all comes from t', () => {
	for (const file of OWN_FILES.filter((one) => one.endsWith('.jsx'))) {
		const ast = parseSync(read(file), { filename: path.join(STUDIO, file), babelrc: false, configFile: false, presets: [REACT_PRESET] });
		const found = [];
		traverse(ast, {
			JSXText(at) {
				if (/[A-Za-z]/.test(at.node.value)) found.push(`text "${at.node.value.trim()}"`);
			},
			JSXAttribute(at) {
				const name = at.node.name.name;
				const value = at.node.value;
				if (!SPOKEN.has(name) || !value) return;
				const literal = value.type === 'StringLiteral' ? value : value.type === 'JSXExpressionContainer' && value.expression.type === 'StringLiteral' ? value.expression : null;
				if (literal && /[A-Za-z]/.test(literal.value)) found.push(`${name}="${literal.value}"`);
			},
			JSXExpressionContainer(at) {
				const inside = at.node.expression;
				if (at.parent.type !== 'JSXAttribute' && (inside.type === 'StringLiteral' || inside.type === 'TemplateLiteral') && /[A-Za-z]/.test(inside.value ?? inside.quasis.map((part) => part.value.cooked).join(''))) {
					found.push(`child {"${inside.value ?? '`…`'}"}`);
				}
			},
		});
		assert.deepEqual(found, [], `${file} writes no words of its own`);
	}
});

/** The rules of a stylesheet: [{ selector, body, media }], comments taken out, nested blocks walked. */
function rulesOf(css) {
	const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
	const out = [];
	const walk = (from, media) => {
		let at = from;
		while (at < text.length) {
			const open = text.indexOf('{', at);
			const close = text.indexOf('}', at);
			if (close !== -1 && (open === -1 || close < open)) return close + 1;
			if (open === -1) return text.length;
			const head = text.slice(at, open).trim();
			if (head.startsWith('@')) {
				at = walk(open + 1, [...media, head]);
				continue;
			}
			const end = text.indexOf('}', open);
			out.push({ selector: head, body: text.slice(open + 1, end), media });
			at = end + 1;
		}
		return at;
	};
	walk(0, []);
	return out;
}

test('the dialog\'s stylesheet: no change of case, valid font declarations, an opaque panel, the class names kept', () => {
	const css = read('styles.module.css');
	const rules = rulesOf(css);
	assert.ok(rules.length > 100, `the rules were read (${rules.length})`);
	assert.equal(/text-transform|uppercase/i.test(css.replace(/\/\*[\s\S]*?\*\//g, '')), false, 'the words are shown in the case they are written in');
	for (const { selector, body } of rules) {
		for (const font of body.matchAll(/(?:^|;)\s*font:\s*([^;]+)/g)) {
			const value = font[1].trim();
			assert.ok(value === 'inherit' || !/\binherit\b/.test(value), `${selector}: "font: ${value}" (inherit stands alone or not at all)`);
			assert.match(value, /^(inherit|(\d{3} )?\d+(\.\d+)?px\/[\d.]+ .+)$/, `${selector}: "font: ${value}" names a size, a line height and families`);
		}
		const outside = selector.replace(/:global\((?:[^()]|\([^()]*\))*\)/g, '');
		assert.equal(/[.#]/.test(outside.replace(/::?[\w-]+/g, '')), false, `${selector}: every class name is global (the prototype's names stay)`);
		assert.equal(/backdrop-filter/.test(body), false, `${selector}: no see-through panel`);
	}
	const panel = rules.filter((rule) => /--s-bg:/.test(rule.body));
	assert.equal(panel.length, 2, 'a light and a dark panel');
	// (one of the site's greys by its name, with the colour itself for a site without that name: opaque either way)
	for (const rule of panel) assert.match(rule.body, /--s-bg:\s*(#[0-9a-f]{6}|var\(--[\w-]+,\s*#[0-9a-f]{6}\));/i, `${rule.selector}: an opaque colour`);
	assert.ok(rules.some((rule) => rule.selector === ':global(.pe-s-panel)' && /background:\s*var\(--s-bg\)/.test(rule.body)), 'the panel is painted with it');
	assert.ok(rules.some((rule) => rule.media.includes('@media print') && /\.pe-studio/.test(rule.selector) && /display:\s*none\s*!important/.test(rule.body)), 'nothing of the dialog on paper');
	assert.ok(rules.some((rule) => rule.media.includes('@media (prefers-reduced-motion: reduce)') && /transition:\s*none/.test(rule.body)), 'no motion for a reader who asks for none');
	assert.ok(rules.some((rule) => rule.media.includes('@media (forced-colors: active)')), 'states that show in forced colours');
	for (const address of css.matchAll(/url\(\s*["']?([^"')]+)/g)) assert.match(address[1], /^data:/, 'a picture is written into the stylesheet');
});

test('the dialog covers the window and lets the sheet show through: no look of its own, no display, the layout one element in', () => {
	const rules = rulesOf(read('styles.module.css'));
	const root = rules.filter((rule) => rule.selector === ':global(.pe-studio)' && rule.media.length === 0);
	assert.equal(root.length, 1);
	const { body } = root[0];
	assert.match(body, /position:\s*fixed;/);
	assert.match(body, /inset:\s*0;/);
	assert.match(body, /background:\s*transparent;/, 'the page shows through the preview\'s pane');
	assert.equal(/(?:^|;)\s*display:/.test(body), false, 'no display: while the sheets are shown the preview\'s stylesheet gives the dialog the browser\'s own');
	assert.equal(/(?:^|;)\s*(transform|filter|contain|container-type|will-change):/.test(body), false, 'nothing that would make the dialog the box of the marks\' fixed layer');
	const shell = rules.find((rule) => rule.selector === ':global(.pe-s-shell)');
	assert.ok(shell && /display:\s*grid;/.test(shell.body), 'the layout is the shell\'s');
	const stage = rules.find((rule) => rule.selector === ':global(.pe-s-preview)');
	assert.ok(stage && !/background/.test(stage.body), 'the stage paints nothing over the pane');
	// Where the preview is put away (a narrow window's taller panel, a window too small for a sheet): a stage
	// hidden itself would paint nothing, and the page would show in the strip the panel leaves.
	const putAway = rules.filter((rule) => /\[data-(?:tall|short)\] \.pe-s-preview/.test(rule.selector));
	const itself = putAway.filter((rule) => /\.pe-s-preview\)/.test(rule.selector));
	assert.ok(itself.length > 0 && itself.every((rule) => /background:\s*var\(--s-desk\)/.test(rule.body) && !/visibility|display|opacity/.test(rule.body)), 'put away, the stage paints the desk and stays');
	assert.ok(putAway.some((rule) => /\.pe-s-preview > \*\)/.test(rule.selector) && /visibility:\s*hidden/.test(rule.body)), 'what the stage holds is hidden');
	// As the dialog is first drawn the edition is not on and the stage holds no preview: it paints the desk then too.
	const first = rules.find((rule) => rule.selector === ':global(.pe-s-preview:empty)');
	assert.ok(first && /background:\s*var\(--s-desk\)/.test(first.body) && !/visibility|display|opacity/.test(first.body), 'empty, the stage paints the desk');
	const desks = rules.filter((rule) => /--s-desk:/.test(rule.body));
	assert.deepEqual(
		desks.map((rule) => rule.selector),
		[':global(.pe-studio)', ":global(.pe-studio[data-ui='dark'])", ":global(.pe-studio[data-ui='dark'][data-tone='dark'])"],
		'a desk for the light panel, one for the dark, and a lighter one under a dark sheet in the dark, as the preview\'s',
	);
});

test('the dialog\'s stylesheet names no animation and declares no keyframes: its bar is a still line that the step moves by script', () => {
	// (A site's build gives the keyframes of each stylesheet short names of its own: a, b, and so on. This sheet
	// is loaded after the site's own, so its `a` would stand in the place of the site's `a` from then on: on the
	// public site a code editor's flash became a slide to the right, by test. And declared global, with the name
	// in the declaration made the module's own, the keyframes met no declaration and the minifier dropped them:
	// the bar stood still out of sight in every built site.)
	const css = read('styles.module.css').replace(/\/\*[\s\S]*?\*\//g, '');
	assert.equal(/@keyframes/.test(css), false, 'no keyframes');
	const named = Array.from(css.matchAll(/(?:^|[;{\s])animation(?:-[\w-]+)?\s*:\s*([^;}]+)/g), (found) => found[1].trim()).filter((value) => value !== 'none');
	assert.deepEqual(named, [], 'no animation is named');
	// ("While a choice is worked in (Studio.jsx marks the dialog data-busy), and while a print waits for a file that is on
	//  its way (data-waits): a bar along the top of the stage")
	const said = rulesOf(read('styles.module.css')).map((rule) => ({ ...rule, selectors: rule.selector.split(',').map((one) => one.trim()) }));
	const bar = said.filter((rule) => /data-busy|data-waits/.test(rule.selector));
	assert.equal(bar.length, 1, 'one rule draws the bar, whatever the reader asks of motion, and nothing else hangs on either mark: the sheets stay as they are while a print waits');
	assert.deepEqual(bar[0].selectors, [':global(.pe-studio[data-busy] .pe-s-preview)::before', ':global(.pe-studio[data-waits] .pe-s-preview)::before'], 'the same bar for the two');
	assert.equal(/transform\s*:/.test(bar[0].body), false, 'drawn in sight: a line that stands still until the step moves it');
	assert.ok(/opacity:\s*0\.7/.test(bar[0].body) && /height:\s*3px/.test(bar[0].body));
	const step = read('Studio.jsx');
	assert.ok(/useLayoutEffect\(\(\) => \{\n\t\tif \(!busy && !waits\) return undefined;\n\t\treturn runBar\(window, stage\.current\) \|\| undefined;\n\t\}, \[busy, waits\]\);/.test(step), 'the step moves it while it is busy, from before the frame that the engine\'s work waits for, and while a print waits, and stops it after');
	assert.ok(step.includes('<div className="pe-s-preview" ref={stage}>'), 'on the stage, whose ::before the bar is');
	// (and the engine's own sheet, loaded as late as the dialog's: the same holds for every part of it)
	const sheets = path.join(STUDIO, '..', '..', '..', 'css', 'print');
	const parts = fs.readdirSync(sheets).filter((name) => name.endsWith('.scss'));
	assert.ok(parts.length > 20, 'the parts of the engine\'s sheet are read');
	for (const name of parts) {
		const part = fs.readFileSync(path.join(sheets, name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
		assert.equal(/data-waits/.test(part), false, `nothing hangs on a print that waits in css/print/${name}: "the bar alone, the sheets stay as they are"`);
		assert.equal(/@keyframes/.test(part), false, `no keyframes in css/print/${name}`);
		assert.equal(/(?:^|[;{\s])animation(?:-name)?\s*:\s*(?!none\b)[^;}]+/.test(part), false, `no animation named in css/print/${name}`);
	}
});

test('the reset of a control\'s own look stands alone and weighs less than the rules that draw the control', () => {
	const rules = rulesOf(read('styles.module.css'));
	const resets = rules.filter((rule) => /(?:^|;)\s*all\s*:/.test(rule.body));
	assert.equal(resets.length, 1, 'one rule says "all"');
	assert.equal(resets[0].body.trim(), 'all: unset;', 'and nothing else: the minifier may move a shared declaration before it');
	const names = resets[0].selector.split(',').map((part) => /^:global\(\.([\w-]+)\)$/.exec(part.trim()));
	assert.ok(names.length >= 7 && names.every(Boolean), 'each of its selectors is one class');
	for (const [bare] of names) {
		const again = rules.filter((rule) => rule !== resets[0] && rule.selector.split(',').some((part) => part.trim() === bare));
		assert.deepEqual(again.map((rule) => rule.selector), [], `${bare}: every rule that draws it weighs more (it starts with .pe-studio, or names a state)`);
	}
});

test('no width or height query: the layouts hang on attributes written from the real window', () => {
	const css = read('styles.module.css').replace(/\/\*[\s\S]*?\*\//g, '');
	const queries = [...css.matchAll(/@(media|container)[^{]*/g)].map((match) => match[0].trim());
	// (the measure answers these for the paper while the sheets are shown, the dialog's stylesheet included)
	for (const query of queries) assert.equal(/width|height|screen|orientation|aspect-ratio|@container/.test(query), false, `${query}: would switch while the sheets are shown`);
	assert.deepEqual([...new Set(queries)].sort(), ['@media (forced-colors: active)', '@media (prefers-reduced-motion: reduce)', '@media print']);
	const rules = rulesOf(read('styles.module.css'));
	for (const name of ["[data-layout='narrow']", '[data-short]', '[data-touch]', '[data-tall]']) {
		assert.ok(rules.some((rule) => rule.selector.includes(`.pe-studio${name}`) || rule.selector.includes(name)), `${name} has rules`);
	}
	const studio = fs.readFileSync(new URL('../Studio/Studio.jsx', import.meta.url), 'utf8');
	for (const attribute of ['data-layout', 'data-short', 'data-touch', 'data-tall']) assert.ok(studio.includes(`${attribute}=`), `Studio.jsx writes ${attribute}`);
});

test('the page\'s rules while the step is open are for the screen and hang on the open step', () => {
	const rules = rulesOf(fs.readFileSync(PAGE_RULES, 'utf8'));
	assert.ok(rules.length >= 1);
	for (const rule of rules) {
		assert.ok(rule.media.length > 0 && rule.media.every((media) => /^@media screen\b/.test(media)), `${rule.selector}: for the screen only`);
		for (const part of rule.selector.split(',')) assert.match(part.trim(), /^html\[data-pe\]\[data-pe-studio(='tall')?\]( |$)/, `${part.trim()}: under the open step`);
	}
});
