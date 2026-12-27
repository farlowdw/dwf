/**
 * components-css.test.mjs: what the print stylesheet says of the sites' components (shared/css/print/_components.scss,
 * and of tabs _dropdowns-tabs.scss), read as text: that their small print takes an ink of the edition's that can be read
 * on the sheet, in either tone; that the UI library's text component takes the edition's type, each variant its own; that
 * the rule beside a set of tabs ends with the last line of what prints. How a component looks on a sheet is for a real
 * page. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new rule of that partial that must hold for every page is a case here; the inks are read from _tones.scss.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast } from '../fit/colours.js';

/** A partial's rules: [{ selector, body }], comments left out. */
const rulesOf = (name) => Array.from(readFileSync(new URL(`../../../css/print/${name}.scss`, import.meta.url), 'utf8').replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g), ([, selector, body]) => ({ selector: selector.trim().replace(/\s+/g, ' '), body }));

/** A colour written with a sign (#6b7280, #fff) as its three parts. */
function hex(text) {
	const full = text.length === 4 ? text.replace(/[^#]/g, '$&$&') : text;
	const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(full.slice(at, at + 2), 16));
	return { r, g, b, a: 1 };
}

/** The value a property has in the first rule for a selector. */
function valueOf(rules, selector, property) {
	const rule = rules.find((one) => one.selector === selector && one.body.includes(`${property}:`));
	return rule && new RegExp(`${property}:\\s*([^;]+);`).exec(rule.body)[1].trim();
}

test('the grey of a component\'s small print is the edition\'s quiet ink, and that can be read on the sheet in either tone', () => {
	const ink = /^var\((--pe-[\w-]+)\)$/.exec(valueOf(rulesOf('_components'), 'html[data-pe] .theme-doc-markdown', '--ifm-color-emphasis-600'));
	assert.ok(ink, 'an ink of the edition');
	const tones = rulesOf('_tones');
	const light = [valueOf(tones, 'html[data-pe]', ink[1]), valueOf(tones, 'html[data-pe]', '--pe-sheet')];
	assert.ok(contrast(hex('#8d949e'), hex('#ffffff')) < 3.2, 'what the scale has there on the screen');
	assert.ok(contrast(hex(light[0]), hex(light[1])) >= 4.5, `${light.join(' on ')}`);
	const dark = [valueOf(tones, "html[data-pe][data-pe-tone='dark']", ink[1]), '#15181d'];
	assert.ok(contrast(hex(dark[0]), hex(dark[1])) >= 4.5, `${dark.join(' on ')}`);
});

test('the UI library\'s text component takes the edition\'s type: body text a paragraph\'s, each heading variant that of its level', () => {
	const rules = rulesOf('_components').map(({ selector, body }) => ({ selectors: selector.split(',').map((one) => one.trim()), body }));
	/** What the rules for an element of this tag and variant come to, the later winning. */
	const lookOf = (tag, variant) => {
		const look = {};
		for (const { selectors, body } of rules) {
			if (!selectors.some((one) => new RegExp(`(^| )(${tag})?\\.MuiTypography-${variant}$`).test(one))) continue;
			for (const [, name, value] of body.matchAll(/([\w-]+):\s*([^;]+);/g)) look[name] = value.trim();
		}
		return look;
	};
	for (const variant of ['body1', 'body2', 'subtitle1', 'subtitle2']) {
		const { 'font-family': family, 'font-size': size, 'line-height': leading, margin } = lookOf('div', variant);
		assert.deepEqual([family, size, leading, margin], ['var(--pe-text)', '1em', 'var(--pe-leading)', '0 0 var(--pe-gap)'], variant);
		assert.equal(lookOf('span', variant).margin, undefined, `${variant}: a label in a line is no paragraph`);
	}
	const levels = { h1: 'h2', h2: 'h2', h3: 'h3', h4: 'h4', h5: 'h5', h6: 'h6' };
	for (const [variant, level] of Object.entries(levels)) {
		const look = lookOf('div', variant);
		assert.equal(look['font-size'], `var(--pe-${level}-size)`, variant);
		assert.deepEqual([look['font-family'], look['font-weight'], look['break-after']], ['var(--pe-head)', '600', 'avoid'], variant);
	}
	// (small print is text; a label over a piece is one of the edition's labels, whoever named it)
	assert.equal(lookOf('span', 'caption')['font-family'], 'var(--pe-text)');
	assert.equal(lookOf('span', 'overline')['font-family'], 'var(--pe-sans)');
	const named = rules.filter(({ selectors }) => selectors.some((one) => one.includes("[class*='overline_']")));
	assert.deepEqual(named.map(({ body }) => /font-family:\s*([^;]+);/.exec(body)[1].trim()), ['var(--pe-sans)'], 'a site\'s own label of that name');
	assert.deepEqual(lookOf('a', 'inherit'), {}, 'the variant that inherits has nothing of its own: it may stand in code');
});

test('the room under a tab\'s panel is only there where another panel prints under it, so the rule beside a set ends with its last line', () => {
	// (the room's size: the panel's own where the engine drew it smaller, the edition's otherwise)
	const ROOM = 'var(--pe-panel-room, var(--pe-panel-gap))';
	const room = [];
	const margins = [];
	for (const { selector, body } of rulesOf('_dropdowns-tabs')) {
		if (!/\[role='tabpanel'\](?![^ ]*::)[^ >]*(\(.*\))?$/.test(selector)) continue;
		for (const [, name, value] of body.matchAll(/(padding(?:-bottom)?):\s*([^;]+);/g)) {
			const whole = value.replace('!important', '').trim();
			// (a room written with a fallback is one value: it is not split at the blank inside its brackets)
			const parts = whole.startsWith('var(') ? [whole] : whole.split(/ +/);
			const below = name === 'padding' ? parts[2] ?? parts[0] : parts[0];
			if (below !== '0') room.push({ selector, below });
		}
		for (const [, value] of body.matchAll(/margin-bottom:\s*([^;]+);/g)) margins.push({ selector, below: value.replace('!important', '').trim() });
	}
	assert.deepEqual(room.map(({ below }) => below), [ROOM], 'one rule gives it');
	const [{ selector }] = room;
	assert.match(selector, /^html\[data-pe\]\[data-pe-tabs='all'\] /, 'a set that prints its open tab alone has no panel under it, whichever tab is open');
	assert.match(selector, /:has\(~ \[role='tabpanel'\]:not\(\[data-pe-skip\]\)\)$/, 'and a tab the reader left out is no panel under it');
	assert.match(selector, /\[role='tabpanel'\]:not\(\[data-pe-tab-end\]\)/, 'before a panel that opens the next sheet the room is margin');
	// The room has one size whichever it stands as: a hole's squeeze writes the panel's own room, and the mark may go
	// right after (the block that came back brought the next panel with it). A margin written then stood under the
	// whole padding, and the hole that was told closed stood open.
	assert.deepEqual(margins, [{ selector: "html[data-pe] .tabs-container [role='tabpanel'][data-pe-tab-end]", below: ROOM }], 'the margin of a panel that ends its sheet is the same room');
	assert.match(readFileSync(new URL('../../../css/print/_dropdowns-tabs.scss', import.meta.url), 'utf8'), /@property --pe-panel-room \{ syntax: '\*'; inherits: false; \}/, 'the room is the panel\'s own: a set of tabs inside it keeps its own');
});
