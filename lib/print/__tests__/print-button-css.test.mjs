/**
 * print-button-css.test.mjs: the print icon's stylesheet (shared/css/print/_button.scss) held against what a site's
 * BUILD does to it, and against the rules of Docusaurus that it stands beside. The icon is the one part of the print
 * edition that is drawn on every printable page while nobody prints, in the site's one stylesheet, among the site's
 * own rules; so its rules must hold by their weight, never by their place:
 *   - a build merges equal declarations of different rules into one rule, which may stand before the rule it came
 *     from. A declaration that followed `all: unset` in the same rule was wiped by it in built sites (the icon lost
 *     its border on one site and was 2px larger on the others). The reset stands alone now, and every rule that
 *     draws the icon outweighs it;
 *   - the rule that gives the element after a title's icon no top margin stands in for Docusaurus's `header + *`
 *     and must weigh what that weighs: heavier, it took away the room a site's own element keeps above itself;
 *   - a doc's text box is .markdown as a blog post's is, so a post's rules must not match a doc (the post's `top`
 *     won there, and the icon stood 5px low);
 *   - the rules for a narrow window must outweigh the rules for a wide one;
 *   - nothing but the icon's own look may hold while the print edition is on, or on paper: every rule that touches
 *     the page stands inside @media screen and asks for an html without data-pe.
 *
 *   The tools are the site's own (printCss.mjs, siteTools). Where they are not found (this folder by itself) every
 *   test here is skipped. What no test here sees: the numbers themselves (how high the icon sits on each kind of
 *   title line). They are measured in a browser on a built site, against the first line of the title.
 *
 * HOW TO CHANGE IT
 *   A new rule for the icon: name the element in it (button.pe-print-btn) or give it more weight than the reset, and
 *   put it inside @media screen under html:not([data-pe]) when it touches anything but the icon. A new @media in the
 *   stylesheet: MEDIA. What the built icon must keep: KEPT. Docusaurus's rule is read from the installed theme
 *   (docusaurusRule); where the theme is not found, the rule as theme-classic 3 writes it stands in.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { rulesIn, said, siteTools, weight } from './printCss.mjs';

const { missing, partial, parse, built } = siteTools();
const skip = missing.length > 0 ? `not found beside the site's Docusaurus: ${missing.join(', ')}` : false;

/** The @media blocks the stylesheet may hold, beside the rules that stand in none. */
const MEDIA = [/^screen$/, /^screen and \(max-width: \d+px\)$/, /^print$/, /^\(prefers-reduced-motion: reduce\)$/];

/** What the icon's own rule says and a build must leave it: the declarations a site's stylesheet is likeliest to say too. */
const KEPT = ['box-sizing', 'border', 'border-radius', 'cursor', 'width', 'height', 'display', 'position', 'float'];

/** Docusaurus's own rule for the element after a doc's title (theme-classic, DocItem/Layout): as installed, else as theme-classic 3 writes it. */
function docusaurusRule() {
	try {
		const theme = dirname(createRequire(import.meta.url).resolve('@docusaurus/theme-classic/package.json'));
		const css = readFileSync(join(theme, 'lib/theme/DocItem/Layout/styles.module.css'), 'utf8');
		const found = rulesIn(css).find((rule) => /header\s*\+\s*\*$/.test(rule.selector.trim()) && said(rule, 'margin-top'));
		if (found) return found.selector.trim();
	} catch {
		// the theme is not within reach from here: the rule as theme-classic 3 writes it stands in
	}
	return '.docItemContainer header + *';
}

/** The icon's rules as Sass writes them, the part for narrow windows apart. */
function sheets() {
	const css = partial('_button.scss');
	const at = css.indexOf('@media screen and (max-width');
	assert.ok(at > 0, 'the stylesheet has its part for narrow windows');
	const end = css.indexOf('\n}\n', at) + 3;
	return { css, wide: css.slice(0, at) + css.slice(end), narrow: css.slice(at, end) };
}

/** A selector as its compounds, each with the combinator that follows it ('' after the last); brackets are kept whole. */
function compounds(selector) {
	const parts = [];
	let depth = 0;
	let from = 0;
	const text = selector.trim();
	for (let i = 0; i < text.length; i += 1) {
		const c = text[i];
		if (c === '(' || c === '[') depth += 1;
		else if (c === ')' || c === ']') depth -= 1;
		else if (depth === 0 && /[\s>+~]/.test(c)) {
			let end = i;
			while (end < text.length && /[\s>+~]/.test(text[end])) end += 1;
			parts.push({ compound: text.slice(from, i), then: text.slice(i, end).trim() || ' ' });
			from = end;
			i = end - 1;
		}
	}
	parts.push({ compound: text.slice(from), then: '' });
	return parts;
}

/** A compound without what its :has() says, which is about other elements. */
function own(compound) {
	let text = compound;
	for (let at = text.indexOf(':has('); at >= 0; at = text.indexOf(':has(')) {
		let depth = 0;
		let end = at + 4;
		for (; end < text.length; end += 1) {
			if (text[end] === '(') depth += 1;
			else if (text[end] === ')' && (depth -= 1) === 0) break;
		}
		text = text.slice(0, at) + text.slice(end + 1);
	}
	return text;
}

const names = (compound) => /\.pe-print-btn(?![\w-])/.test(own(compound));

/** True where a rule is about the icon itself: its last compound names the icon's class (in :where() or :is() too), and no part of it. */
const isIcon = (selector) => {
	const last = compounds(selector).at(-1).compound;
	return names(last) && !/::?(?:before|after)\b/.test(last);
};

/** True where a rule is about the icon or a part of it: its picture, its tooltip. */
const isIconOrPart = (selector) => {
	const parts = compounds(selector);
	return names(parts.at(-1).compound) || (parts.length > 1 && parts.at(-1).compound === 'svg' && parts.at(-2).then === ' ' && names(parts.at(-2).compound));
};

/** True where a rule is about an element that comes after the icon, as its sibling. */
const isAfterIcon = (selector) => compounds(selector).some(({ compound, then }) => names(compound) && (then === '+' || then === '~'));

test('the reset stands in a rule of its own, and every rule that draws the icon outweighs it or insists', { skip }, () => {
	const rules = rulesIn(sheets().css);
	const resets = rules.filter((rule) => said(rule, 'all'));
	assert.deepEqual(resets.map((rule) => rule.selector.trim()), ['.pe-print-btn'], 'one reset, on the class alone');
	assert.equal(resets[0].body.replace(/\s/g, ''), 'all:unset;', 'and nothing else in its rule');
	const light = rules.filter((rule) => rule !== resets[0] && isIcon(rule.selector) && weight(rule.selector) <= weight('.pe-print-btn'));
	// (a rule as light as the reset may only say things that insist: paper's `display: none !important`)
	for (const rule of light) {
		const says = rule.body.split(';').map((one) => one.trim()).filter(Boolean);
		assert.ok(says.length > 0 && says.every((one) => /!important$/.test(one)), `${rule.selector.trim()} { ${rule.body.trim()} } weighs no more than the reset and does not insist`);
	}
	assert.ok(rules.some((rule) => rule.selector.trim() === 'button.pe-print-btn' && said(rule, 'box-sizing')), 'the look names the element');
	// (the check knows the icon in :where() and :is() too, where it weighs nothing or no more than the reset)
	assert.ok(isIcon(':where(.pe-print-btn)') && isIcon('html :is(.pe-print-btn):hover') && !isIcon('.a:has(> .pe-print-btn)') && !isIcon('button.pe-print-btn::after'));
});

/** What a plain icon (a button with the class, outside any title) is told for a property in a stylesheet's text: the heaviest rule's word, the later of two equal ones. */
function toldThePlainIcon(css, property) {
	const plain = new Map([['*', 0], ['.pe-print-btn', 100], ['button.pe-print-btn', 101]]);
	let best = null;
	let at = 0;
	parse(css).each((node) => {
		if (node.type !== 'rule') return;
		at += 1;
		for (const selector of node.selectors) {
			if (!plain.has(selector.trim())) continue;
			node.each((decl) => {
				if (decl.type !== 'decl' || (decl.prop !== property && decl.prop !== 'all')) return;
				const heavy = plain.get(selector.trim());
				if (!best || heavy > best.heavy || (heavy === best.heavy && at >= best.at)) best = { heavy, at, value: decl.prop === 'all' ? `(wiped by all: ${decl.value})` : decl.value };
			});
		}
	});
	return best && best.value;
}

test('built among a site\'s rules that say the same things, the icon keeps what its own rule gives it', { skip }, async () => {
	const look = rulesIn(partial('_button.scss')).find((rule) => rule.selector.trim() === 'button.pe-print-btn');
	const want = Object.fromEntries(KEPT.map((property) => [property, said(look, property)?.value]));
	for (const [property, value] of Object.entries(want)) assert.ok(value, `the icon's own rule says ${property}`);
	// (rules of a site that share a declaration with the icon: the minifier merges each pair into one rule)
	const site = `*,.a{box-sizing:${want['box-sizing']}}\n.b{border:${want.border}}\n.c{cursor:${want.cursor}}\n.d{float:${want.float}}\n.e{border-radius:${want['border-radius']}}\n`;
	const css = await built(site + partial('_button.scss', 'compressed'));
	for (const [property, value] of Object.entries(want)) assert.equal(String(toldThePlainIcon(css, property)).replace(/\s+/g, ' '), value, property);
	// (the check sees the fault: with the reset and the look in ONE rule, whatever the minifier moves in front is wiped)
	const one = await built(`${site}.pe-print-btn{all:unset;box-sizing:${want['box-sizing']};border:${want.border};width:${want.width}}`);
	const lost = ['box-sizing', 'border'].filter((property) => /^\(wiped/.test(String(toldThePlainIcon(one, property))));
	assert.ok(lost.length > 0, `in one rule a build wipes a declaration it moved (told: ${toldThePlainIcon(one, 'box-sizing')}, ${toldThePlainIcon(one, 'border')})`);
});

test('the element after a title\'s icon gets Docusaurus\'s rule back with that rule\'s own weight, from one rule and no other', { skip }, () => {
	const rules = rulesIn(sheets().css).filter((rule) => isAfterIcon(rule.selector) && (said(rule, 'margin-top') || said(rule, 'margin')));
	assert.equal(rules.length, 1, `one rule gives a margin to an element after the icon: ${rules.map((rule) => rule.selector.trim()).join(' | ')}`);
	assert.match(rules[0].selector.trim(), /\+\s*\*$/, 'whatever element it is');
	assert.equal(said(rules[0], 'margin-top').value, '0');
	const theirs = docusaurusRule();
	assert.equal(weight(rules[0].selector), weight(theirs), `${rules[0].selector.trim()} against ${theirs}`);
	assert.ok(isAfterIcon('.a > .pe-print-btn + h2') && isAfterIcon(':where(.pe-print-btn) ~ p') && !isAfterIcon('.a:has(> .pe-print-btn + header) > p') && !isAfterIcon('header + .pe-print-btn'));
});

test('a blog post\'s rules ask for a .markdown that is not a doc\'s', { skip }, () => {
	const { css } = sheets();
	// (every .markdown this file names, wherever it stands in a selector)
	const naming = rulesIn(css).filter((rule) => /(?<![\w-])\.markdown(?![\w-])/.test(rule.selector));
	assert.ok(naming.length >= 4, 'the post has its rules');
	for (const rule of naming) {
		const all = rule.selector.match(/(?<![\w-])\.markdown(?![\w-])/g).length;
		const marked = (rule.selector.match(/(?<![\w-])\.markdown:not\(\.theme-doc-markdown\)/g) || []).length;
		assert.equal(marked, all, rule.selector.trim());
	}
	// (so a doc's icon has one `top`, and the post's is another)
	const tops = rulesIn(sheets().wide).filter((rule) => said(rule, 'top') && isIcon(rule.selector));
	const doc = tops.filter((rule) => /\.theme-doc-markdown > /.test(rule.selector) && !/:not\(\.theme-doc-markdown\)/.test(rule.selector));
	const post = tops.filter((rule) => /:not\(\.theme-doc-markdown\)/.test(rule.selector));
	assert.ok(doc.length === 2 && post.length === 1, 'two forms of a doc, one post');
	assert.notEqual(said(doc[0], 'top').value, said(post[0], 'top').value);
});

test('each rule for a narrow window outweighs the rule for a wide one that it changes', { skip }, () => {
	const { wide, narrow } = sheets();
	const wideRules = rulesIn(wide);
	const narrowRules = rulesIn(narrow);
	assert.ok(narrowRules.length >= 6, 'the narrow window has its rules');
	for (const rule of narrowRules) {
		const tail = rule.selector.trim().replace(/^:root:not\(\[data-pe\]\)\s*/, '');
		assert.notEqual(tail, rule.selector.trim(), `${rule.selector.trim()} hangs on :root`);
		const twin = wideRules.find((one) => one.selector.trim() === `html:not([data-pe]) ${tail}`);
		assert.ok(twin, `${tail} has its rule for a wide window`);
		assert.ok(weight(rule.selector) > weight(twin.selector), tail);
	}
});

test('every rule that touches the page stands inside @media screen and asks for an html without data-pe; the icon is off in the edition, before hydration and on paper', { skip }, () => {
	const off = { edition: false, hydration: false, paper: false };
	let onScreen = 0;
	parse(sheets().css).walkRules((rule) => {
		const medias = [];
		for (let above = rule.parent; above && above.type !== 'root'; above = above.parent) if (above.type === 'atrule') medias.push(above.name === 'media' ? above.params : `@${above.name}`);
		assert.ok(medias.length <= 1, `${rule.selector} stands in one @media at most`);
		const media = medias[0] || '';
		assert.ok(media === '' || MEDIA.some((known) => known.test(media)), `@media ${media} is one this stylesheet is known to use`);
		const says = (property, value, insists = false) => rule.some((decl) => decl.type === 'decl' && decl.prop === property && decl.value === value && Boolean(decl.important) === insists);
		for (const selector of rule.selectors) {
			if (/^screen/.test(media)) {
				onScreen += 1;
				assert.match(selector, /:not\(\[data-pe\]\)/, `${selector} holds on screen only while the edition is off`);
			} else {
				assert.ok(isIconOrPart(selector), `${selector} stands outside @media screen, so it is about the icon alone`);
			}
			if (media === '' && selector === 'html[data-pe] .pe-print-btn' && says('display', 'none')) off.edition = true;
			if (media === '' && /^html:not\(\[data-has-hydrated=['"]?true['"]?\]\) \.pe-print-btn$/.test(selector) && says('visibility', 'hidden')) off.hydration = true;
			if (media === 'print' && selector === '.pe-print-btn' && says('display', 'none', true)) off.paper = true;
		}
	});
	assert.ok(onScreen >= 15, `${onScreen} selectors place the icon on screen`);
	assert.deepEqual(off, { edition: true, hydration: true, paper: true });
});
