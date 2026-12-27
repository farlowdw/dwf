/**
 * studioRows.test.mjs: the options step's rows and panel (../Studio/rows.jsx, ../Studio/Panel.jsx) and the
 * dialog's head (../Studio/Studio.jsx > Head) rendered on the server through the shared render hooks
 * (__tests__/renderHooks.mjs, with ./studioHooks.mjs for what only webpack loads), with a words table that marks
 * every text it gives ('w:<key>'):
 *   - one generic row per control kind, wired for assistive technology (radio groups, switches named by their
 *     row, a tile group with one tab stop, tick boxes), in the schema's groups and order;
 *   - a row shows only where it matters; an option made up here appears with no change to the step;
 *   - the starting points, "Custom" and "Reset"; the count in its three states; the paper beside it;
 *   - the long section list folds; ids are unique and every reference finds its element;
 *   - every text of the panel comes from the words (or is the page's own text, a number or a sign).
 * Clicks, keys and focus need a browser: the lab's proof walks them in real builds.
 * To change it: a new control kind, row or state of the panel gets a test here. Run with `node --test` on this
 * file in a site.
 */

import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

register('../../../__tests__/renderHooks.mjs', import.meta.url);
register('./studioHooks.mjs', import.meta.url);

const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const { KEYS, makeT } = await import('../../../lib/print/words.js');
const { GROUPS, OPTIONS, normalize, withPatch } = await import('../../../lib/print/options.js');
const { default: Panel } = await import('../Studio/Panel.jsx');
const { Head } = await import('../Studio/Studio.jsx');

/** Every key's text: 'w:<key>' and then its slots, so every text the panel shows can be traced to a key. */
const WORDS = Object.freeze({
	...Object.fromEntries(
		Object.entries(KEYS).map(([key, spec]) => {
			const slots = spec.params.map((slot) => ` {${slot}}`).join('');
			return [key, spec.plural ? { one: `w:${key}:one${slots}`, other: `w:${key}:other${slots}` } : `w:${key}${slots}`];
		}),
	),
	groupExtra: 'w:groupExtra',
});
const t = makeT(WORDS, { lang: 'en' });

/**
 * A page that has one of everything the rows ask about (`landscape`: a piece too wide for the upright
 * sheet in a browser that can turn one, which is what the landscape row asks once the engine reports it).
 */
const FULL = Object.freeze({
	has: {
		details: 2, tabs: 3, sections: 3, subsections: 2, cited: 1, links: 4, animations: 1, videos: 1, documents: 1, code: 3, editors: 0,
		tabLabels: [{ label: 'page:One', count: 2 }, { label: 'page:Two', count: 1 }, { label: 'page:Three', count: 1 }],
	},
	landscape: { namedPages: true, wide: 1 },
});
const PLAIN = Object.freeze({ has: { sections: 1, subsections: 0, tabLabels: [] } });

/** The page's sections, as dom.js > sectionsOf gives them. */
const sectionsOf = (count) => Array.from({ length: count }, (_, at) => ({ id: `s${at + 1}`, n: at + 1, label: `page:Section${at + 1}` }));

const options = (patch = {}) => normalize(patch, null, 'en-US');
const NO_ACT = Object.freeze({ choose() {}, preset() {}, reset() {}, print() {}, foldSections() {}, scrolled() {} });
const BASE = 'pe1';

function render(props = {}) {
	const html = renderToStaticMarkup(createElement(Panel, {
		base: BASE, t, options: options({ tabs: 'all' }), facts: FULL, siteDefaults: null, sections: sectionsOf(3), count: null, pending: false,
		exactBrowser: true, stacked: [], sectionsOpen: false, original: null, diagnostics: null, act: NO_ACT, ...props,
	}));
	return parse(html);
}

// ------------------------------------------------------------------ a small reader of the rendered markup

const VOID = new Set(['input', 'br', 'img', 'hr', 'meta', 'link']);
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#x27': "'", '#39': "'" };
const decode = (text) => text.replace(/&(amp|lt|gt|quot|#x27|#39);/g, (_, name) => ENTITIES[name]);

/** The markup as a tree: { tag, attrs, children, parent } for elements, { text, parent } for text. */
function parse(html) {
	const root = { tag: '#root', attrs: {}, children: [], parent: null };
	let at = root;
	for (const match of html.matchAll(/<(\/?)([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g)) {
		if (match[5] !== undefined) {
			at.children.push({ text: decode(match[5]), parent: at });
			continue;
		}
		const [, closing, tag, attrText, selfClosing] = match;
		if (closing) {
			assert.equal(at.tag, tag, `</${tag}> closes <${at.tag}>`);
			at = at.parent;
			continue;
		}
		const attrs = {};
		for (const attr of attrText.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) attrs[attr[1]] = attr[2] === undefined ? '' : decode(attr[2]);
		const element = { tag, attrs, children: [], parent: at };
		at.children.push(element);
		if (!selfClosing && !VOID.has(tag)) at = element;
	}
	assert.equal(at, root, 'every element is closed');
	return root;
}

/** Every element under `node` that passes `test`, in document order. */
function all(node, test) {
	const out = [];
	const visit = (element) => {
		for (const child of element.children || []) {
			if (child.tag === undefined) continue;
			if (test(child)) out.push(child);
			visit(child);
		}
	};
	visit(node);
	return out;
}
const one = (node, test, what) => {
	const found = all(node, test);
	assert.equal(found.length, 1, `exactly one ${what}`);
	return found[0];
};
const textOf = (node) => (node.text !== undefined ? node.text : node.children.map(textOf).join(''));
const texts = (node) => (node.text !== undefined ? [node.text] : node.children.flatMap(texts));
const hasClass = (name) => (element) => (element.attrs.class || '').split(' ').includes(name);
const withAttr = (name, value) => (element) => (value === undefined ? name in element.attrs : element.attrs[name] === value);
const closest = (node, test) => {
	for (let at = node.parent; at; at = at.parent) if (at.tag && test(at)) return at;
	return null;
};

// ------------------------------------------------------------------ the tests

test('one generic row per control kind: segments, a switch named by its row, tiles with one tab stop, tick boxes', () => {
	const panel = render();
	// segments: a radio group named by its row; the short form shown, the full name spoken
	const size = one(panel, (element) => element.attrs.role === 'radiogroup' && element.attrs['aria-labelledby'] === `${BASE}-l-size`, 'size group');
	const radios = all(size, withAttr('type', 'radio'));
	assert.deepEqual(radios.map((radio) => [radio.attrs.name, radio.attrs['data-opt'], radio.attrs.value, 'checked' in radio.attrs]), [
		['pe-size', 'size', 's', false], ['pe-size', 'size', 'm', true], ['pe-size', 'size', 'l', false],
	]);
	assert.equal(radios[0].attrs['aria-label'], 'w:optSizeS');
	assert.equal(textOf(radios[0].parent), 'w:optSizeSShort');
	assert.equal(textOf(one(panel, withAttr('id', `${BASE}-l-size`), 'size label')), 'w:optSize');
	// a switch: the whole row is its label; on is its first value
	const links = one(panel, (element) => element.attrs.role === 'switch' && element.attrs['data-opt'] === 'links', 'links switch');
	assert.deepEqual([links.attrs.type, links.attrs['data-on'], links.attrs['data-off'], 'checked' in links.attrs], ['checkbox', 'notes', 'off', true], 'on by default: its first value');
	const unnoted = render({ options: options({ tabs: 'all', links: 'off' }) });
	assert.equal('checked' in one(unnoted, (element) => element.attrs['data-opt'] === 'links', 'links switch').attrs, false, 'off: its second value');
	assert.equal(links.attrs['aria-labelledby'], `${BASE}-l-links`);
	assert.equal(links.attrs['aria-describedby'], `${BASE}-n-links`);
	const row = closest(links, hasClass('pe-s-row'));
	assert.equal(row.tag, 'label', 'a tap anywhere on the row turns the switch');
	assert.equal(textOf(one(row, withAttr('id', `${BASE}-n-links`), 'note')), 'w:optLinksNote');
	// tiles: one radio group named by its group's label, one tab stop on the chosen tile
	const tones = one(panel, hasClass('pe-s-tones'), 'tile group');
	assert.deepEqual([tones.attrs.role, tones.attrs['aria-labelledby']], ['radiogroup', `${BASE}-g-tone`]);
	const tiles = all(tones, hasClass('pe-s-tone'));
	assert.deepEqual(tiles.map((tile) => [tile.attrs.role, tile.attrs['data-tone'], tile.attrs['aria-checked'], tile.attrs.tabindex]), [
		['radio', 'light', 'true', '0'], ['radio', 'dark', 'false', '-1'],
	]);
	assert.equal(textOf(one(panel, withAttr('id', tiles[1].attrs['aria-labelledby']), 'tile name')), 'w:toneDark');
	assert.equal(textOf(one(panel, withAttr('id', tiles[1].attrs['aria-describedby']), 'tile hint')), 'w:toneDarkHint');
	// chips: a tick box for every tab name of the page, ticked while it prints
	const chips = one(panel, hasClass('pe-s-chips'), 'chips');
	assert.deepEqual([chips.attrs.role, chips.attrs['aria-labelledby']], ['group', `${BASE}-l-tabsOff`]);
	assert.deepEqual(all(chips, withAttr('data-tab')).map((box) => [box.attrs['data-tab'], 'checked' in box.attrs]), [['page:One', true], ['page:Two', true], ['page:Three', true]]);
	const off = render({ options: options({ tabs: 'all', tabsOff: ['page:Two'] }) });
	assert.deepEqual(all(off, withAttr('data-tab')).map((box) => 'checked' in box.attrs), [true, false, true]);
	// the checklist: the page's sections, ticked when chosen, with All and None saying what they act on
	const list = one(panel, (element) => element.attrs.role === 'group' && hasClass('pe-s-sections')(element), 'section list');
	assert.equal(list.attrs['aria-labelledby'], `${BASE}-l-sections`);
	assert.deepEqual(all(list, withAttr('data-section')).map((box) => box.attrs['data-section']), ['s1', 's2', 's3']);
	assert.equal(textOf(one(panel, withAttr('data-count'), 'count')), '3 / 3');
	assert.deepEqual(all(panel, withAttr('data-sections')).map((link) => [link.attrs['data-sections'], link.attrs['aria-label']]), [['all', 'w:optSectionsAllLabel'], ['none', 'w:optSectionsNoneLabel']]);
	const some = render({ options: options({ tabs: 'all', sections: ['s2'] }) });
	assert.deepEqual(all(some, withAttr('data-section')).map((box) => 'checked' in box.attrs), [false, true, false]);
	assert.equal(textOf(one(some, withAttr('data-count'), 'count')), '1 / 3');
});

test('every option with a control has its input on a page that has everything, read back by its key', () => {
	const panel = render();
	const keyed = new Set(all(panel, withAttr('data-opt')).map((input) => input.attrs['data-opt']));
	assert.ok(all(panel, withAttr('data-tone')).length === 2 && all(panel, withAttr('data-tab')).length === 3 && all(panel, withAttr('data-section')).length === 3);
	for (const entry of OPTIONS) {
		if (entry.control === 'none' || ['tone', 'tabsOff', 'sections'].includes(entry.key)) continue;
		assert.ok(keyed.has(entry.key), `${entry.key} is drawn`);
	}
});

test('the groups come in the schema\'s order, each named by its label', () => {
	const panel = render();
	const labels = all(panel, (element) => /^pe1-g-/.test(element.attrs.id || '')).map((element) => element.attrs.id.slice('pe1-g-'.length));
	assert.deepEqual(labels, GROUPS);
	for (const box of all(panel, (element) => hasClass('pe-s-group')(element) && element.attrs.role === 'group')) {
		assert.match(box.attrs['aria-labelledby'], /^pe1-g-/, 'a box of rows is named by its group');
	}
	assert.equal(textOf(one(panel, withAttr('id', `${BASE}-g-headFoot`), 'head and foot label')), 'w:groupHeadFoot');
});

test('a row shows only where it matters on this page: no code row on a page with no code', () => {
	const panel = render({ facts: PLAIN, options: options(), sections: sectionsOf(1) });
	const keyed = all(panel, withAttr('data-opt')).map((input) => input.attrs['data-opt']);
	for (const key of ['code', 'details', 'tabs', 'refs', 'links', 'anim', 'video', 'docs', 'breaks', 'tocDepth']) assert.equal(keyed.includes(key), false, `no ${key} row`);
	assert.equal(all(panel, withAttr('id', `${BASE}-g-code`)).length, 0, 'no code group at all');
	assert.equal(all(panel, withAttr('data-section')).length, 0, 'one section: no list');
	assert.ok(keyed.includes('toc') && keyed.includes('qr') && keyed.includes('size'));
});

test('an option made up here appears with no change to the step: a row in its group, a new group last', () => {
	const schema = [
		...OPTIONS,
		{ key: 'gutter', type: 'choice', values: ['narrow', 'wide'], default: 'narrow', group: 'page', control: 'segments', when: () => true, labelKey: 'optDensity', valueKeys: { narrow: 'optDensityRegular', wide: 'optDensityCompact' } },
		{ key: 'stamp', type: 'choice', values: ['on', 'off'], default: 'off', group: 'extra', control: 'switch', when: () => true, labelKey: 'optDate' },
		{ key: 'never', type: 'choice', values: ['a', 'b'], default: 'a', group: 'page', control: 'segments', when: () => false, labelKey: 'optInk' },
	];
	const panel = render({ schema, options: { ...options({ tabs: 'all' }), gutter: 'wide', stamp: 'off' } });
	const gutter = all(panel, withAttr('data-opt', 'gutter'));
	assert.deepEqual(gutter.map((radio) => [radio.attrs.value, 'checked' in radio.attrs]), [['narrow', false], ['wide', true]]);
	const pageBox = closest(gutter[0], (element) => element.attrs.role === 'group');
	assert.equal(pageBox.attrs['aria-labelledby'], `${BASE}-g-page`, 'in the page group\'s box');
	const stamp = one(panel, withAttr('data-opt', 'stamp'), 'made-up switch');
	assert.deepEqual([stamp.attrs.role, 'checked' in stamp.attrs], ['switch', false]);
	const labels = all(panel, (element) => /^pe1-g-/.test(element.attrs.id || '')).map((element) => element.attrs.id.slice('pe1-g-'.length));
	assert.deepEqual(labels, [...GROUPS, 'extra']);
	assert.equal(textOf(one(panel, withAttr('id', `${BASE}-g-extra`), 'new group label')), 'w:groupExtra');
	assert.equal(all(panel, withAttr('data-opt', 'never')).length, 0);
});

test('the starting points: each that holds is pressed (what prints, and a look); Custom where none does; Reset once anything differs', () => {
	const first = render({ options: options() });
	const presets = all(first, withAttr('data-preset'));
	assert.deepEqual(presets.map((preset) => [preset.attrs['data-preset'], preset.attrs['aria-pressed']]), [
		['screen', 'true'], ['complete', 'false'], ['compact', 'false'], ['ink', 'false'], ['large', 'false'],
	]);
	assert.equal(textOf(one(first, withAttr('id', presets[2].attrs['aria-labelledby']), 'name')), 'w:presetCompact');
	assert.equal(textOf(one(first, withAttr('id', presets[2].attrs['aria-describedby']), 'hint')), 'w:presetCompactHint');
	assert.ok('hidden' in one(first, withAttr('data-custom'), 'Custom').attrs, 'no Custom while a starting point holds');
	assert.ok('hidden' in one(first, withAttr('data-reset'), 'Reset').attrs, 'nothing to reset');
	// (a look the reader set: the page is as on screen still, and Reset takes the look back)
	const look = render({ options: withPatch(options(), { size: 's', ink: 'gray' }, null, 'en-US') });
	assert.deepEqual(all(look, withAttr('data-preset')).map((preset) => preset.attrs['aria-pressed']), ['true', 'false', 'false', 'false', 'false']);
	assert.ok('hidden' in one(look, withAttr('data-custom'), 'Custom').attrs);
	assert.equal('hidden' in one(look, withAttr('data-reset'), 'Reset').attrs, false, 'a look is a change: Reset shows though a starting point holds');
	// (the whole page in the compact look: two tiles lit, both named under the count)
	const both = render({ options: withPatch(options(), { details: 'open', tabs: 'all', anim: 'frames', density: 'compact', size: 's' }, null, 'en-US') });
	assert.deepEqual(all(both, withAttr('data-preset')).map((preset) => preset.attrs['aria-pressed']), ['false', 'true', 'true', 'false', 'false']);
	assert.ok('hidden' in one(both, withAttr('data-custom'), 'Custom').attrs);
	assert.match(textOf(one(both, withAttr('data-sum'), 'summary')), /^w:summary w:toneLight w:presetComplete \+ w:presetCompact$/);
	// (a choice of each changed: none holds)
	const own = render({ options: withPatch(options(), { size: 's', details: 'open' }, null, 'en-US') });
	assert.deepEqual(all(own, withAttr('data-preset')).map((preset) => preset.attrs['aria-pressed']), ['false', 'false', 'false', 'false', 'false']);
	assert.equal('hidden' in one(own, withAttr('data-custom'), 'Custom').attrs, false);
	assert.equal('hidden' in one(own, withAttr('data-reset'), 'Reset').attrs, false);
	assert.match(textOf(one(own, withAttr('data-sum'), 'summary')), /^w:summary w:toneLight w:presetCustom$/);
});

test('the count: nothing until known; exact or "about"; dimmed and unspoken while the next is on its way', () => {
	const status = (panel) => one(panel, withAttr('role', 'status'), 'status');
	const est = (panel) => one(panel, hasClass('pe-s-est'), 'estimate');
	const none = render();
	assert.equal(textOf(status(none)), '', 'no number before the first count, and none for a count of nothing');
	assert.deepEqual([status(none).attrs['aria-live'], status(none).attrs['aria-atomic']], ['polite', 'true']);
	assert.equal(textOf(status(render({ count: { sheets: 0, exact: false, converged: false } }))), '');
	const exact = render({ count: { sheets: 4, exact: true, converged: true } });
	assert.equal(textOf(status(exact)), 'w:sheetCount:other 4');
	assert.equal(textOf(one(exact, withAttr('data-est'), 'number')), '4');
	assert.ok('data-exact' in est(exact).attrs);
	const onePage = render({ count: { sheets: 1, exact: true, converged: true } });
	assert.equal(textOf(status(onePage)), 'w:sheetCount:one 1', 'one sheet takes the form for one');
	const about = render({ count: { sheets: 4, exact: false, converged: true } });
	assert.equal(textOf(status(about)), 'w:sheetCountAbout:other 4');
	assert.equal('data-exact' in est(about).attrs, false);
	const pending = render({ count: { sheets: 4, exact: true, converged: true }, pending: true });
	assert.ok('data-pending' in est(pending).attrs);
	assert.equal(status(pending).attrs['aria-busy'], 'true', 'the last count stands, unspoken, until the next lands');
	assert.equal(all(exact, hasClass('pe-s-approx')).length, 0, 'a browser that counts exactly needs no note');
	assert.equal(textOf(one(render({ exactBrowser: false }), hasClass('pe-s-approx'), 'note')), 'w:approxNote');
});

test('the paper is beside the count, named and with its note as a tooltip, and in no group', () => {
	const panel = render();
	const paper = one(panel, (element) => element.attrs.role === 'radiogroup' && element.attrs['data-key'] === 'paper', 'paper');
	assert.deepEqual([paper.attrs['aria-label'], paper.attrs.title], ['w:optPaper', 'w:optPaperNote']);
	assert.ok(closest(paper, hasClass('pe-s-est')), 'in the foot');
	assert.equal(closest(paper, hasClass('pe-s-group')), null);
	assert.deepEqual(all(paper, withAttr('type', 'radio')).map((radio) => [radio.attrs.value, 'checked' in radio.attrs]), [['letter', true], ['a4', false]]);
});

test('from 14 sections the list starts folded behind its heading; it never scrolls inside the panel', () => {
	const thirteen = render({ sections: sectionsOf(13) });
	assert.equal(all(thirteen, hasClass('pe-s-fold')).length, 0);
	assert.equal('hidden' in closest(one(thirteen, hasClass('pe-s-sections'), 'list'), hasClass('pe-s-group')).attrs, false);
	const folded = render({ sections: sectionsOf(14), facts: { has: { ...FULL.has, sections: 14 } } });
	const fold = one(folded, hasClass('pe-s-fold'), 'fold button');
	assert.equal(fold.attrs['aria-expanded'], 'false');
	const box = one(folded, withAttr('id', fold.attrs['aria-controls']), 'folded box');
	assert.ok('hidden' in box.attrs);
	assert.equal(all(box, withAttr('data-section')).length, 14);
	const open = render({ sections: sectionsOf(14), facts: { has: { ...FULL.has, sections: 14 } }, sectionsOpen: true });
	assert.equal(one(open, hasClass('pe-s-fold'), 'fold button').attrs['aria-expanded'], 'true');
	assert.equal('hidden' in one(open, withAttr('id', fold.attrs['aria-controls']), 'box').attrs, false);
});

test('the embedded PDF\'s own file is named under its row, and the report tool has its place under the choices', () => {
	const panel = render({ original: '/files/lab.pdf', diagnostics: createElement('i', { 'data-lab': 'diag' }) });
	const link = one(panel, (element) => element.tag === 'a' && element.attrs.href === '/files/lab.pdf', 'link');
	assert.equal(closest(link, hasClass('pe-s-original')).parent.attrs['aria-labelledby'], `${BASE}-g-paperForms`);
	assert.equal(link.attrs.rel, 'noopener noreferrer');
	const slot = closest(one(panel, withAttr('data-lab', 'diag'), 'diagnostics'), hasClass('pe-s-diag'));
	assert.ok(slot);
	// The tool does not push the choices away: it is not among them, and comes after them, before the foot.
	assert.equal(closest(slot, hasClass('pe-s-body')), null, 'not inside the scrolling choices');
	const order = all(panel, (element) => ['pe-s-body', 'pe-s-diag', 'pe-s-foot'].some((name) => hasClass(name)(element))).map((element) => element.attrs.class);
	assert.deepEqual(order, ['pe-s-body', 'pe-s-diag', 'pe-s-foot']);
	// The preview is the dialog's, beside the panel (Studio.jsx): the panel has no place for it.
	const bare = render();
	assert.equal(all(panel, hasClass('pe-s-preview')).length + all(bare, hasClass('pe-s-preview')).length, 0);
	assert.equal(all(bare, hasClass('pe-s-diag')).length + all(bare, hasClass('pe-s-original')).length, 0);
});

test('the head: the heading that names the dialog takes the focus but no Tab stop; Close and the handle are named', () => {
	for (const tall of [false, true]) {
		const head = parse(renderToStaticMarkup(createElement(Head, { base: BASE, t, tall, grab: {}, onClose() {} })));
		const heading = one(head, (element) => element.tag === 'h2', 'heading');
		assert.deepEqual([heading.attrs.id, heading.attrs.tabindex, textOf(heading)], [`${BASE}-title`, '-1', 'w:studioTitle']);
		assert.equal(one(head, hasClass('pe-s-close'), 'close').attrs['aria-label'], 'w:studioClose');
		const grab = one(head, hasClass('pe-s-grab'), 'handle');
		assert.deepEqual([grab.attrs['aria-label'], grab.attrs['aria-pressed']], ['w:studioTall', String(tall)]);
		assert.equal(one(head, (element) => element.tag === 'svg', 'cross').attrs['aria-hidden'], 'true');
	}
});

test('ids are unique, and every name, description and control a node points to is there', () => {
	const props = { sections: sectionsOf(14), facts: { has: { ...FULL.has, sections: 14 } }, original: '/files/lab.pdf', count: { sheets: 3, exact: true, converged: true } };
	const markup = renderToStaticMarkup(createElement(Head, { base: BASE, t, tall: false, grab: {}, onClose() {} }))
		+ renderToStaticMarkup(createElement(Panel, { base: BASE, t, options: options({ tabs: 'all' }), siteDefaults: null, pending: false, exactBrowser: true, act: NO_ACT, ...props }));
	const tree = parse(markup);
	const ids = all(tree, withAttr('id')).map((element) => element.attrs.id);
	assert.equal(new Set(ids).size, ids.length, `no id twice: ${ids.filter((id, at) => ids.indexOf(id) !== at)}`);
	for (const element of all(tree, () => true)) {
		for (const name of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
			if (!(name in element.attrs)) continue;
			for (const id of element.attrs[name].split(' ')) assert.ok(ids.includes(id), `${name}="${id}" finds its element`);
		}
	}
	const radios = all(tree, withAttr('type', 'radio'));
	const groups = new Set(radios.map((radio) => radio.attrs.name));
	for (const name of groups) assert.equal(new Set(radios.filter((radio) => radio.attrs.name === name).map((radio) => radio.attrs.value)).size, radios.filter((radio) => radio.attrs.name === name).length, name);
});

test('every text of the panel comes from the words, or is the page\'s own text, a number or a sign', () => {
	const props = { sections: sectionsOf(14), facts: { has: { ...FULL.has, sections: 14 } }, original: '/files/lab.pdf', count: { sheets: 3, exact: false, converged: true }, exactBrowser: false };
	const tree = parse(renderToStaticMarkup(createElement(Head, { base: BASE, t, tall: false, grab: {}, onClose() {} })) + renderToStaticMarkup(createElement(Panel, {
		base: BASE, t, options: withPatch(options({ tabs: 'all' }), { sections: ['s1'] }, null, 'en-US'), siteDefaults: null, pending: false, act: NO_ACT, ...props,
	})));
	for (const text of texts(tree)) {
		const bare = text.trim();
		if (bare === '' || /^[\d\s/·]+$/.test(bare)) continue;
		assert.match(bare, /^(w:|page:)/, `"${bare}" is a word from the words file or the page's own`);
	}
	for (const element of all(tree, () => true)) {
		// (data-t is also the tone a little sheet is drawn in: a value, not a text)
		for (const name of ['aria-label', 'title', ...(element.tag === 'span' ? ['data-t'] : [])]) {
			if (name in element.attrs) assert.match(element.attrs[name], /^(w:|page:)/, `${name}="${element.attrs[name]}"`);
		}
	}
});
