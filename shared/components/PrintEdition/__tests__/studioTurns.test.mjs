/**
 * studioTurns.test.mjs: how the options step treats the wide pieces a reader turns with the turn buttons in the
 * margins of the papers (drawn by shared/lib/print/preview/pager.js, named by ../Studio/Preview.jsx), with no
 * browser:
 *   - Reset (../Studio/Studio.jsx > resetPatch) gives every row its default, keeps the tone and the paper,
 *     and sets the turned pieces upright as an empty list: an empty list makes measure/landscape.js forget the
 *     page's turns for the session, where "none given" (null) would bring them back from that memory;
 *   - the Reset link (../Studio/schema.js > resetShown) counts that empty list as the page as it first was, and
 *     any turned or kept-upright piece as a choice to take back, also when the turns come from the session's
 *     memory after a reload (../Studio/Studio.jsx > panelOptions: the panel sees the list the last count used);
 *   - the turn buttons stand on the papers, in every layout of the step: the stylesheet every page loads
 *     (css/print/_preview.scss) draws them, with a finger's room where the dialog says touch, the dialog's
 *     light and dark look, forced colours and reduced motion, and holds no rule of the step (no row of switches
 *     under the bar any more: the step's own narrow rules for it, in Studio/styles.module.css, match nothing);
 *   - that finger's room is 44 px across and centred on the button, reckoned from the stylesheet's own numbers
 *     as the browser places an absolute box: from inside the button's border (boxOn).
 * Clicks, keys, focus, the count and the PDF need a browser, and are not checked here.
 * To change it: a new rule about turned pieces in the step gets a case here. Run with `node --test` on this file.
 */

import { register } from 'node:module';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

register('../../../__tests__/renderHooks.mjs', import.meta.url);
register('./studioHooks.mjs', import.meta.url);

const { normalize, withPatch } = await import('../../../lib/print/options.js');
const { panelOptions, resetPatch } = await import('../Studio/Studio.jsx');
const { heldPresets, resetShown } = await import('../Studio/schema.js');

/** The declarations of the rule of `rules` (comments out) written for exactly `selector`, at the start of a line: { property: value }. */
function declarationsOf(rules, selector) {
	const found = new RegExp(`(?:^|\\n)${selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\{([^}]*)\\}`).exec(rules);
	assert.ok(found, `a rule for ${selector}`);
	const pairs = found[1].split(';').map((one) => one.trim()).filter(Boolean);
	return Object.fromEntries(pairs.map((one) => [one.slice(0, one.indexOf(':')).trim(), one.slice(one.indexOf(':') + 1).trim()]));
}

/** A length of the stylesheet in px, as the browser computes it: px, plain numbers, the custom properties in `vars`, shares of `whole` (%), and calc()'s + - * / and brackets. */
function lengthOf(text, vars, whole = Number.NaN) {
	const source = text.replace(/var\((--[\w-]+)\)/g, (unused, name) => {
		assert.ok(name in vars, `${name} is set`);
		return `(${vars[name]})`;
	});
	const tokens = source.replace(/calc\(/g, '(').match(/\d*\.?\d+(?:px|%)?|[-+*/()]|\S+/g) || [];
	let at = 0;
	const factor = () => {
		const token = String(tokens[at++]);
		if (token === '(') {
			const value = sum();
			assert.equal(tokens[at++], ')', `${text}: its brackets`);
			return value;
		}
		if (token === '-') return -factor();
		assert.match(token, /^\d*\.?\d+(px|%)?$/, `${text}: px, a number or a share`);
		return token.endsWith('%') ? (Number.parseFloat(token) / 100) * whole : Number.parseFloat(token);
	};
	const product = () => {
		let value = factor();
		while (tokens[at] === '*' || tokens[at] === '/') value = tokens[at++] === '*' ? value * factor() : value / factor();
		return value;
	};
	function sum() {
		let value = product();
		while (tokens[at] === '+' || tokens[at] === '-') value = tokens[at++] === '+' ? value + product() : value - product();
		return value;
	}
	const value = sum();
	assert.equal(at, tokens.length, `${text}: read to its end`);
	return value;
}

/**
 * Where an absolute box (its declarations: one `inset`, or top, left, width, height and their margins) stands on
 * an element `size` px square with a border of `border` px: { left, top, width, height } in px from the element's
 * border box. As the browser places it: the inset, the shares and the place are measured from the padding box,
 * inside the border.
 */
function boxOn(declared, vars, size, border) {
	const inner = size - 2 * border;
	const of = (name) => (name in declared ? lengthOf(declared[name], vars, inner) : 0);
	if ('inset' in declared) {
		const inset = lengthOf(declared.inset, vars, inner);
		return { left: border + inset, top: border + inset, width: inner - 2 * inset, height: inner - 2 * inset };
	}
	return { left: border + of('left') + of('margin-left'), top: border + of('top') + of('margin-top'), width: of('width'), height: of('height') };
}

test('Reset: every row back to its default, the tone and the paper kept, the turned pieces upright as an empty list', () => {
	const chosen = normalize({ tone: 'dark', paper: 'a4', density: 'compact', wide: 'landscape', turned: ['#a/table[1]', '!#b/div[2]'], sections: ['b'], details: 'open', tabs: 'all', anim: 'frames', docs: 'pages' }, null, 'en-US');
	const patch = resetPatch(chosen, null);
	assert.deepEqual([patch.details, patch.tabs, patch.anim, patch.docs], ['asis', 'active', 'still', 'card'], 'what of the page prints goes back to what the page shows');
	assert.deepEqual(patch.turned, [], 'an empty list, never null: null would read the page\'s turns back from the memory');
	assert.equal(patch.tone, 'dark');
	assert.equal(patch.paper, 'a4');
	assert.equal(patch.density, 'regular');
	assert.equal(patch.wide, 'fit', 'the option goes back to its default too');
	assert.equal(patch.sections, null, 'every section, as the page first had them');
	const after = withPatch(chosen, patch, null, 'en-US');
	assert.deepEqual(Array.from(after.turned), []);
	assert.deepEqual(heldPresets(after, null), ['screen']);
	assert.equal(resetShown(after, null), false, 'the link goes once it is used');
});

test('the Reset link: an empty list of turned pieces is the page as it first was; a turned or kept piece is a choice', () => {
	const first = normalize({}, null, 'en-US');
	assert.equal(resetShown(first, null), false);
	assert.equal(resetShown(withPatch(first, { turned: [] }, null, 'en-US'), null), false, 'after Reset the link goes');
	assert.equal(resetShown(withPatch(first, { turned: ['#a/table[1]'] }, null, 'en-US'), null), true, 'a piece the reader turned');
	assert.equal(resetShown(withPatch(first, { turned: ['!#a/table[1]'] }, null, 'en-US'), null), true, 'a piece kept upright against the option');
	assert.equal(resetShown(withPatch(first, { sections: [] }, null, 'en-US'), null), true, 'an empty list of sections stays a choice');
});

test('the turn buttons are drawn on the papers by the stylesheet every page loads, which holds no rule of the step', () => {
	const preview = readFileSync(new URL('../../../css/print/_preview.scss', import.meta.url), 'utf8');
	const rules = preview.replace(/\/\*[\s\S]*?\*\//g, '');
	assert.equal(/\.pe-studio|\.pe-s-/.test(rules), false, 'the stylesheet every page loads holds no rule of the step');
	assert.equal(rules.includes('.pe-preview-turns'), false, 'no row of switches under the bar');
	const turner = /\n\.pe-preview-turner \{([^}]*)\}/.exec(rules);
	assert.ok(turner, 'a rule for the turn button');
	assert.match(turner[1], /--pe-turner-size: \d+px;/);
	assert.match(turner[1], /position: absolute;/, 'placed by the pager in the margin of its paper');
	assert.match(turner[1], /pointer-events: auto;/, 'pressed through the layer that lets the wheel and the finger through');
	assert.match(rules, /\[data-touch\] \.pe-preview-turner \{\s*--pe-turner-size: 32px;/, 'larger where the dialog says touch');
	assert.match(rules, /\[data-ui='dark'\] \.pe-preview \{[^}]*--pe-turner-ink:/, 'its ink follows the dialog\'s dark look');
	assert.match(rules, /\.pe-preview-turner\[aria-pressed='true'\] \{/, 'pressed while its piece is turned');
	assert.match(rules, /@media \(forced-colors: active\) \{[\s\S]*\.pe-preview-turner \{/, 'in forced colours too');
	assert.match(rules, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*\.pe-preview-turner \{\s*transition: none;/, 'and without motion where the reader asks for none');
	assert.match(rules, /\.pe-preview-outline \{/, 'hover or focus outlines the piece');
});

test("where the dialog says touch, a finger's room 44 px across, centred on the turn button, takes the touch", () => {
	const rules = readFileSync(new URL('../../../css/print/_preview.scss', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
	const button = declarationsOf(rules, '.pe-preview-turner');
	const touch = declarationsOf(rules, '[data-touch] .pe-preview-turner');
	const custom = (declared) => Object.fromEntries(Object.entries(declared).filter(([name]) => name.startsWith('--')));
	const vars = { ...custom(button), ...custom(touch) };
	assert.equal(button['box-sizing'], 'border-box', 'the button\'s size holds its border');
	assert.equal(button.position, 'absolute', 'the room is placed on the button');
	const size = lengthOf(button.width, vars);
	assert.equal(lengthOf(button.height, vars), size, 'a square button');
	const border = lengthOf(button.border.split(/\s+/)[0], vars);
	const room = boxOn(declarationsOf(rules, '[data-touch] .pe-preview-turner::after'), vars, size, border);
	assert.deepEqual(room, { left: (size - 44) / 2, top: (size - 44) / 2, width: 44, height: 44 }, `the room on a ${size} px button with a ${border} px border`);
	// (an inset is measured inside the border: the rule this replaced, an inset of (size - 44 px) / 2, made a room of 42 px)
	assert.equal(boxOn({ inset: 'calc((var(--pe-turner-size) - 44px) / 2)' }, vars, size, border).width, 42);
});

test('after a reload the turns come from the memory, not the options: the panel sees the list the last count used, so Reset shows', () => {
	const reopened = normalize({}, null, 'en-US');
	assert.equal(reopened.turned, null, 'a page\'s own choice is never kept with the session\'s options');
	const seen = panelOptions(reopened, ['#a/table[1]']);
	assert.deepEqual(seen.turned, ['#a/table[1]']);
	assert.equal(resetShown(seen, null), true);
	assert.equal(panelOptions(reopened, []), reopened, 'nothing turned: the options as they are');
	const afterReset = withPatch(reopened, { turned: [] }, null, 'en-US');
	assert.equal(resetShown(panelOptions(afterReset, []), null), false, 'after Reset the count used an empty list: the link goes');
	const given = withPatch(reopened, { turned: ['!#b/div[2]'] }, null, 'en-US');
	assert.equal(panelOptions(given, ['!#b/div[2]']), given, 'a list in the options stands as it is');
});
