/**
 * links.test.mjs: the link addresses at the end (../furniture/links.js): a note number on each
 * link that leaves the site, its address listed under that number. Two pieces do it: the numbers stand
 * before the widths of the tables are read, the list comes at the end and says what the numbers say.
 * Run with `node --test` on this file.
 *
 * HOW TO CHANGE IT
 *   A new rule of which links get a note gets a case with such a link on the sample page. notes() runs the two
 *   pieces as the registry does. How a long list is set (columns, keys) is asked of setting() with made-up
 *   addresses and a made-up measure (HOLDS: the characters a line holds in one, two and three columns), and of the
 *   page with longList().
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import links, { COLUMNS_FROM, KEYS_FROM, KEYS_MOST, MAY_FROM, addressOf, linkNumbers, listed, saysItself, setting } from '../furniture/links.js';
import { tableColumns } from '../fit/columns.js';
import { FURNITURE } from '../registry.js';
import { assertSame, h, pageText } from './fakeDom.mjs';
import { applyAll, furnitureView, markup, textOf } from './furniturePage.mjs';
import { rulesFor } from './sheetRules.mjs';

/** The sample page (one outside link) with more links: the same address again, the site's own, one left out, one of the engine's. */
function linkedView() {
	return furnitureView({
		build: (doc) => [
			h(doc, 'p', {}, h(doc, 'a', { href: 'https://other.test/a-b' }, 'other'), ' and ', h(doc, 'a', { href: 'https://elsewhere.test/x' }, 'again'), ' and ', h(doc, 'a', { href: 'https://site.test/docs/next' }, 'ours')),
			h(doc, 'p', { 'data-pe-skip': '' }, h(doc, 'a', { href: 'https://left.test/' }, 'left out')),
			h(doc, 'div', { class: 'pe-card' }, h(doc, 'a', { href: 'https://card.test/' }, 'a card of the engine')),
		],
	});
}

/** The two pieces, as the registry runs them; gives the context back. */
const notes = (ctx) => applyAll(ctx, [linkNumbers, links]);

/** The numbers on the page's links, and those of the list with its addresses: [[href, number], ...] each. */
const said = (view) => {
	const end = view.text.querySelector('.pe-end');
	return {
		links: view.text.querySelectorAll('[data-pe-ref]').map((link) => [link.href, link.getAttribute('data-pe-ref')]),
		list: end ? end.querySelectorAll('li').map((item) => [textOf(item.querySelector('.pe-url')), textOf(item.querySelector('b'))]) : [],
	};
};

test('each link that leaves the site gets a note number, the same address keeps its first, and the addresses are listed at the end', () => {
	const view = linkedView();
	const before = pageText(view.doc);
	const ctx = notes(view.contextFor({ links: 'notes' }));
	const noted = view.text.querySelectorAll('[data-pe-ref]');
	assert.deepEqual(noted.map((link) => [link.getAttribute('href'), link.getAttribute('data-pe-ref')]), [
		['https://elsewhere.test/x', '1'],
		['https://other.test/a-b', '2'],
		['https://elsewhere.test/x', '1'],
	]);
	const end = view.text.children[view.text.children.length - 1];
	assert.equal(textOf(end.querySelector('.pe-end-title')), 'LINKS');
	// (the address is a link to the whole of it; it may break after a slash and before a full stop or a hyphen, which is held to what follows it)
	assert.equal(markup(end.querySelectorAll('li')[1]), '<li><b>2</b><span class="pe-end-words"><a class="pe-end-link" href="https://other.test/a-b"><i class="pe-url"><span class="pe-addr">other<wbr></wbr>.test/<wbr></wbr>a<wbr></wbr><span class="pe-nobr">-b</span></span></i></a></span></li>');
	assert.equal(end.querySelectorAll('li').length, 2);
	assert.deepEqual(links.facts(ctx), { noted: 3 });
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('a short list of links may break, so that a last sheet that holds little can be saved; its last entry is never alone there', () => {
	// (four links held together made a sixth sheet of 232px on a public page, a little more than the last-sheet step looks at)
	const listOf = (many) => {
		const view = furnitureView({ build: (doc) => Array.from({ length: many - 1 }, (_, at) => h(doc, 'p', {}, h(doc, 'a', { href: `https://other.test/${at}` }, `link ${at}`))) });
		notes(view.contextFor({ links: 'notes' }));
		const end = view.text.querySelector('.pe-end');
		assert.equal(end.querySelectorAll('li').length, many);
		return [end.hasAttribute('data-pe-whole'), end.hasAttribute('data-pe-brief')];
	};
	for (const many of [1, 2, 6]) assert.deepEqual(listOf(many), [false, true], `${many} links: not held whole`);
	assert.deepEqual(listOf(7), [false, false], 'a longer one breaks as a long list of works does');
	assert.match(rulesFor('.pe-end[data-pe-brief] ol > li:first-child'), /break-after: auto;/, 'one entry may stay with the head');
	assert.match(rulesFor('.pe-end ol > li:last-child'), /break-before: avoid;/);
});

test('where the reader switches the notes off, the links stay as they are', () => {
	const view = linkedView();
	const before = pageText(view.doc);
	const ctx = notes(view.contextFor({ links: 'off' }));
	assert.equal(pageText(view.doc), before);
	assert.deepEqual(links.facts(ctx), { noted: 0 });
});

test('a page whose links all stay on the site has no list', () => {
	const view = furnitureView();
	view.text.querySelector('a[href^="http"]').setAttribute('href', 'https://site.test/docs/other');
	notes(view.contextFor({ links: 'notes' }));
	assertSame(view.text.querySelector('.pe-end'), null);
});

test('the numbers are on the links before the tables get their widths, and after all that says what is not printed', () => {
	const at = (id) => FURNITURE.find((piece) => piece.id === id).order;
	assert.ok(linkNumbers.order < tableColumns.order, 'the widths are fixed: a number that comes after them falls under its word');
	// (numbering.js leaves the sections out that the reader left out, contents.js the page's own list of links)
	for (const id of ['numbering', 'contents']) assert.ok(linkNumbers.order > at(id), id);
	assert.ok(links.order > at('references'), 'the addresses come after the works cited');
});

test('a link of a section the reader leaves out has no number and no line in the list, and the numbers after it close up', () => {
	const view = furnitureView({
		build: (doc) => [
			h(doc, 'h2', { id: 'out' }, 'Left out'), h(doc, 'p', {}, h(doc, 'a', { href: 'https://left.test/' }, 'left out')),
			h(doc, 'h2', { id: 'in' }, 'Printed'), h(doc, 'p', {}, h(doc, 'a', { href: 'https://other.test/' }, 'printed')),
		],
	});
	const kept = view.text.children.filter((block) => block.tagName === 'H2' && block.id !== 'out').map((block) => block.id);
	const ctx = applyAll(view.contextFor({ links: 'notes', sections: kept }));
	assert.ok(view.text.querySelector('#out').hasAttribute('data-pe-skip'));
	const { links: numbered, list } = said(view);
	assert.deepEqual(numbered.map(([href]) => href).filter((href) => /left|other/.test(href)), ['https://other.test/']);
	assert.deepEqual(list.map(([, number]) => number), Array.from(new Set(numbered.map(([, number]) => number))));
	assert.deepEqual(list.map(([address]) => `https://${address}`), Array.from(new Set(numbered.map(([href]) => href))).map((href) => href.replace(/\/$/, '')));
	ctx.ledger.restore();
});

test('a link the paper does not display has no number and no line in the list: its words are not there to lead to it', () => {
	// (the browser says what is displayed, by the print's rules and the page's own: a tab not printed, a dropdown that prints shut)
	const view = furnitureView({
		build: (doc) => [
			h(doc, 'p', {}, h(doc, 'a', { href: 'https://first.test/' }, 'first')),
			h(doc, 'div', { role: 'tabpanel', hidden: '' }, h(doc, 'a', { href: 'https://unseen.test/' }, 'in a tab not printed'), ' ', h(doc, 'a', { href: 'https://twice.test/' }, 'not displayed here')),
			h(doc, 'p', {}, h(doc, 'a', { href: 'https://twice.test/' }, 'displayed here'), ' ', h(doc, 'a', { href: 'https://last.test/' }, 'last')),
		],
	});
	const asked = [];
	for (const link of view.text.querySelectorAll('a')) {
		link.checkVisibility = (how) => {
			asked.push({ href: link.getAttribute('href'), how, numbered: view.text.querySelectorAll('[data-pe-ref]').length });
			return !link.closest('[hidden]');
		};
	}
	const ctx = notes(view.contextFor({ links: 'notes' }));
	const { links: numbered, list } = said(view);
	// (the sample page's own outside link comes first)
	assert.deepEqual(numbered, [['https://elsewhere.test/x', '1'], ['https://first.test/', '2'], ['https://twice.test/', '3'], ['https://last.test/', '4']], 'the numbers have no gap, and an address takes its number where it is first displayed');
	assert.deepEqual(list, [['elsewhere.test/x', '1'], ['first.test', '2'], ['twice.test', '3'], ['last.test', '4']]);
	assert.equal(view.text.querySelector('[hidden]').querySelectorAll('[data-pe-ref]').length, 0);
	// (asked once each, of what leaves the site, and all of them before the first number stands)
	assert.deepEqual(asked.map((one) => one.href).sort(), ['https://elsewhere.test/x', 'https://first.test/', 'https://last.test/', 'https://twice.test/', 'https://twice.test/', 'https://unseen.test/']);
	assert.ok(asked.every((one) => one.numbered === 0), 'a number changes its line: the browser would work the styles out again for every link asked after it');
	assert.ok(asked.every((one) => one.how && one.how.visibilityProperty === true), 'a link that is there and not seen counts as not displayed');
	assert.deepEqual(links.facts(ctx), { noted: 4 });
	ctx.ledger.restore();
	assert.equal(view.text.querySelectorAll('[data-pe-ref]').length, 0);

	// A browser that cannot be asked: every link that leaves the site has its number, as before.
	const old = linkedView();
	for (const link of old.text.querySelectorAll('a')) assert.equal(typeof link.checkVisibility, 'undefined');
	notes(old.contextFor({ links: 'notes' }));
	assert.equal(said(old).links.length, 3);
});

test('what counts as an address, and what is printed of it', () => {
	const page = 'https://site.test/docs/sample';
	const view = furnitureView({ build: () => [] });
	const link = (href) => h(view.doc, 'a', { href }, 'words');
	const read = (href) => {
		const url = addressOf(link(href), page);
		return url && url.href;
	};
	// (read against the page's own address, whatever the case of its scheme and the space around it)
	assert.equal(read('https://other.test/a'), 'https://other.test/a');
	assert.equal(read('HTTPS://Other.test/a'), 'https://other.test/a');
	assert.equal(read('  http://other.test/a '), 'http://other.test/a');
	assert.equal(read('//other.test/a'), 'https://other.test/a');
	assert.equal(read('/docs/next'), 'https://site.test/docs/next');
	assert.equal(read('#place'), 'https://site.test/docs/sample#place');
	// (what is no address on the web)
	for (const href of ['mailto:someone@other.test', 'tel:+1', 'javascript:void(0)', 'http://']) assert.equal(addressOf(link(href), page), null, href);
	assert.equal(read(''), page, 'no address of its own: the page\'s');
	// (a link in a drawing answers with an object: it has no place for a number)
	assert.equal(addressOf({ href: { baseVal: 'https://other.test/a' }, getAttribute: () => 'https://other.test/a' }, page), null);

	// What is printed: no "https://", the slash that ends a path goes, and a name and password with it.
	assert.equal(listed('https://other.test/a-b'), 'other.test/a-b');
	assert.equal(listed('https://other.test/'), 'other.test');
	assert.equal(listed('https://other.test/a/'), 'other.test/a');
	// (an address with a name and a secret word before its host, put together here: neither is printed)
	const named = new URL('https://other.test/a');
	named.username = 'name';
	named.password = 'word';
	assert.notEqual(named.href, 'https://other.test/a');
	assert.equal(listed(named.href), 'other.test/a');
	assert.equal(listed('https://other.test:8443/a?b=C%20d#E'), 'other.test:8443/a?b=C%20d#E');
	// (an address that is only http says so: it is what a reader has to type)
	assert.equal(listed('http://other.test/a/'), 'http://other.test/a');
	// (a slash that ends a query or a place in a page is part of the address)
	assert.equal(listed('https://other.test/a?next=/'), 'other.test/a?next=/');
	assert.equal(listed('https://other.test/a#/route/'), 'other.test/a#/route/');
});

test('two addresses that print alike have one number and one line; an address that differs in what is printed has its own', () => {
	const view = furnitureView({
		build: (doc) => [
			h(doc, 'p', {}, h(doc, 'a', { href: 'https://same.test/x' }, 'one'), ' ', h(doc, 'a', { href: 'https://same.test/x/' }, 'with its last slash'), ' ', h(doc, 'a', { href: 'http://same.test/x' }, 'http only'), ' ', h(doc, 'a', { href: 'https://same.test/x?y=1' }, 'a query')),
			h(doc, 'p', {}, h(doc, 'a', { href: 'HTTPS://Capital.test/a' }, 'capitals'), ' ', h(doc, 'a', { href: '//bare.test/a' }, 'no scheme'), ' ', h(doc, 'a', { href: 'mailto:someone@same.test' }, 'mail'), ' ', h(doc, 'a', { href: '/docs/next' }, 'the site\'s own')),
		],
	});
	const ctx = notes(view.contextFor({ links: 'notes' }));
	const { links: numbered, list } = said(view);
	// (the sample page's own outside link is 1)
	assert.deepEqual(numbered.map(([, number]) => number), ['1', '2', '2', '3', '4', '5', '6']);
	assert.deepEqual(list, [['elsewhere.test/x', '1'], ['same.test/x', '2'], ['http://same.test/x', '3'], ['same.test/x?y=1', '4'], ['capital.test/a', '5'], ['bare.test/a', '6']]);
	// (a line's link is the first address that has its number)
	assert.deepEqual(view.text.querySelector('.pe-end').querySelectorAll('a.pe-end-link').map((one) => one.getAttribute('href')), ['https://elsewhere.test/x', 'https://same.test/x', 'http://same.test/x', 'https://same.test/x?y=1', 'https://capital.test/a', 'https://bare.test/a']);
	ctx.ledger.restore();
	assert.equal(view.text.querySelectorAll('[data-pe-ref]').length, 0);
});

test('a link whose words are its address already has no number and no line: the list would say it a second time', () => {
	const view = furnitureView({
		build: (doc) => [
			h(doc, 'p', {},
				h(doc, 'a', { href: 'https://said.test/a/b' }, 'https://said.test/a/b'), ' ',
				h(doc, 'a', { href: 'https://said.test/c/' }, 'said.test/c'), ' ',
				h(doc, 'a', { href: 'http://said.test/d' }, ' http://said.test/d/ '), ' ',
				h(doc, 'a', { href: 'https://said.test/e?f=1' }, 'said.test/e?f=1'), ' ',
				h(doc, 'a', { href: 'https://said.test/a/b' }, 'the same in words'), ' ',
				h(doc, 'a', { href: 'https://said.test/g' }, 'said.test'), ' ',
				h(doc, 'a', { href: 'https://said.test/h' }, 'see https://said.test/h'), ' ',
				h(doc, 'a', { href: 'https://said.test/i' }, h(doc, 'code', {}, 'said.test/i'))),
		],
	});
	const ctx = notes(view.contextFor({ links: 'notes' }));
	const { links: numbered, list } = said(view);
	// (the sample page's own outside link is 1; a link that says only a part of its address, or more than it, is noted)
	assert.deepEqual(numbered, [['https://elsewhere.test/x', '1'], ['https://said.test/a/b', '2'], ['https://said.test/g', '3'], ['https://said.test/h', '4']]);
	assert.deepEqual(list, [['elsewhere.test/x', '1'], ['said.test/a/b', '2'], ['said.test/g', '3'], ['said.test/h', '4']]);
	assert.deepEqual(links.facts(ctx), { noted: 4 });
	ctx.ledger.restore();
	assert.equal(view.text.querySelectorAll('[data-pe-ref]').length, 0);
	// (the rule itself: the scheme and one last slash are what a reader leaves out; anything else is another address)
	const link = (text) => ({ textContent: text });
	assert.equal(saysItself(link('example.test/a'), 'example.test/a'), true);
	assert.equal(saysItself(link('https://example.test/a/'), 'example.test/a'), true);
	assert.equal(saysItself(link('HTTP://example.test/a'), 'http://example.test/a'), true);
	assert.equal(saysItself(link('example.test/a'), 'example.test/a?b'), false);
	assert.equal(saysItself(link('example.test'), 'example.test/a'), false);
	assert.equal(saysItself(link('Example.test/a'), 'example.test/a'), false, 'not the same letters: it is noted');
	assert.equal(saysItself(link(''), 'example.test/a'), false);
	assert.equal(saysItself({}, 'example.test/a'), false, 'a link without words (a picture) is noted');
});

test('the list says what the numbers say: it is read off the page, and neither stands without the other', () => {
	const view = linkedView();
	const ctx = view.contextFor({ links: 'notes' });
	linkNumbers.apply(ctx);
	// (whatever the first piece decides, the list follows: here the second address has the first's place)
	for (const link of view.text.querySelectorAll('[data-pe-ref]')) link.setAttribute('data-pe-ref', link.getAttribute('data-pe-ref') === '1' ? '2' : '1');
	links.apply(ctx);
	assert.deepEqual(said(view).list, [['elsewhere.test/x', '2'], ['other.test/a-b', '1']]);

	const none = linkedView();
	const off = none.contextFor({ links: 'notes' });
	off.config.forms = { links: false };
	const before = pageText(none.doc);
	linkNumbers.apply(off);
	assert.equal(pageText(none.doc), before, 'a site that switches the list off gets no numbers that lead nowhere');

	const alone = linkedView();
	links.apply(alone.contextFor({ links: 'notes' }));
	assertSame(alone.text.querySelector('.pe-end'), null, 'no numbers, no list');
});

test('from notes to none and back the page is what it is when it is entered afresh', () => {
	const fresh = linkedView();
	notes(fresh.contextFor({ links: 'notes' }));
	const view = linkedView();
	const before = pageText(view.doc);
	for (const options of [{ links: 'notes' }, { links: 'off' }]) {
		const ctx = notes(view.contextFor(options));
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before);
	}
	notes(view.contextFor({ links: 'notes' }));
	assert.equal(pageText(view.doc), pageText(fresh.doc));
});

/** The characters a line holds in a list of one, two and three columns: about what a sheet gives. */
const HOLDS = (columns) => [99, 45, 27][columns - 1];

/** `many` addresses that begin with `begin`: begin + name + a number. */
const run = (begin, name, many) => Array.from({ length: many }, (_, at) => `${begin}${name}${at}`);

test('a short list of addresses stays as it always was: one column, every address whole', () => {
	const few = run('other.test/', 'a', COLUMNS_FROM - 1);
	// (and it says that it may stand in two columns where that saves the page's last sheet: the next test)
	assert.deepEqual(setting(few, HOLDS), { columns: 1, keys: [], entries: few.map((words) => ({ key: -1, words })), may: 2 });
});

test('a list in one column says that it may stand in two: four addresses or more, half of them on one line there, hardly one on more than two, and rows saved', () => {
	const short = (many) => run('other.test/', 'a', many); // 13 characters: one line in two columns
	const long = (many) => run('other.test/', 'a-name-that-is-as-long-as-half-of-the-line-and-longer-', many); // 66: two lines
	const longer = (many) => run('other.test/', `${'a-very-long-name-'.repeat(5)}`, many); // 97: three lines in two columns, one in one
	const may = (addresses) => setting(addresses, HOLDS).may;
	// (from MAY_FROM addresses on)
	assert.equal(may(short(MAY_FROM - 1)), undefined);
	assert.equal(may(short(MAY_FROM)), 2);
	// (half of them on one line each)
	assert.equal(may(short(5).concat(long(5))), 2);
	assert.equal(may(short(4).concat(long(5))), undefined, 'four of nine on one line: under a half');
	// (hardly one on more than two lines: one always may, then a fifth of them)
	assert.equal(may(short(3).concat(longer(1))), 2, 'one always may');
	assert.equal(may(short(8).concat(longer(2))), 2, 'two of ten: a fifth');
	assert.equal(may(short(7).concat(longer(3))), undefined, 'three of ten: more than a fifth');
	// (rows saved at all: seven lines in two columns are four rows, as many as the four addresses take in one)
	assert.equal(may(short(2).concat(long(1), longer(1))), undefined);
	assert.equal(may(short(2).concat(long(2))), 2, 'six lines are three rows');
	// (a list that stands in columns already, or under keys, says nothing)
	assert.equal(setting(run('other.test/', 'a', COLUMNS_FROM), HOLDS).columns, 3);
	assert.equal(may(run('other.test/', 'a', COLUMNS_FROM)), undefined);
	// (the list on the page carries it: data-pe-end-may, and no columns)
	const view = furnitureView({ build: (doc) => [h(doc, 'p', {}, ...short(MAY_FROM).map((address, at) => h(doc, 'a', { href: `https://${address}` }, `link ${at}`)))] });
	notes(view.contextFor({ links: 'notes' }));
	const list = view.text.querySelector('.pe-end ol');
	assert.equal(list.getAttribute('data-pe-end-may'), '2');
	assert.equal(list.hasAttribute('data-pe-end-cols'), false);
});

test('what a line of the list holds goes with the face: set a twentieth larger, a column holds fewer characters', () => {
	// (44 or 45 characters each: a line of two columns holds 45 of them in the site's face and 43 in the classic one)
	const addresses = run('other.test/', 'a-name-as-long-as-a-half-line-is', COLUMNS_FROM);
	assert.deepEqual([...new Set(addresses.map((one) => one.length))].sort(), COLUMNS_FROM > 10 ? [44, 45] : [44]);
	const columnsIn = (face) => {
		const view = furnitureView({ build: (doc) => [h(doc, 'p', {}, ...addresses.map((address, at) => h(doc, 'a', { href: `https://${address}` }, `link ${at}`)))] });
		notes(view.contextFor({ links: 'notes', paper: 'letter', size: 'm', face }));
		return view.text.querySelector('.pe-end ol').getAttribute('data-pe-end-cols');
	};
	assert.equal(columnsIn('site'), '2', 'each on one line in two columns');
	assert.equal(columnsIn('classic'), null, 'each would run over there: one column');
});

test('a long list is set in columns where that takes rows away and nearly every address still stands on one line', () => {
	const short = run('other.test/', 'a', COLUMNS_FROM);
	assert.equal(setting(short, HOLDS).columns, 3, 'short addresses: three columns');
	assert.equal(setting(run('other.test/', 'a-rather-longer-name-', COLUMNS_FROM), HOLDS).columns, 2, 'too long for a third of the line');
	assert.equal(setting(run('other.test/', 'a-name-that-is-as-long-as-half-of-the-line-and-longer-', COLUMNS_FROM), HOLDS).columns, 1, 'in two columns each would run over: one column');
	// (a step to more columns must take a fifth of the rows away: an address that runs over takes two)
	const mixed = (long) => run('other.test/', 'a', 20 - long).concat(run('other.test/', 'a-rather-longer-name-', long));
	assert.equal(setting(mixed(4), HOLDS).columns, 3);
	assert.equal(setting(mixed(5), HOLDS).columns, 2);
	// (and three addresses in four must still stand on one line each, hardly one on more than two: a column of
	// addresses that all run over reads worse than a longer list)
	const over = (long) => run('other.test/', 'a', 20 - long).concat(run('other.test/', 'a-name-that-is-as-long-as-half-of-the-line-and-longer-', long));
	assert.equal(setting(over(5), HOLDS).columns, 2, 'in three columns a quarter of them would take three lines each');
	assert.equal(setting(over(6), HOLDS).columns, 1, 'in two columns more than a quarter would run over');
	assert.equal(setting(run('other.test/', 'a', 39).concat(['other.test/one-address-that-is-very-long-indeed/and-goes-on-and-on-for-a-line-or-more/to-its-end']), HOLDS).columns, 3, 'one long address among forty does not hold the list back');
	assert.equal(setting(run('other.test/', 'a', 11).concat(['other.test/one-address-that-is-very-long-indeed/and-goes-on-and-on-for-a-line-or-more/to-its-end']), HOLDS).columns, 3, 'nor among twelve: one address may always run over');
	assert.equal(setting(run('other.test/', 'a', 10).concat(Array(2).fill('other.test/one-address-that-is-very-long-indeed/and-goes-on-and-on-for-a-line-or-more/to-its-end')), HOLDS).columns, 1, 'two of twelve that would take three lines each leave the list as it was');
	assert.deepEqual(setting(short, HOLDS).keys, [], `no keys under ${KEYS_FROM} addresses`);
});

test('what many addresses of a long list begin with stands once, under a key: the longest beginning an address has', () => {
	const docs = 'docs.test/doc/refman/8.0/en/';
	const addresses = [
		...run(`${docs}date-and-time-functions.html#`, 'function_', 30),
		...run(`${docs}string-functions.html#`, 'function_', 20),
		...run(`${docs}other-`, 'page', 12),
		`${docs}string-functions.html#`,
		...run('www.tutorial.test/', 'mysql-', 40),
		...run('rare.test/some/long/path/', 'x', 3),
	];
	const set = setting(addresses, HOLDS);
	assert.deepEqual(set.keys, [docs, `${docs}date-and-time-functions.html#`, `${docs}string-functions.html#`, 'www.tutorial.test/'], 'in the order of the alphabet');
	const of = (words) => set.entries[addresses.indexOf(words)];
	assert.deepEqual(of(`${docs}date-and-time-functions.html#function_7`), { key: 1, words: 'function_7' });
	assert.deepEqual(of(`${docs}other-page3`), { key: 0, words: 'other-page3' }, 'under the shorter key where no longer one fits');
	assert.deepEqual(of(`${docs}string-functions.html#`), { key: 0, words: 'string-functions.html#' }, 'an address that is a key\'s own words does not stand under it: nothing would follow');
	assert.deepEqual(of('www.tutorial.test/mysql-0'), { key: 3, words: 'mysql-0' });
	assert.deepEqual(of('rare.test/some/long/path/x1'), { key: -1, words: 'rare.test/some/long/path/x1' }, 'a beginning few addresses have gets no key');
	assert.equal(set.entries.length, addresses.length);
	assert.equal(set.columns, 3, 'what is left of the addresses is short');
	// (every entry says its address: the key's words and its own)
	set.entries.forEach((entry, at) => assert.equal((entry.key < 0 ? '' : set.keys[entry.key]) + entry.words, addresses[at]));
});

test('keys are used only where they save sheets, and never more than a reader can take in', () => {
	// (forty addresses that share a host and nothing else worth a line: the list is as long with keys as without)
	const hosts = Array.from({ length: KEYS_FROM }, (_, at) => `site${at % 20}.test/a-page-of-its-own/${at}`);
	assert.deepEqual(setting(hosts, HOLDS).keys, []);
	// (under KEYS_FROM addresses nothing is shortened, whatever they share)
	assert.deepEqual(setting(run('docs.test/doc/refman/8.0/en/string-functions.html#', 'function_', KEYS_FROM - 1), HOLDS).keys, []);
	// (twelve beginnings that are each worth a key: KEYS_MOST get one, the ones that save the most)
	const many = Array.from({ length: 12 }, (_, at) => run(`docs.test/doc/refman/8.0/en/file-${String.fromCharCode(97 + at)}.html#`, 'function_', 10 + at)).flat();
	const set = setting(many, HOLDS);
	assert.equal(set.keys.length, KEYS_MOST);
	assert.ok(set.keys.includes('docs.test/doc/refman/8.0/en/file-l.html#') && !set.keys.includes('docs.test/doc/refman/8.0/en/file-a.html#'));
});

/** A page with `many` links to a reference's functions and as many to a tutorial, as a reference sheet has them. */
function longList(many) {
	return furnitureView({
		build: (doc) => Array.from({ length: many }, (_, at) => h(doc, 'p', {},
			h(doc, 'a', { href: `https://docs.test/doc/refman/8.0/en/string-functions.html#function_a-b${at}` }, 'Docs'), ' ',
			h(doc, 'a', { href: `https://www.tutorial.test/mysql-string-functions/mysql-${at}` }, 'Tutorial'))),
	});
}

test('a long list on the page: the keys over the list, each entry its key and what follows, the list in columns; and all of it goes again', () => {
	const view = longList(30);
	const before = pageText(view.doc);
	const ctx = notes(view.contextFor({ links: 'notes' }));
	const end = view.text.querySelector('.pe-end');
	assert.deepEqual(end.children.map((child) => child.className || child.tagName), ['pe-end-title', 'pe-end-keys', 'OL']);
	assert.deepEqual(end.querySelectorAll('.pe-end-key').map((line) => [textOf(line.querySelector('.pe-key')), textOf(line.querySelector('.pe-url'))]), [
		['A', 'docs.test/doc/refman/8.0/en/string-functions.html#'],
		['B', 'www.tutorial.test/mysql-string-functions/'],
	]);
	const list = end.querySelector('ol');
	assert.equal(list.getAttribute('data-pe-end-cols'), '3');
	const items = end.querySelectorAll('li');
	assert.equal(items.length, 61, 'sixty addresses, and the sample page\'s own');
	// (in a column an address may break before a hyphen, an underline, a full stop or a '#', and after a slash; a hyphen is held to what follows it)
	// (under a key the words are the address's end, and the link is the whole address)
	assert.equal(markup(items[1]), '<li><b>2</b><span class="pe-end-words" data-pe-keyed=""><b class="pe-key">A</b><a class="pe-end-link" href="https://docs.test/doc/refman/8.0/en/string-functions.html#function_a-b0"><i class="pe-url"><span class="pe-addr">function<wbr></wbr>_a<wbr></wbr><span class="pe-nobr">-b</span>0</span></i></a></span></li>');
	assert.equal(markup(items[2]), '<li><b>3</b><span class="pe-end-words" data-pe-keyed=""><b class="pe-key">B</b><a class="pe-end-link" href="https://www.tutorial.test/mysql-string-functions/mysql-0"><i class="pe-url"><span class="pe-addr">mysql<wbr></wbr><span class="pe-nobr">-0</span></span></i></a></span></li>');
	// (every entry is a link to the address its number stands for, and the keys' own lines are none)
	const page = 'https://site.test/docs/sample';
	const hrefOf = new Map(view.text.querySelectorAll('[data-pe-ref]').map((link) => [link.getAttribute('data-pe-ref'), addressOf(link, page).href]));
	for (const item of items) assert.equal(item.querySelector('a.pe-end-link').getAttribute('href'), hrefOf.get(textOf(item.querySelector('b'))));
	assert.equal(end.querySelector('.pe-end-keys').querySelectorAll('a').length, 0);
	// (an address no key fits stands whole, without a key)
	assert.equal(items[0].querySelector('.pe-key'), null);
	assert.equal(items[0].querySelector('.pe-end-words').hasAttribute('data-pe-keyed'), false);
	assert.deepEqual(links.facts(ctx), { noted: 61, columns: 3, keys: 2 });
	// (the numbers are the text's, in its order: a note is found by its number as before)
	assert.deepEqual(items.map((item) => textOf(item.querySelector('b'))), Array.from({ length: 61 }, (_, at) => String(at + 1)));
	ctx.ledger.restore();
	assert.equal(pageText(view.doc), before);
});

test('the sizes the columns are reckoned with are the stylesheet\'s', () => {
	// (furniture/links.js > SHEET repeats them: a line's type and gap, the number's column, the address's size, the gap between columns)
	assert.match(rulesFor('.pe-end li'), /gap: 7pt;.*font-size: 0\.86em;/s);
	assert.match(rulesFor('.pe-end li > b'), /flex: 0 0 2em;/);
	assert.match(rulesFor('.pe-end :is(li, .pe-end-key) i.pe-url'), /font-family: var\(--pe-mono\); font-size: 0\.92em;/);
	assert.match(rulesFor('.pe-end ol[data-pe-end-cols]'), /column-gap: 18pt;/);
	for (const columns of [2, 3]) assert.match(rulesFor(`.pe-end ol[data-pe-end-cols='${columns}']`), new RegExp(`column-count: ${columns};`));
	// (the keys stay with the list they lead, and a key's letter is no block of its own: no line ends after it)
	assert.match(rulesFor('.pe-end .pe-end-keys'), /break-inside: avoid; break-after: avoid;/);
	assert.doesNotMatch(rulesFor('.pe-end b.pe-key'), /display:/);
});
