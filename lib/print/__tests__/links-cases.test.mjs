/**
 * links-cases.test.mjs: the list of link addresses at its edges (../furniture/links.js). links.test.mjs holds the code to
 * what the list is; here each of its rules is asked where it begins and where it ends: the ways a link can be in the page
 * and not on the paper, every kind of address from the link to the printed line and back to the link, the places a line
 * may end at, and each number that columns and keys are decided by, from both sides. What a line holds on its sheet and
 * how the list looks is links-look.test.mjs's. Run with `node --test` on this file.
 *
 * HOW TO CHANGE IT
 *   The limits stand here as plain numbers, not as the code's constants, on purpose: a limit that is changed has its case
 *   here changed with it, and one that moves by accident is seen. An address the list prints in another way is its line in
 *   PRINTED, a place where a line may end its line in LINES. One more way for a link not to be displayed: a block in
 *   folded(), and what displayed() has to know to say so. A case that shows a fault of the code stays, as a todo that says
 *   what is seen.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import links, { linkNumbers, listed, setting } from '../furniture/links.js';
import { rootAttributes } from '../options.js';
import { said } from './cascade.mjs';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { applyAll, furnitureView, textOf } from './furniturePage.mjs';

/** The two pieces, as the registry runs them; gives the context back. */
const notes = (ctx) => applyAll(ctx, [linkNumbers, links]);

/** A page whose text has these blocks and no outside link beside them: the sample page's own one leads to the site here. */
function pageOf(build, how = {}) {
	const view = furnitureView({ ...how, build });
	view.text.querySelector('a[href^="http"]').setAttribute('href', '/docs/other');
	return view;
}

/** A page with a link to each of these addresses, in this order, and with the list they get. */
function listOf(hrefs, how) {
	const view = pageOf((doc) => hrefs.map((href, at) => h(doc, 'p', {}, h(doc, 'a', { href }, `link ${at + 1}`))), how);
	notes(view.contextFor({ links: 'notes' }));
	return view;
}

/** The list's lines: [{ number, key, words, href }], `key` the letter a line begins with ('' for none), `words` what follows it, `href` where it leads. */
const linesOf = (view) => view.text.querySelectorAll('.pe-end ol > li').map((line) => ({
	number: textOf(line.querySelector('b')),
	key: line.querySelector('.pe-key') ? textOf(line.querySelector('.pe-key')) : '',
	words: line.querySelector('.pe-url').textContent,
	href: line.querySelector('a.pe-end-link').getAttribute('href'),
}));

/** What each key over the list stands for: letter to words. */
const keysOf = (view) => new Map(view.text.querySelectorAll('.pe-end-key').map((line) => [textOf(line.querySelector('.pe-key')), line.querySelector('.pe-url').textContent]));

// ---------------------------------------------------------------- which links

/**
 * What a browser answers a link of the text that asks whether it is displayed (Element.checkVisibility): by the print's
 * rules for the page as it stands (cascade.mjs), the page's own `hidden`, a dropdown that is shut, whose content is there
 * and not laid out unless a rule lets it out, and, asked for that as well, `visibility`, which goes down from a box to all
 * it holds.
 */
function displayed(link, { visibilityProperty = false } = {}) {
	const how = { media: 'screen' };
	const text = link.closest('.theme-doc-markdown');
	let seen = null;
	for (let one = link; one !== text; one = one.parentElement) {
		if ((said(one, 'display', how) ?? (one.hasAttribute('hidden') ? 'none' : null)) === 'none') return false;
		const box = one.parentElement;
		const shut = box.localName === 'details' && !box.hasAttribute('open') && one.localName !== 'summary';
		if (shut && said(box, 'content-visibility', { ...how, part: 'details-content' }) !== 'visible') return false;
		if (visibilityProperty) seen ??= said(one, 'visibility', how);
	}
	return seen === null || seen === 'visible';
}

/** Blocks as a page has them, with a link in each place where one can be and not be seen. */
function folded(doc) {
	const to = (name) => h(doc, 'a', { href: `https://${name}.test/` }, name);
	const tab = (name, open) => h(doc, 'li', { role: 'tab', 'aria-selected': String(open) }, name);
	return [
		h(doc, 'p', {}, to('first')),
		// (a dropdown as Docusaurus draws one that is shut)
		h(doc, 'details', {}, h(doc, 'summary', {}, 'More ', to('title')), h(doc, 'div', { style: 'display: none; overflow: hidden; height: 0px;' }, h(doc, 'div', { class: 'collapsibleContent_x1' }, h(doc, 'p', {}, to('shut'), to('twice'))))),
		h(doc, 'div', { class: 'tabs-container' },
			h(doc, 'ul', { role: 'tablist', class: 'tabs' }, tab('One', true), tab('Two', false)),
			h(doc, 'div', {}, h(doc, 'div', { role: 'tabpanel' }, h(doc, 'p', {}, to('tab'))), h(doc, 'div', { role: 'tabpanel', hidden: '' }, h(doc, 'p', {}, to('othertab'))))),
		h(doc, 'p', { hidden: '' }, to('hidden')),
		h(doc, 'p', { style: 'visibility: hidden' }, to('unseen')),
		// (what a component of the site folds away: the engine's mark on the part, forms/closed.js)
		h(doc, 'div', { 'data-pe-folded-part': 'shut' }, h(doc, 'p', {}, to('part'))),
		h(doc, 'p', {}, to('twice'), to('last')),
	];
}

test('a link in a dropdown that prints shut, in a tab not printed, hidden or not to be seen has no number and no line; opened up, it has both', () => {
	const view = pageOf(folded);
	for (const link of view.text.querySelectorAll('a')) link.checkVisibility = (how) => displayed(link, how);
	const before = pageText(view.doc);
	/** The numbers on the links and the lines of the list, with the reader's choices on the root as the frame writes them. */
	const seenWith = (options) => {
		const ctx = view.contextFor({ links: 'notes', ...options });
		ctx.ledger.attr(view.html, 'data-pe', 'on');
		for (const [name, value] of rootAttributes(ctx.options)) ctx.ledger.attr(view.html, name, value);
		notes(ctx);
		const seen = { text: view.text.querySelectorAll('[data-pe-ref]').map((link) => `${textOf(link)} ${link.getAttribute('data-pe-ref')}`), list: linesOf(view).map(({ number, words }) => `${number} ${words}`) };
		ctx.ledger.restore();
		return seen;
	};
	const shut = {
		text: ['first 1', 'title 2', 'tab 3', 'twice 4', 'last 5'],
		list: ['1 first.test', '2 title.test', '3 tab.test', '4 twice.test', '5 last.test'],
	};
	assert.deepEqual(seenWith({ details: 'asis', tabs: 'active' }), shut, 'as on screen');
	// (the same page with its dropdowns and tabs opened: an address has its number where it is first displayed, which is in the dropdown now)
	assert.deepEqual(seenWith({ details: 'open', tabs: 'all' }), {
		text: ['first 1', 'title 2', 'shut 3', 'twice 4', 'tab 5', 'othertab 6', 'twice 4', 'last 7'],
		list: ['1 first.test', '2 title.test', '3 shut.test', '4 twice.test', '5 tab.test', '6 othertab.test', '7 last.test'],
	}, 'everything opened up');
	assert.deepEqual(seenWith({ details: 'asis', tabs: 'all' }).list, ['1 first.test', '2 title.test', '3 tab.test', '4 othertab.test', '5 twice.test', '6 last.test'], 'the tabs alone');
	assert.deepEqual(seenWith({ details: 'asis', tabs: 'active' }), shut, 'and back');
	assert.equal(pageText(view.doc), before);
});

test('which host is the site\'s own is said by the page\'s address and not by the window: on a preview the links to the site are still its own', () => {
	const hrefs = ['https://real.test/docs/next', '/docs/next', '#place', 'https://real.test:8443/a', 'https://sub.real.test/a', '//bare.test/a', 'https://other.test/a'];
	/** What the list holds with the window at `place`. */
	const listAt = (place, how) => {
		const view = pageOf((doc) => hrefs.map((href) => h(doc, 'p', {}, h(doc, 'a', { href }, 'a link'))), how);
		view.win.location.host = place;
		if (how.canonical) view.doc.head.querySelector('link[rel="canonical"]').setAttribute('href', how.canonical);
		notes(view.contextFor({ links: 'notes' }));
		return linesOf(view).map(({ words }) => words);
	};
	// (another port and another name before the host are other servers)
	const outside = ['real.test:8443/a', 'sub.real.test/a', 'bare.test/a', 'other.test/a'];
	for (const place of ['real.test', 'localhost:3000', 'preview--real.test']) {
		assert.deepEqual(listAt(place, { site: { url: 'https://real.test' } }), outside, `the shell says the site's address, the window is at ${place}`);
		assert.deepEqual(listAt(place, { canonical: 'https://real.test/docs/sample' }), outside, `the page's canonical link says it, the window is at ${place}`);
	}
	// (a link that names no scheme takes the page's, for its number and in the list)
	const plain = listOf(['//bare.test/a', 'https://bare.test/a'], { site: { url: 'http://real.test' } });
	assert.deepEqual(linesOf(plain).map(({ words, href }) => [words, href]), [['http://bare.test/a', 'http://bare.test/a'], ['bare.test/a', 'https://bare.test/a']]);
});

test('what is no address on the web has no number, one that is broken takes nothing else away, and neither does a link in a drawing', () => {
	const none = ['mailto:someone@other.test', 'tel:+1', 'javascript:void(0)', 'data:text/plain,a', 'ftp://other.test/a', 'http://', 'https://%', 'https://a b.test/', '', ' ', '#place', '?q=1'];
	const view = pageOf((doc) => {
		// (a link in a drawing says where it leads with an object: words after it would never be drawn)
		const drawn = h(doc, 'a', { href: 'https://drawn.test/' }, 'in a drawing');
		Object.defineProperty(drawn, 'href', { value: { baseVal: 'https://drawn.test/' } });
		return [h(doc, 'p', {}, h(doc, 'a', { href: 'https://first.test/' }, 'first')), ...none.map((href) => h(doc, 'p', {}, h(doc, 'a', { href }, 'none'))), h(doc, 'svg', {}, drawn), h(doc, 'p', {}, h(doc, 'a', { href: 'https://last.test/' }, 'last'))];
	});
	notes(view.contextFor({ links: 'notes' }));
	assert.deepEqual(view.text.querySelectorAll('[data-pe-ref]').map((link) => `${textOf(link)} ${link.getAttribute('data-pe-ref')}`), ['first 1', 'last 2']);
	assert.deepEqual(linesOf(view).map(({ number, words }) => `${number} ${words}`), ['1 first.test', '2 last.test']);
	const nowhere = listOf(none);
	assertSame(nowhere.text.querySelector('.pe-end'), null, 'a page of nothing else has no list');
});

test('an address that stands in the text many times has one number and one line', () => {
	const view = listOf(['https://a.test/x', 'https://b.test/', 'https://a.test/x', 'https://a.test/x/', 'https://b.test', 'HTTPS://A.test/x']);
	assert.deepEqual(view.text.querySelectorAll('[data-pe-ref]').map((link) => link.getAttribute('data-pe-ref')), ['1', '2', '1', '1', '2', '1']);
	assert.deepEqual(linesOf(view), [{ number: '1', key: '', words: 'a.test/x', href: 'https://a.test/x' }, { number: '2', key: '', words: 'b.test', href: 'https://b.test/' }]);
	// (the first of them says where the line leads, whichever way it is written)
	assert.deepEqual(linesOf(listOf(['https://a.test/x/', 'https://a.test/x'])), [{ number: '1', key: '', words: 'a.test/x', href: 'https://a.test/x/' }]);
});

// ---------------------------------------------------------------- from the link to the printed line, and back

/** Addresses as a page may write them, and what the list prints of each: all that a reader has to type, and no more. */
const PRINTED = [
	['https://other.test/find?a=1&b=two%20words', 'other.test/find?a=1&b=two%20words'],
	['https://other.test/Some/Page-Of_Its.Own', 'other.test/Some/Page-Of_Its.Own'],
	['https://www.other.test/a', 'www.other.test/a'],
	['https://other.test/100%25/a%2Fb', 'other.test/100%25/a%2Fb'],
	['https://other.test:8443/a', 'other.test:8443/a'],
	// (the port a scheme has by itself is no part of an address)
	['https://other.test:443/b', 'other.test/b'],
	['http://other.test:80/b', 'http://other.test/b'],
	// (a host has no capitals; what stands after it may)
	['HTTPS://OTHER.Test/Capital', 'other.test/Capital'],
	// (letters a browser's address line writes out otherwise, as it sends them: they can be typed on every keyboard)
	['https://b\u00fccher.test/stra\u00dfe?q=gr\u00f6\u00dfe#\u00fcber', 'xn--bcher-kva.test/stra%C3%9Fe?q=gr%C3%B6%C3%9Fe#%C3%BCber'],
	['https://other.test/two words', 'other.test/two%20words'],
	// (the slash that ends the path goes, one and no more; one that ends a query or a place in a page is a part of it)
	['https://other.test', 'other.test'],
	['https://other.test/c/', 'other.test/c'],
	['http://other.test/c/', 'http://other.test/c'],
	['https://other.test/d//', 'other.test/d/'],
	['https://other.test/e?next=/e/', 'other.test/e?next=/e/'],
	['https://other.test/e?next=/e', 'other.test/e?next=/e'],
	['https://other.test/f#/f/', 'other.test/f#/f/'],
	['https://other.test/f#/f', 'other.test/f#/f'],
	['https://other.test/g/?next=1', 'other.test/g/?next=1'],
	['https://other.test/g/#place', 'other.test/g/#place'],
	// (an address within an address keeps its scheme)
	['https://kept.test/web/2020/https://old.test/h', 'kept.test/web/2020/https://old.test/h'],
	['//other.test/i', 'other.test/i'],
];

/** The address a reader gets who types what is printed. */
const typed = (words) => new URL(/^http:\/\//.test(words) ? words : `https://${words}`).href;

test('every address is printed as it has to be typed, and its line leads to the whole of it', () => {
	const view = listOf(PRINTED.map(([href]) => href));
	const lines = linesOf(view);
	assert.deepEqual(lines.map(({ words }) => words), PRINTED.map(([, words]) => words));
	PRINTED.forEach(([href], at) => {
		const whole = new URL(href, 'https://site.test/docs/sample').href;
		assert.equal(lines[at].href, whole, href);
		// (typed, it is the address again but for the slash that ends its path)
		assert.ok([whole, whole.replace(/\/$/, '')].includes(typed(lines[at].words)), `${href}: typed, ${typed(lines[at].words)}`);
	});
});

test('a name and a password in an address are not printed; the line leads where the text\'s link does', () => {
	// (put together here: written out they would look like somebody's own)
	const named = Object.assign(new URL('https://other.test/a'), { username: 'name', password: 'word' }).href;
	assert.notEqual(named, 'https://other.test/a');
	const lines = linesOf(listOf([named, 'https://other.test/a', 'https://other.test/b']));
	assert.deepEqual(lines, [{ number: '1', key: '', words: 'other.test/a', href: named }, { number: '2', key: '', words: 'other.test/b', href: 'https://other.test/b' }]);
});

test('under a key the letter and what follows it are the address, and the line leads to the whole of it', () => {
	const begin = 'docs.test/a-long-way-down/to-the-pages/';
	const plain = 'http://plain.test/a-long-way-down/';
	const hrefs = [
		...Array.from({ length: 30 }, (_, at) => `https://${begin}page-${at}`),
		// (every kind of ending the list above has after its host)
		...PRINTED.map(([href]) => new URL(href, 'https://site.test/').href.replace(/^https?:\/\/[^/]+\//, `https://${begin}`)).filter((href) => href !== `https://${begin}`),
		...Array.from({ length: 12 }, (_, at) => `${plain}${at}/`),
	];
	const view = listOf(hrefs);
	const keys = keysOf(view);
	assert.deepEqual([...keys], [['A', begin], ['B', plain]]);
	const lines = linesOf(view);
	const once = Array.from(new Map(hrefs.map((href) => [listed(href), new URL(href).href])).entries());
	assert.equal(lines.length, once.length);
	lines.forEach((line, at) => {
		assert.ok(line.key, `${line.words} stands under a key`);
		assert.ok(line.words, 'and something follows the letter');
		assert.equal(keys.get(line.key) + line.words, once[at][0]);
	});
	assert.deepEqual(lines.map(({ href }) => listed(href)), once.map(([words]) => words));
	assert.deepEqual(lines.filter(({ key }) => key === 'B').map(({ words, href }) => [words, href]), Array.from({ length: 12 }, (_, at) => [String(at), `${plain}${at}/`]), 'the slash that is not printed is in the link');
	assert.equal(view.text.querySelectorAll('.pe-end-keys a').length, 0, 'a key\'s own line is no address, and leads nowhere');
});

// ---------------------------------------------------------------- where a line may end

/** The ends of addresses as they stand in a line under a key: '|' where the line may end, […] what is held together. */
const LINES = [
	['a/b/c', 'a/|b/|c'],
	['a.b', 'a|.b'],
	['a_b', 'a|_b'],
	['a#b', 'a|#b'],
	['a-b', 'a|[-b]'],
	['one-two-three', 'one|[-t]wo|[-t]hree'],
	['a--b', 'a|[--b]'],
	['a---b', 'a|[---b]'],
	['a/-b', 'a/|[-b]'],
	['a-/b', 'a|[-]/|b'],
	['a-', 'a|[-]'],
	// (what begins with such a sign does not begin with a place to end the line: the key's letter would stand alone)
	['-b', '[-b]'],
	['--b', '[--b]'],
	['.b', '.b'],
	['_b', '_b'],
	['#b', '#b'],
	// (no other sign is a place of its own, and a long name without any of them is one piece: the stylesheet lets it break anywhere)
	['find?a=1&b=two%20words~c+d:e', 'find?a=1&b=two%20words~c+d:e'],
	['x'.repeat(150), 'x'.repeat(150)],
];

/** A line of an address as LINES writes one. */
const broken = (address) => address.childNodes.map((node) => {
	if (node.nodeType === 3) return node.nodeValue;
	if (node.localName === 'wbr') return '|';
	return node.className === 'pe-nobr' ? `[${node.textContent}]` : `<${node.localName}>`;
}).join('').replace(/\|+/g, '|');

/** The lines these ends of addresses get under one key, in the list of a page. */
function under(ends) {
	const begin = 'docs.test/a-long-way-down/to-the-pages/';
	const view = listOf([...Array.from({ length: 40 }, (_, at) => `https://${begin}${at}`), ...ends.map((end) => `https://${begin}${end}`)]);
	assert.deepEqual([...keysOf(view).values()], [begin]);
	return view.text.querySelectorAll('.pe-end ol > li .pe-addr').slice(-ends.length);
}

test('a line of an address may end after a slash and before a hyphen, a full stop, an underline or a "#", never after a hyphen, and loses no sign', () => {
	const lines = under(LINES.map(([end]) => end));
	assert.deepEqual(lines.map(broken), LINES.map(([, line]) => line));
	assert.deepEqual(lines.map((line) => line.textContent), LINES.map(([end]) => end));
	// (a whole address in one column is no other: its host may break as well)
	const whole = listOf(['https://www.a-b.test/c-d_e']);
	assert.equal(broken(whole.text.querySelector('.pe-end .pe-addr')), 'www|.a|[-b]|.test/|c|[-d]|_e');
});

test('no line of an address ends after a hyphen, whatever sign follows it', () => {
	const ends = ['a-_b', 'a-.b', 'a-#b', 'a--_b', '-.b'];
	assert.deepEqual(under(ends).map((line, at) => [ends[at], /-\]?\|/.test(broken(line))]), ends.map((end) => [end, false]));
});

// ---------------------------------------------------------------- the numbers columns are decided by, from both sides

/** The characters a line holds in a list of one, two, three and four columns: about what a sheet of Letter gives. */
const HOLDS = (columns) => [99, 45, 27, 18][columns - 1];

/** `many` addresses of just `length` characters each that share no beginning. */
const of = (length, many) => Array.from({ length: many }, (_, at) => `${length}h${at}.test/`.padEnd(length, 'x'));

/** The columns a list of these addresses is set in. */
const columnsOf = (...lists) => setting(lists.flat(), HOLDS).columns;

/** True where a list of these addresses, in one column, says that it may stand in two. */
const mayGive = (...lists) => {
	const { columns, may } = setting(lists.flat(), HOLDS);
	assert.ok(columns === 1 && (may === undefined || may === 2), `${columns} columns, may ${may}`);
	return may === 2;
};

test('from twelve addresses on a list stands in columns, never more than three', () => {
	assert.equal(columnsOf(of(12, 11)), 1);
	assert.equal(columnsOf(of(12, 12)), 3);
	assert.equal(columnsOf(of(12, 90)), 3, 'four would hold them on one line each, too');
});

test('an address just as long as a line stands on one, and one of just two lines on no more than two', () => {
	assert.equal(columnsOf(of(27, 12)), 3);
	assert.equal(columnsOf(of(28, 12)), 2);
	assert.equal(columnsOf(of(45, 12)), 2);
	assert.equal(columnsOf(of(46, 12)), 1);
	assert.equal(columnsOf(of(12, 80), of(90, 20)), 2, 'a fifth of them just two lines');
	assert.equal(columnsOf(of(12, 80), of(91, 20)), 1, 'one character more, and they take three');
});

test('three addresses in four must stand on one line each', () => {
	assert.equal(columnsOf(of(12, 75), of(60, 25)), 2);
	assert.equal(columnsOf(of(12, 74), of(60, 26)), 1);
});

test('one address in twenty may take more than two lines, and one always', () => {
	assert.equal(columnsOf(of(12, 380), of(97, 20)), 3, 'twenty of 400');
	assert.equal(columnsOf(of(12, 379), of(97, 21)), 1, '21 of 400');
	assert.equal(columnsOf(of(12, 11), of(97, 1)), 3, 'one of twelve');
	assert.equal(columnsOf(of(12, 10), of(97, 2)), 1, 'two of twelve');
});

test('one more column is worth a fifth of the rows', () => {
	// (102 addresses are 51 rows in two columns: 40 in three are more than a fifth less, 41 are not)
	assert.equal(columnsOf(of(12, 84), of(28, 18)), 3);
	assert.equal(columnsOf(of(12, 83), of(28, 19)), 2);
	// (one address so long that it fills most of the list: 27 rows in one column, and 23 in two or in three)
	assert.equal(columnsOf(of(12, 11), of(1500, 1)), 1);
});

test('a list in one column may stand in two from four addresses on, half of them on one line, a fifth on more than two, and only for a row less', () => {
	assert.equal(mayGive(of(12, 3)), false);
	assert.equal(mayGive(of(12, 4)), true);
	assert.equal(mayGive(of(12, 50), of(46, 50)), true, 'half of them on one line');
	assert.equal(mayGive(of(12, 49), of(46, 51)), false, 'one less');
	assert.equal(mayGive(of(45, 2), of(46, 2)), true, 'an address just as long as a line is on one');
	assert.equal(mayGive(of(12, 84), of(97, 20)), true, 'twenty of 104 on three lines');
	assert.equal(mayGive(of(12, 83), of(97, 21)), false, '21 of 104');
	assert.equal(mayGive(of(12, 7), of(90, 3)), true, 'just two lines are not more than two');
	assert.equal(mayGive(of(12, 7), of(91, 3)), false, 'one character more: three of ten on three lines');
	assert.equal(mayGive(of(12, 3), of(97, 1)), true, 'one long address always may');
	assert.equal(mayGive(of(12, 7), of(97, 2)), false, 'two of nine are more than a fifth');
	assert.equal(mayGive(of(12, 2), of(46, 1), of(97, 1)), false, 'seven lines are four rows in two columns, as many as in one');
	assert.equal(mayGive(of(12, 2), of(46, 2)), true, 'six lines are three');
});

// ---------------------------------------------------------------- the numbers keys are decided by, from both sides

/** A beginning of just `length` characters, one host long: nothing shorter of it is a beginning. */
const host = (length, name = 'k') => `${name.padEnd(length - 6, 'o')}.test/`;

/** `many` addresses that begin with `begin` and go on for `rest` characters. */
const from = (begin, many, rest = 9) => Array.from({ length: many }, (_, at) => begin + String(at).padStart(rest, 'p'));

/** Forty addresses whose beginning is worth a key whatever stands beside them. */
const PAID = host(50, 'paid');

/** The keys of a list of these addresses, the paid one left out. */
const keysOn = (...lists) => setting([...from(PAID, 40), ...lists.flat()], HOLDS).keys.filter((key) => key !== PAID);

test('from forty addresses on a list may have keys, and only where they pay', () => {
	assert.deepEqual(setting(from(PAID, 39), HOLDS).keys, []);
	assert.deepEqual(setting(from(PAID, 40), HOLDS).keys, [PAID]);
	// (addresses that share nothing: on both sides of forty the list is what it would be)
	for (const many of [39, 40, 41]) assert.deepEqual(setting(of(12, many), HOLDS), { columns: 3, keys: [], entries: of(12, many).map((words) => ({ key: -1, words })) }, `${many} addresses`);
});

test('a beginning is worth a key where eight addresses go on after it', () => {
	const begin = host(40);
	assert.deepEqual(keysOn(from(begin, 7)), []);
	assert.deepEqual(keysOn(from(begin, 8)), [begin]);
	assert.deepEqual(keysOn(from(begin, 7), [begin]), [], 'the address that is the beginning itself is none of the eight');
});

test('a beginning is worth a key from twelve characters on', () => {
	assert.deepEqual(keysOn(from(host(11), 40)), []);
	assert.deepEqual(keysOn(from(host(12), 40)), [host(12)]);
});

test('a key costs a row of 96 characters, and its letter three in each line', () => {
	// (eight addresses save eight times the beginning's length without the letter's three: 96 for one of fifteen, no gain)
	assert.deepEqual(keysOn(from(host(15), 8)), []);
	assert.deepEqual(keysOn(from(host(16), 8)), [host(16)]);
	// (and eleven save 99 with the shortest there is, ten 90)
	assert.deepEqual(keysOn(from(host(12), 10)), []);
	assert.deepEqual(keysOn(from(host(12), 11)), [host(12)]);
});

test('the letter\'s three characters are counted in the line it stands in, and in no other', () => {
	// (27 characters are a line of three columns, 45 one of two)
	const columns = (rest) => setting(from(PAID, 40, rest), HOLDS).columns;
	assert.equal(columns(24), 3);
	assert.equal(columns(25), 2);
	assert.equal(columns(42), 2);
	assert.equal(columns(43), 1);
	// (more than a quarter of the list stand whole beside the keyed ones: on one line each, or not)
	const beside = (length) => setting([...from(PAID, 40), ...of(length, 14)], HOLDS);
	assert.deepEqual([beside(27).keys, beside(27).columns, beside(28).columns], [[PAID], 3, 2]);
});

test('keys are used where they take three rows in ten away, their own rows counted', () => {
	// (420 addresses of 30 characters that share these beginnings by turns: 210 rows in two columns, and under keys 140 in three)
	const shared = (names) => setting(Array.from({ length: 420 }, (_, at) => host(21, names[at % names.length]) + String(at).padStart(9, 'p')), HOLDS);
	const seven = shared('abcdefg');
	assert.deepEqual([seven.columns, seven.keys], [3, [...'abcdefg'].map((name) => host(21, name))], '147 rows for 210, just three in ten less');
	const eight = shared('abcdefgh');
	assert.deepEqual([eight.columns, eight.keys], [2, []], '148 rows for 210: the list stays as it is');
	// (addresses that fit a line of one column and are too long for two, with their beginning and without it: as many rows either way)
	const long = setting(from(host(20), 60, 60), HOLDS);
	assert.deepEqual([long.columns, long.keys], [1, []]);
});

test('there are eight keys at the most, and of beginnings that save alike the first of the alphabet have them', () => {
	// (the ninth of the alphabet stands among the others: neither the first nor the last of the page is the one left out)
	const addresses = [...'cgiahebdf'].flatMap((name) => from(host(50, name), 10));
	const set = setting(addresses, HOLDS);
	assert.deepEqual(set.keys, [...'abcdefgh'].map((name) => host(50, name)));
	assert.deepEqual(set.entries.filter(({ key }) => key < 0), addresses.slice(20, 30).map((words) => ({ key: -1, words })), 'the ninth beginning has none: its addresses stand whole');
	// (on the page the letters are A to H, in the order of the alphabet as well)
	assert.deepEqual([...keysOf(listOf(addresses.map((words) => `https://${words}`)))], [...'ABCDEFGH'].map((letter, at) => [letter, set.keys[at]]));
});

test('a longer beginning has a key for what it saves beside the shorter one, not for what that saves already', () => {
	const base = host(40);
	// (twelve characters more: eight addresses save 96, a key's own cost; eleven more: nine save 99)
	assert.deepEqual(keysOn(from(base, 32), from(`${base}file-a.html#`, 8)), [base]);
	assert.deepEqual(keysOn(from(base, 32), from(`${base}file-a.htm#`, 9)), [base, `${base}file-a.htm#`]);
	// (one character more: 96 addresses save just the row their key costs, 97 one character beside it)
	assert.deepEqual(keysOn(from(base, 8), from(`${base}#`, 96)), [base]);
	assert.deepEqual(keysOn(from(base, 8), from(`${base}#`, 97)), [base, `${base}#`]);
});

test('a beginning that saves nothing takes no key\'s place', () => {
	const base = host(40, 'a');
	const last = `${base}file-a.htm#`; // the one worth the least of the eight: it saves three characters
	const others = [...'bcdefg'].map((name) => host(40, name));
	const nothing = host(15, 'z'); // eight addresses with it save 96 characters, a key's own cost
	const set = setting([...from(nothing, 8), ...from(base, 20), ...from(last, 9), ...others.flatMap((other) => from(other, 10))], HOLDS);
	assert.deepEqual(set.keys, [base, last, ...others]);
});

test('an address under a long key counts for no shorter one between that and a third: such a one would take a key\'s place and stand idle', () => {
	const near = 'docs.test/a-long-way-down/';
	const file = `${near}to-the-pages/string-functions.html#`;
	const others = [...'uvwxyz'].map((name) => host(30, name));
	const set = setting([...from(file, 40), ...from(near, 30), ...others.flatMap((other) => from(other, 10))], HOLDS);
	// (the file's own beginning is chosen first, then the way to all of them; "…/to-the-pages/" between the two leads to nothing else)
	assert.deepEqual(set.keys, [near, file, ...others]);
});

test('a key the longer ones leave with too few addresses goes again, and those stand whole', () => {
	// (the beginning of all of them saves the most and is chosen first; then each file's own takes its twelve away)
	const set = (base, own) => {
		const files = [...'abcd'].map((name) => `${base}file-${name}.html#`);
		return { files, ...setting([...files.flatMap((file) => from(file, 12)), ...from(base, own)], HOLDS) };
	};
	const base = 'docs.test/doc/refman/8.0/en/'; // 28 characters
	const short = 'docs.test/doc/refman/8.0/e/'; // one less
	for (const [begin, own] of [[base, 0], [base, 3], [short, 4]]) {
		const { files, keys, entries } = set(begin, own);
		assert.deepEqual(keys, files, `${own} left under ${begin.length} characters save ${own * (begin.length - 3)}, no more than its line costs`);
		assert.deepEqual(entries.slice(entries.length - own), from(begin, own).map((words) => ({ key: -1, words })));
	}
	const { files, keys, entries } = set(base, 4);
	assert.deepEqual(keys, [base, ...files], 'four save 100');
	assert.deepEqual(entries.slice(-4), from('', 4).map((words) => ({ key: 0, words })));
});

test('a list under keys does not say that it may stand in two columns, whatever it would have said without them', () => {
	assert.equal(mayGive(of(40, 30), of(50, 30)), true, 'sixty addresses that share nothing');
	const keyed = setting([...from(host(30), 30, 10), ...from(host(30), 30, 20)], HOLDS);
	assert.deepEqual([keyed.keys, 'may' in keyed], [[host(30)], false]);
	// (nor in one column, on the page)
	const view = listOf(from(host(60), 60, 50).map((words) => `https://${words}`));
	const list = view.text.querySelector('.pe-end ol');
	assert.deepEqual([keysOf(view).size, list.hasAttribute('data-pe-end-cols'), list.hasAttribute('data-pe-end-may')], [1, false, false]);
});

test('whatever the addresses are, each line says its own, under the longest key it goes on after, and no key is idle', () => {
	// (made up by a dice that always falls alike)
	let seed = 20;
	const dice = (sides) => {
		seed = (seed * 48271) % 2147483647;
		return seed % sides;
	};
	const pick = (list) => list[dice(list.length)];
	let keyed = 0;
	for (let round = 0; round < 300; round += 1) {
		const begins = Array.from({ length: 1 + dice(4) }, () => Array.from({ length: 1 + dice(6) }, () => 'abcdefghijklmnop'.slice(0, 1 + dice(16)) + pick(['/', '/', '#', '-', '.'])).join(''));
		const addresses = Array.from({ length: 1 + dice(160) }, () => `${pick(begins)}${pick(['', 'x', 'page-', 'a/b/', 'long-name-of-its-own-'])}${dice(9) ? dice(1000) : ''}`);
		const { columns, keys, entries, may } = setting(addresses, HOLDS);
		assert.deepEqual(entries.map(({ key, words }) => (key < 0 ? '' : keys[key]) + words), addresses);
		assert.ok(columns >= 1 && columns <= 3 && keys.length <= 8 && (may === undefined || (may === 2 && columns === 1 && !keys.length)));
		assert.ok(entries.every(({ words }, at) => words || !addresses[at]), 'a letter with nothing after it');
		assert.deepEqual(keys, [...keys].sort());
		for (const [at, address] of addresses.entries()) {
			const longest = keys.filter((key) => address.startsWith(key) && address !== key).sort((a, b) => b.length - a.length)[0];
			assert.equal(entries[at].key, longest === undefined ? -1 : keys.indexOf(longest));
		}
		for (const [at, key] of keys.entries()) {
			assert.ok(key.length >= 12 && /[/#]$/.test(key), key);
			assert.ok(entries.filter((entry) => entry.key === at).length * (key.length - 3) > 96, `${key} saves less than it costs`);
		}
		if (keys.length) keyed += 1;
	}
	assert.ok(keyed > 50, `${keyed} of the lists have keys`);
});
