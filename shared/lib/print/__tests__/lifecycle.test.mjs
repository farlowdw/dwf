/**
 * lifecycle.test.mjs: the life of the print edition (../lifecycle.js with ../frame.js), driven
 * with a fake page: what enter marks, that exit gives the page back to the letter with scroll,
 * focus and title, also where a piece wrote over what the frame had set, complete or untouched
 * when the core fails, a failing piece contained, a stay for some of the pieces alone, the
 * count and its cache, the count's own layout handed to the preview (who is asked, when, and who
 * takes the layout away when nobody shows it), the preview's sheets taken down before a count and
 * the preview told of a print before the count for it, also a preview that begins only while that
 * print is on its way, the pieces run once more where a face came after they had measured without
 * it, the faces a measure saw on their way, what an earlier settle told told again, apply and the
 * session, page views, the browser's print events, a print that began before the engine was there
 * (the time the shell hands over, through ../index.js too) or where no page was shown, a collapsing
 * box told its end, and told it once more where the page was paused (two frames after the pause, by a
 * timer where the window has none, and not where its animation runs by then or an edition is on
 * again), the wait of a print for what a choice asks for and for the faces, and the window's scrolls
 * kept from the page's own listeners for the length of a stay.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new phase or a new thing exit puts back gets a case here. setUp() makes the page and the
 *   engine; the pieces, the settle and the detectors are the test's own (createEngine's third
 *   argument), so nothing here depends on what the real forms, furniture or measure do. What a
 *   count calls, in order and with what, is written down by setUpCount(). A real page in a real
 *   browser is the proof command's business, not this file's.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { PRINT_WAIT_MS } from '../faces.js';
import { boot, getEdition, installPrintListeners, setPage } from '../index.js';
import { createEngine } from '../lifecycle.js';
import { withPreset } from '../options.js';
import { MADE } from '../page.js';
import { SESSION_KEY } from '../session.js';
import { assertSame, blogPage, docsPage, fakeWindow, h, mdxPage, pageText } from './fakeDom.mjs';
import { FACES_LIMIT_MS } from '../faces.js';

const PAGE = Object.freeze({ kind: 'doc', permalink: '/docs/sample', title: 'Sample', pluginId: 'default', unlisted: false });

/** What a settle gives back, with a chosen number of sheets. */
function settled(sheets) {
	return { exact: true, paper: 'a4', textArea: { w: 641, h: 945 }, sheets, blocks: [], headings: new Map(), perSheet: [], ms: 1, rounds: 2, converged: true, holes: { before: 0, closed: [], left: [] } };
}

/** A page, an engine on it and the page's edition. `lists` are the pieces; `settle` the measure; `parts` more of the engine's parts to replace. */
function setUp({ make = docsPage, lists = {}, settle = () => settled(3), env = {}, page = PAGE, parts: replaced = {} } = {}) {
	const win = fakeWindow();
	const parts = make(win);
	const engine = createEngine(win, { site: { title: 'Site', lang: 'en' }, words: {}, config: {}, bridge: {}, ...env }, {
		lists: { forms: [], fit: [], furniture: [], ...lists },
		settle,
		afterEnter() {},
		afterCount() {},
		...replaced,
	});
	const edition = engine.setPage(page);
	return { win, engine, edition, ...parts };
}

/** The issues the edition logged, as their codes. */
function issueCodes(edition) {
	return edition.log.read().issues.map((issue) => issue.code);
}

test('enter marks the page for paper and returns the facts', () => {
	const { edition, html, breadcrumbs, article, text, doc } = setUp();
	const facts = edition.enter({ tone: 'light', size: 'l' });
	assert.equal(facts.entered, true);
	assert.equal(facts.kind, 'doc');
	assert.equal(facts.tone, 'fallback');
	assert.equal(facts.options.size, 'l');
	assert.equal(facts.has.sections, 2);
	assert.equal(html.getAttribute('data-pe'), 'on');
	assert.equal(html.getAttribute('data-pe-kind'), 'doc');
	assert.equal(html.getAttribute('data-theme'), 'light');
	assert.equal(html.getAttribute('data-pe-tone'), 'light');
	assert.equal(html.getAttribute('data-pe-size'), 'l');
	assert.equal(html.getAttribute('data-pe-pagenumbers'), 'bottom-right');
	assert.equal(html.getAttribute('data-pe-tocdepth'), 'auto');
	assert.equal(html.hasAttribute('data-pe-sections'), false, 'a per-page option is not mirrored');
	assert.equal(html.hasAttribute('data-pe-view'), false);
	assert.equal(html.hasAttribute('data-pe-studio'), false);
	assert.match(html.style.getPropertyValue('--pe-area'), /^\d+px$/);
	assert.equal(breadcrumbs.hasAttribute('data-pe-off'), true);
	assert.equal(text.hasAttribute('data-pe-off'), false);
	assert.equal(article.parentElement.hasAttribute('data-pe-path'), true);
	assert.equal(doc.querySelector('.navbar').hasAttribute('data-pe-off'), true);
	assert.equal(doc.querySelector('.theme-doc-sidebar-container').hasAttribute('data-pe-off'), true);
	assert.equal(doc.querySelector('script').hasAttribute('data-pe-off'), false, 'a script is no box of the page');
	assert.equal(doc.body.hasAttribute('data-pe-path'), false);
	assert.equal(edition.entered, true);
	assert.deepEqual(issueCodes(edition), []);
});

test('exit gives the page back to the letter, with scroll, focus and title', () => {
	const { edition, win, doc, first } = setUp();
	const link = doc.querySelector('.navbar a');
	link.focus();
	win.scrollTo(0, 420);
	const before = pageText(doc);
	edition.enter({ tone: 'light' }, { studio: true });
	assert.notEqual(pageText(doc), before);
	win.scrollTo(0, 0);
	first.focus();
	assert.equal(edition.exit(), true);
	assert.equal(pageText(doc), before);
	assert.deepEqual([win.scrollX, win.scrollY], [0, 420]);
	assertSame(doc.activeElement, link);
	assert.equal(doc.title, 'Sample | Site');
	assert.equal(edition.entered, false);
	assert.deepEqual(issueCodes(edition), []);
	assert.equal(edition.exit(), false, 'a second exit does nothing');
});

test('exit gives the focus back to the element named at enter, whatever has it then', () => {
	const { edition, doc, first } = setUp();
	const link = doc.querySelector('.navbar a');
	// (the options step is drawn first and takes the focus: it names the element that had it)
	first.focus();
	edition.enter({ tone: 'light' }, { studio: true, focus: link });
	assert.equal(edition.exit(), true);
	assertSame(doc.activeElement, link);
	// (nothing had it: nothing is given it, and what has it now keeps it)
	first.focus();
	edition.enter({ tone: 'light' }, { studio: true, focus: null });
	assert.equal(edition.exit(), true);
	assertSame(doc.activeElement, first);
	// (the page's body is no element to give the focus to)
	edition.enter({ tone: 'light' }, { studio: true, focus: doc.body });
	assert.equal(edition.exit(), true);
	assertSame(doc.activeElement, first);
	assert.deepEqual(issueCodes(edition), []);
});

test('a style attribute and a class attribute come back exactly as they were written', () => {
	const { edition, html, text, doc } = setUp();
	html.setAttribute('style', 'color:red');
	text.setAttribute('class', 'theme-doc-markdown  markdown');
	const before = pageText(doc);
	edition.enter();
	edition.exit();
	assert.equal(pageText(doc), before);
	assert.equal(html.getAttribute('style'), 'color:red');
});

test('what a piece writes over what the frame has set goes back first, and the frame\'s own after it: to the letter, at the exit and between two choices', () => {
	// (each has a ledger of its own: taken back in the other order the frame would give the page its own words back, and
	// the piece would then put the frame's marks on it again)
	const over = {
		id: 'over',
		order: 1,
		apply({ doc, text, ledger, facts }) {
			const html = doc.documentElement;
			ledger.style(html, '--pe-area', '500px');
			ledger.attr(html, 'data-pe-size', facts.options.size === 'l' ? 'xl' : 'xs');
			ledger.attr(html, 'data-pe-kind', null);
			ledger.cls(text, ['lent'], ['markdown']);
			for (const element of doc.querySelectorAll('[data-pe-off]')) ledger.attr(element, 'data-pe-off', null);
		},
	};
	for (const make of [docsPage, blogPage, mdxPage]) {
		const { edition, doc, html, text } = setUp({ make, lists: { furniture: [over] } });
		html.setAttribute('style', 'color:red');
		text.setAttribute('class', `${text.getAttribute('class') || 'plain'}  own`);
		const before = pageText(doc);
		edition.enter({ size: 'm' });
		assert.deepEqual([html.style.getPropertyValue('--pe-area'), html.getAttribute('data-pe-size'), doc.querySelectorAll('[data-pe-off]').length], ['500px', 'xs', 0], make.name);
		edition.apply({ size: 'l' });
		assert.equal(html.getAttribute('data-pe-size'), 'xl', make.name);
		edition.apply({ size: 's' });
		edition.exit();
		assert.equal(pageText(doc), before, make.name);
		assert.deepEqual(issueCodes(edition), [], `${make.name}: and nothing had to be swept away`);
		// (a plain print the same way)
		edition.enter();
		edition.count();
		edition.exit();
		assert.equal(pageText(doc), before, make.name);
		assert.deepEqual(issueCodes(edition), [], make.name);
	}
});

test('a stay for some of the pieces alone (`only`) runs those and no other, at every choice, and where the pieces run once more', async () => {
	const ran = [];
	const asked = [];
	const piece = (id) => ({ id, order: 1, apply: () => ran.push(id) });
	const form = (id) => ({
		id, order: 1,
		find: (ctx) => [ctx.text],
		apply: () => ran.push(id),
		asked: () => true,
		ready() {
			asked.push(id);
			return Promise.resolve();
		},
	});
	const { edition, doc } = setUp({ lists: { forms: [form('a form'), form('another')], fit: [piece('a fit')], furniture: [piece('the foot'), piece('the head')] } });
	const all = ['a form', 'another', 'a fit', 'the foot', 'the head'];
	// (its promise tells whoever listens at once, so nothing else that waits can come between)
	let tell = null;
	const mono = { family: 'Mono', weight: '600', style: 'normal', status: 'loading', loaded: { then: (keep) => { tell = keep; } } };
	doc.fonts = { forEach: (visit) => visit(mono) };
	const facts = edition.enter({ size: 'm' }, { only: ['the foot', 'a form'] });
	assert.deepEqual([ran.splice(0), facts.only], [['a form', 'the foot'], ['the foot', 'a form']]);
	edition.apply({ size: 'l' });
	assert.deepEqual([ran.splice(0), edition.facts.only], [['a form', 'the foot'], ['the foot', 'a form']], 'the next choice');
	mono.status = 'loaded';
	tell();
	edition.count();
	assert.deepEqual(ran.splice(0), ['a form', 'the foot'], 'a face has come: the same pieces once more');
	await edition.faces();
	assert.deepEqual([asked, ran.splice(0)], [['a form'], ['a form', 'the foot']], 'and what the choices ask for is asked of those');
	edition.exit();
	// (the next opening is a whole one, and a list of no names is a stay without pieces)
	const whole = edition.enter();
	assert.deepEqual([ran.splice(0), 'only' in whole], [all, false]);
	edition.exit();
	edition.enter({}, { only: [] });
	assert.deepEqual(ran, []);
	edition.exit();
	assert.deepEqual(issueCodes(edition).filter((code) => code !== 'not-ready'), []);
});

test('with the options step: the view marks, the reader\'s own mode, and the tall panel', () => {
	const { edition, html } = setUp();
	const facts = edition.enter({ tone: 'light' }, { studio: true });
	assert.equal(facts.studio, true);
	assert.equal(html.getAttribute('data-pe-view'), '');
	assert.equal(html.getAttribute('data-pe-ui'), 'dark', 'the page was in dark mode before the edition');
	assert.equal(html.getAttribute('data-pe-studio'), '');
	edition.tall(true);
	assert.equal(html.getAttribute('data-pe-studio'), 'tall');
	assert.equal(edition.apply({ size: 's' }).studio, 'tall', 'a change of options keeps the panel as it is');
	assert.equal(html.getAttribute('data-pe-studio'), 'tall');
	edition.tall(false);
	assert.equal(html.getAttribute('data-pe-studio'), '');
});

test('a blog post: the text root is lent the docs classes and the title header is marked', () => {
	const { edition, text, header, doc } = setUp({ make: blogPage, page: { ...PAGE, kind: 'post', permalink: '/blog/a-post' } });
	const before = pageText(doc);
	const facts = edition.enter();
	assert.equal(facts.kind, 'post');
	assert.equal(text.classList.contains('theme-doc-markdown'), true);
	assert.equal(header.hasAttribute('data-pe-head'), true);
	assert.equal(header.hasAttribute('data-pe-off'), false);
	edition.exit();
	assert.equal(pageText(doc), before);
});

test('a blog post entered again while the edition is on keeps its title header (a choice in the options step)', () => {
	// What the title block does on a post: it puts its own nodes between the title header and the text.
	const seen = [];
	const block = {
		id: 'block',
		order: 1,
		apply(ctx) {
			seen.push(ctx.header);
			ctx.ledger.insert(h(ctx.doc, 'div', { class: 'pe-meta' }, 'made'), ctx.text.parentNode, ctx.text);
		},
	};
	const { edition, text, header, doc } = setUp({ make: blogPage, lists: { furniture: [block] }, page: { ...PAGE, kind: 'post', permalink: '/blog/a-post' } });
	const before = pageText(doc);
	edition.enter({}, { studio: true });
	assert.equal(text.previousElementSibling.className, 'pe-meta', 'the made node stands between the header and the text');
	edition.apply({ size: 'l' });
	edition.enter({ size: 'm' }, { studio: true });
	assert.deepEqual(seen, [header, header, header], 'every entry is given the title header');
	assert.equal(header.hasAttribute('data-pe-head'), true);
	assert.equal(doc.querySelectorAll('.pe-meta').length, 1, 'one made node, not one per entry');
	edition.exit();
	assert.equal(pageText(doc), before);
	assert.equal(doc.querySelectorAll('.pe-meta').length, 0);
});

test('a standalone page: the article itself is the text', () => {
	const { edition, article, doc } = setUp({ make: mdxPage, page: { ...PAGE, kind: 'page', permalink: '/about' } });
	const before = pageText(doc);
	const facts = edition.enter();
	assert.equal(facts.kind, 'page');
	assert.equal(article.classList.contains('theme-doc-markdown'), true);
	assert.equal(article.classList.contains('markdown'), true);
	edition.exit();
	assert.equal(pageText(doc), before);
});

test('white space in headings is made plain while the edition is on', () => {
	const { edition, doc, first } = setUp();
	const second = doc.getElementById('second');
	edition.enter();
	assert.equal(first.childNodes[0].nodeValue, 'First section');
	assert.equal(second.childNodes[0].nodeValue, 'Area given by ', 'the space before a formula that ends the heading is a word space');
	assert.equal(second.querySelector('.katex').textContent, ' x  y ', 'a formula keeps its own text');
	assert.equal(doc.querySelector('pre code').textContent, 'let  a = 1;');
	edition.exit();
	assert.equal(first.childNodes[0].nodeValue, '  First\n  section ');
});

test('a piece that throws is contained: its changes go back, the rest goes on, the page restores', () => {
	const order = [];
	const bad = {
		id: 'bad',
		order: 1,
		find: (ctx) => [ctx.text.querySelector('table')],
		apply(el, ctx) {
			order.push('bad');
			ctx.ledger.attr(el, 'data-pe-half', 'done');
			throw new Error('boom');
		},
	};
	const good = {
		id: 'good',
		order: 2,
		find: (ctx) => Array.from(ctx.text.querySelectorAll('table')),
		apply(el, ctx) {
			order.push('good');
			ctx.ledger.attr(el, 'data-pe-good', '');
		},
	};
	const furniture = { id: 'note', order: 1, apply: (ctx) => ctx.ledger.insert(h(ctx.doc, 'p', { class: 'pe-note' }, 'x'), ctx.text, null) };
	const { edition, doc, tables } = setUp({ lists: { forms: [good, bad], furniture: [furniture] } });
	const before = pageText(doc);
	const facts = edition.enter();
	assert.equal(facts.entered, true);
	assert.deepEqual(order, ['bad', 'good', 'good'], 'forms run in ascending order');
	assert.equal(tables[0].hasAttribute('data-pe-half'), false, 'the failed piece left its element as it was');
	assert.equal(tables[0].hasAttribute('data-pe-good'), true);
	assert.equal(doc.querySelectorAll(`[${MADE}]`).length, 1);
	assert.deepEqual(facts.forms.bad, { found: 1, applied: 0, failed: 1, notReady: 0 });
	assert.deepEqual(facts.forms.good, { found: 2, applied: 2, failed: 0, notReady: 0 });
	const issue = edition.log.read().issues.find((entry) => entry.code === 'failed:bad');
	assert.equal(issue.severity, 'error');
	assert.equal(issue.data.message, 'boom');
	edition.exit();
	assert.equal(pageText(doc), before);
});

test('complete or untouched: when the frame fails there is no edition and no trace of one', () => {
	const { edition, doc, html, win } = setUp();
	win.scrollTo(0, 77);
	const before = pageText(doc);
	html.refuses = (name) => name === 'data-pe-kind';
	const facts = edition.enter();
	delete html.refuses;
	assert.equal(facts.entered, false);
	assert.equal(facts.reason, 'failed');
	assert.match(facts.error, /refused/);
	assert.equal(edition.entered, false);
	assert.equal(pageText(doc), before);
	assert.equal(win.scrollY, 77);
	assert.ok(issueCodes(edition).includes('failed:enter'));
	assert.equal(edition.enter().entered, true, 'the next enter works');
});

test('a page with no article, or one React has not taken over yet, is left alone', async () => {
	const none = setUp({ make: (win) => ({ doc: win.document }) });
	assert.deepEqual(none.edition.enter(), { entered: false, reason: 'no-article', error: null, kind: null, has: null });
	const early = setUp();
	early.html.setAttribute('data-has-hydrated', 'false');
	const before = pageText(early.doc);
	assert.equal(early.edition.enter().reason, 'not-hydrated');
	assert.equal(pageText(early.doc), before);
	let prepared = false;
	const waiting = early.edition.ready().then(() => {
		prepared = true;
	});
	await Promise.resolve();
	assert.equal(prepared, false, 'ready waits for React');
	early.html.setAttribute('data-has-hydrated', 'true');
	await waiting;
	assert.equal(early.edition.enter().entered, true);
});

test('count settles once, answers in the agreed shape and keeps its answer', () => {
	let runs = 0;
	const { edition } = setUp({
		settle: () => {
			runs += 1;
			return settled(runs === 1 ? 3 : 4);
		},
	});
	assert.equal(edition.count().error, 'not-entered');
	assert.equal(edition.measured, null);
	assert.equal(edition.enter().count, null);
	assert.equal(edition.measured, null, 'on, and nothing settled yet');
	const counted = edition.count();
	assert.deepEqual(Object.keys(counted), ['sheets', 'exact', 'rounds', 'converged', 'holes', 'ms']);
	assert.deepEqual({ ...counted, ms: 0 }, { sheets: 3, exact: true, rounds: 2, converged: true, holes: { before: 0, closed: [], left: [] }, ms: 0 });
	assert.equal(edition.count(), counted, 'a second count is the first one');
	assert.equal(runs, 1);
	assert.equal(edition.facts.count, counted);
	assert.equal(edition.measured.sheets, 3);
	assert.equal(edition.count({ fresh: true }).sheets, 4);
	assert.ok(issueCodes(edition).includes('count-changed'), 'two counts of one state that disagree are an issue');
});

/** What a settle adds to its result when it leaves its last layout up (measure/paginate.js, `show`). */
const SHOWN = Object.freeze({ W: 641, H: 945, pitch: 737, originX: 0, repeats: Object.freeze([]) });

/** The result of a settle that left its last layout up. */
function settledShown(sheets) {
	return { ...settled(sheets), shown: { ...SHOWN } };
}

/** What the detectors read of the page before a count. */
const SEEN = Object.freeze({ shown: new Map() });

/**
 * setUp() with everything a count calls written down: `calls` names it, in order (beforeCount, wants, settle,
 * afterCount, take, unshow), `given` keeps what each was given, by name. The preview (wants, take) is registered;
 * what each answers is the test's. The edition is entered as the options step enters it.
 */
function setUpCount({ wants = () => true, take = () => true, settle = () => settledShown(5), unshow = () => {}, beforeCount = () => SEEN, afterCount = () => {} } = {}) {
	const calls = [];
	const given = { beforeCount: [], wants: [], settle: [], afterCount: [], take: [], unshow: [] };
	const noted = (name, answer) => (...args) => {
		calls.push(name);
		given[name].push(args);
		return answer(...args);
	};
	const page = setUp({
		settle: noted('settle', settle),
		parts: { beforeCount: noted('beforeCount', beforeCount), afterCount: noted('afterCount', afterCount), unshow: noted('unshow', unshow) },
	});
	const taker = { wants: noted('wants', wants), take: noted('take', take) };
	page.edition.taking(taker);
	page.edition.enter({}, { studio: true });
	return { ...page, calls, given, taker };
}

test('a count with the preview there: it is asked before the settle, the settle leaves its layout up, and the preview is given it last', () => {
	const at = {};
	const { edition, calls, given } = setUpCount({
		// (Read as it is called: the count changes the settle's result on its way.)
		afterCount: (ctx, measured) => {
			at.detectors = 'shown' in measured;
		},
		take: () => {
			at.count = edition.facts.count;
			at.measured = edition.measured;
			return true;
		},
	});
	const { ctx } = edition;
	const counted = edition.count();
	assert.deepEqual(calls, ['beforeCount', 'wants', 'settle', 'afterCount', 'take']);
	for (const name of ['beforeCount', 'wants', 'settle', 'afterCount', 'take']) assertSame(given[name][0][0], ctx, name);
	assert.deepEqual(given.settle[0][1], { show: true });
	assert.deepEqual(given.take[0][1], { ...settled(5), ...SHOWN }, 'the settle\'s result and what the layout adds, in one');
	assert.equal(at.detectors, false, 'the detectors see the result as ever');
	assert.equal('shown' in edition.measured, false, 'and so does whoever reads it later');
	assert.deepEqual(edition.measured, settled(5));
	// The count's answer is the usual one, and stands already when the preview reads it.
	assert.deepEqual({ ...counted, ms: 0 }, { sheets: 5, exact: true, rounds: 2, converged: true, holes: { before: 0, closed: [], left: [] }, ms: 0 });
	assert.equal(Object.isFrozen(counted), true);
	assert.ok(at.count === counted && at.measured === edition.measured, 'the facts and the result were in place when the sheets were shown');
	assert.deepEqual(issueCodes(edition), []);
});

test('the preview says no, or cannot say: the settle is asked for no layout, and nobody is given one', () => {
	const no = () => {
		throw new Error('no pane');
	};
	for (const wants of [() => false, () => undefined, no]) {
		const { edition, calls, given } = setUpCount({ wants, settle: () => settled(5) });
		assert.equal(edition.count().sheets, 5);
		assert.deepEqual(calls, ['beforeCount', 'wants', 'settle', 'afterCount']);
		assert.deepEqual(given.settle[0][1], {}, 'no show');
		assert.deepEqual(issueCodes(edition), []);
	}
});

test('a settle that could keep no layout, though asked, or that failed: the preview is given nothing and nothing is taken away', () => {
	const kept = setUpCount({ settle: () => settled(4) });
	assert.equal(kept.edition.count().sheets, 4);
	assert.deepEqual(kept.given.settle[0][1], { show: true });
	assert.deepEqual(kept.calls, ['beforeCount', 'wants', 'settle', 'afterCount']);
	const failed = setUpCount({
		settle: () => {
			throw new Error('no layout');
		},
	});
	assert.equal(failed.edition.count().error, 'failed:settle');
	assert.deepEqual(failed.calls, ['beforeCount', 'wants', 'settle']);
});

test('a layout the preview does not show after all is taken away, once; the count is the count all the same', () => {
	const fails = () => {
		throw new Error('no paper');
	};
	for (const take of [() => false, () => undefined, fails]) {
		// (Also where the layout will not go: that is the page's measure to say, never the count's to throw.)
		for (const unshow of [() => {}, fails]) {
			const { edition, calls, given } = setUpCount({ take, unshow });
			const counted = edition.count();
			assert.deepEqual(calls, ['beforeCount', 'wants', 'settle', 'afterCount', 'take', 'unshow']);
			assertSame(given.unshow[0], [edition.ctx]);
			assert.equal(counted.sheets, 5);
			assert.equal(edition.facts.count, counted);
			assert.equal('shown' in edition.measured, false);
		}
	}
});

test('a second count asks nobody and settles nothing; a fresh one asks the preview again; count({ show: false }) asks it too and goes by nothing it says', () => {
	const { edition, calls, given } = setUpCount();
	const counted = edition.count();
	const first = calls.length;
	assert.equal(edition.count(), counted);
	assert.equal(calls.length, first, 'the count kept is given without a settle');
	edition.count({ fresh: true });
	// (A layout the count before may have left up is taken away before the detectors read the page.)
	assert.deepEqual(calls.slice(first), ['unshow', 'beforeCount', 'wants', 'settle', 'afterCount', 'take']);
	const second = calls.length;
	const plain = setUpCount({ settle: () => settled(5) });
	plain.edition.count({ show: false });
	// (Asked, so that the preview's entry stands in the ledger before the settle; a yes is not gone by.)
	assert.deepEqual(plain.calls, ['beforeCount', 'wants', 'settle', 'afterCount'], 'asked before the settle, and nothing is taken');
	assertSame(plain.given.wants[0][0], plain.edition.ctx);
	assert.deepEqual(plain.given.settle[0][1], {}, 'and the settle leaves nothing up');
	edition.count({ show: false });
	assert.equal(calls.length, second, 'a count that is there already is given with show off too');
	assert.equal(given.take.length, 2);
});

test('a count for a print asks the preview before its settle: the entry the preview makes then stands in the ledger before the settle begins, and nothing comes behind it', () => {
	// (A preview as preview/pager.js is one: its one entry in a stay's ledger is made as it is asked, and once.)
	const held = new WeakSet();
	const hold = (ctx) => {
		if (held.has(ctx.ledger)) return;
		held.add(ctx.ledger);
		ctx.ledger.undo(() => {});
	};
	const at = {};
	const { edition, calls, given } = setUpCount({
		// (it prints: no layout is wanted, the entry is made all the same)
		wants: (ctx) => {
			hold(ctx);
			return false;
		},
		settle: (ctx) => {
			at.settle = ctx.ledger.size;
			return settled(5);
		},
	});
	const before = edition.ctx.ledger.size;
	edition.count({ show: false });
	assert.deepEqual(calls, ['beforeCount', 'wants', 'settle', 'afterCount']);
	assert.equal(at.settle, before + 1, 'the entry stood before the settle began');
	assert.deepEqual(given.settle[0][1], {}, 'nothing is left up for a print');
	// (the print is over, the sheets come back on this very ledger: the entry is there already)
	hold(edition.ctx);
	assert.equal(edition.ctx.ledger.size, at.settle, 'the ledger is as long as the settle left it: the next count starts from the page as enter left it');
	// (a preview that throws as it is asked is no trouble, for a print's count either)
	const thrown = setUpCount({ wants: () => { throw new Error('no'); }, settle: () => settled(5) });
	assert.equal(thrown.edition.count({ show: false }).sheets, 5);
});

test('busy: true while a phase of the edition runs, for whoever must tell a piece\'s own print events from a print', () => {
	const seen = [];
	const { edition } = setUpCount({
		wants: () => {
			seen.push(['wants', edition.busy]);
			return false;
		},
		settle: () => {
			seen.push(['settle', edition.busy]);
			return settled(5);
		},
	});
	assert.equal(edition.busy, false, 'at rest');
	edition.count();
	assert.deepEqual(seen, [['wants', true], ['settle', true]]);
	assert.equal(edition.busy, false, 'and at rest again when the count is made');
	edition.exit();
	assert.equal(edition.busy, false);
});

test('taking(): null, or anything without both of its functions, and no count leaves a layout up', () => {
	for (const other of [null, undefined, {}, { wants: () => true }, { take: () => true }, { wants: () => true, take: 'later' }]) {
		const { edition, calls, given } = setUpCount({ settle: () => settled(5) });
		edition.taking(other);
		edition.count();
		assert.deepEqual(calls, ['beforeCount', 'settle', 'afterCount'], JSON.stringify(other));
		assert.deepEqual(given.settle[0][1], {});
	}
	// (Registered again, it is asked again: the preview opens and closes with the options step.)
	const { edition, calls, taker } = setUpCount();
	edition.taking(null);
	edition.taking(taker);
	edition.count();
	assert.deepEqual(calls, ['beforeCount', 'wants', 'settle', 'afterCount', 'take']);
});

test('a count for the browser\'s print asks the preview before its settle and takes nothing from it: with the options step open, and for a print without it', () => {
	// (The preview says yes here, as one that has not heard of the print would: the count does not go by it.)
	const { engine, edition, win, calls, given } = setUpCount({ settle: () => settled(5) });
	engine.installPrintListeners();
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.deepEqual(calls, ['beforeCount', 'wants', 'settle', 'afterCount'], 'the options step was open, its count not made yet: asked, nothing taken');
	assert.deepEqual(given.settle[0][1], {}, 'the browser prints the page when the listener returns: no layout stays up');
	assert.equal(edition.facts.count.sheets, 5);
	win.dispatchEvent(new win.Event('afterprint'));
	edition.exit();
	calls.length = 0;
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(edition.entered, true, 'a print from the page itself enters by itself');
	assert.deepEqual(calls, ['beforeCount', 'wants', 'settle', 'afterCount'], 'with a preview still registered');
	assert.deepEqual(given.settle[1][1], {});
	assert.equal(given.take.length, 0);
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(edition.entered, false);
});

test('what the detectors ask of the page is read before the settle, and its answer handed to them after it', () => {
	const seen = { shown: new Map([['a picture', true]]) };
	const { edition, calls, given } = setUpCount({ beforeCount: () => seen, settle: () => settled(5), wants: () => false });
	edition.count();
	assert.ok(calls.indexOf('beforeCount') < calls.indexOf('settle') && calls.indexOf('settle') < calls.indexOf('afterCount'), calls.join(' '));
	const [ctx, measured, answer] = given.afterCount[0];
	assertSame(ctx, edition.ctx);
	assert.equal(measured, edition.measured);
	assert.equal(answer, seen, 'the very answer, as the third argument');

	// A look that fails takes nothing from the count: it is logged, and the detectors get no answer.
	const failing = setUpCount({
		beforeCount: () => {
			throw new Error('no picture');
		},
		settle: () => settled(5),
	});
	assert.equal(failing.edition.count().sheets, 5);
	assert.equal(failing.given.afterCount[0][2], null);
	assert.deepEqual(issueCodes(failing.edition), ['failed:detectors']);
});

test('a settle that throws is contained: the edition stays on and says the count failed', () => {
	const { edition, doc } = setUp({
		settle: (ctx) => {
			ctx.ledger.attr(ctx.text, 'data-pe-settling', '');
			throw new Error('no layout');
		},
	});
	const before = pageText(doc);
	edition.enter();
	const counted = edition.count();
	assert.equal(counted.error, 'failed:settle');
	assert.equal(counted.sheets, 0);
	assert.equal(counted.exact, false);
	assert.equal(doc.querySelectorAll('[data-pe-settling]').length, 0, 'what the settle changed went back');
	assert.equal(edition.entered, true);
	assert.ok(issueCodes(edition).includes('failed:settle'));
	edition.exit();
	assert.equal(pageText(doc), before);
});

test('apply changes options while entered, keeps them for the session, and exit still restores', () => {
	const { edition, win, html, doc } = setUp();
	const before = pageText(doc);
	assert.equal(edition.apply({ size: 'l' }).reason, 'not-entered');
	edition.enter({ sections: ['first'] });
	assert.equal(win.sessionStorage.getItem(SESSION_KEY), null, 'enter stores nothing');
	const facts = edition.apply({ size: 'l', tone: 'dark', junk: 1, density: 'no such value' });
	assert.equal(facts.entered, true);
	assert.equal(facts.options.size, 'l');
	assert.equal(facts.options.density, 'regular', 'a bad value leaves the choice as it was');
	assert.deepEqual(facts.options.sections, ['first'], 'a per-page choice lasts as long as the stay');
	assert.equal(html.getAttribute('data-pe-size'), 'l');
	assert.equal(html.getAttribute('data-theme'), 'dark');
	const stored = JSON.parse(win.sessionStorage.getItem(SESSION_KEY));
	assert.equal(stored.size, 'l');
	assert.equal('sections' in stored, false, 'a per-page choice is never stored');
	assert.equal('junk' in stored, false);
	assert.deepEqual(stored, { tone: 'dark', size: 'l' }, 'what was chosen, and no default with it');
	edition.exit();
	assert.equal(pageText(doc), before);
	assert.equal(edition.enter().options.size, 'l', 'an enter without options uses the session\'s');
	assert.equal(edition.options.sections, null);
});

test('the session keeps what the reader chose, and never what of the page is printed: the next opening starts as on screen', () => {
	const { edition, win } = setUp();
	edition.enter();
	// (everything opened up and a look chosen, as the starting point "Complete" and one row of the options step do)
	const open = edition.apply({ details: 'open', tabs: 'all', anim: 'frames', docs: 'pages', size: 'l' });
	assert.deepEqual([open.options.details, open.options.tabs, open.options.anim, open.options.docs], ['open', 'all', 'frames', 'pages'], 'for this stay');
	assert.deepEqual(JSON.parse(win.sessionStorage.getItem(SESSION_KEY)), { size: 'l' }, 'the one choice of a look, and no default with it');
	edition.exit();
	// (an enter with nothing given: the options step opening, a bare Ctrl/Cmd+P)
	for (const given of [undefined, null]) {
		const again = edition.enter(given);
		assert.deepEqual([again.options.details, again.options.tabs, again.options.anim, again.options.docs], ['asis', 'active', 'still', 'card'], 'the page as it shows');
		assert.equal(again.options.size, 'l', 'the look is kept');
		edition.exit();
	}
	// A choice taken back is no longer kept, and a tab that holds a whole set of an earlier build starts from this build's defaults.
	edition.enter();
	edition.apply({ size: 'm' });
	assert.deepEqual(JSON.parse(win.sessionStorage.getItem(SESSION_KEY)), {});
	edition.exit();
	win.sessionStorage.setItem('pe-options', JSON.stringify({ ...edition.enter().options, links: 'off', details: 'open' }));
	edition.exit();
	const fresh = edition.enter();
	assert.equal(fresh.options.links, 'notes', 'the addresses of links are printed unless the reader of this build says no');
	assert.equal(fresh.options.details, 'asis');
	edition.exit();
});

test('a bare print after a stay that opened everything: the page as it shows, in the look the reader set', () => {
	const { engine, edition, win, html } = setUp();
	engine.installPrintListeners();
	edition.enter({}, { studio: true });
	// (a look first, then the starting point "Complete" as the options step applies it: the options in use with what it names)
	edition.apply({ size: 's', density: 'compact', links: 'off' });
	const whole = edition.apply(withPreset('complete', edition.options));
	assert.deepEqual([whole.options.details, whole.options.tabs, whole.options.anim], ['open', 'all', 'frames'], 'for this stay');
	assert.deepEqual([whole.options.size, whole.options.density, whole.options.links], ['s', 'compact', 'off'], 'the look stays under the starting point');
	assert.deepEqual(JSON.parse(win.sessionStorage.getItem(SESSION_KEY)), { size: 's', density: 'compact', links: 'off' }, 'and it is what the session keeps');
	assert.equal(whole.preset, 'complete+compact');
	edition.exit();
	// (Ctrl/Cmd+P on the page, with no options step: nothing of "everything opened" is left)
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(html.getAttribute('data-pe'), 'on');
	assert.deepEqual([edition.options.details, edition.options.tabs, edition.options.anim, edition.options.docs], ['asis', 'active', 'still', 'card'], 'what the page shows');
	assert.deepEqual(['data-pe-details', 'data-pe-tabs', 'data-pe-anim', 'data-pe-docs'].map((name) => html.getAttribute(name)), ['asis', 'active', 'still', 'card'], 'and the stylesheet is told so');
	assert.deepEqual([edition.options.size, edition.options.density, edition.options.links], ['s', 'compact', 'off'], 'in the look that was kept');
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(html.hasAttribute('data-pe'), false);
	// (and the next options step opens the same way, with both said: as on screen, compact)
	const next = edition.enter(undefined, { studio: true });
	assert.equal(next.preset, 'screen+compact');
	edition.exit();
});

test('setPage: another page ends the edition and drops what was kept; the same page keeps it', () => {
	const { engine, edition, doc } = setUp();
	const before = pageText(doc);
	edition.enter();
	edition.ctx.cache.set('made', 1);
	const cache = edition.ctx.cache;
	assertSame(engine.setPage({ ...PAGE }), edition, 'the same permalink and kind is the same page view');
	assert.equal(edition.entered, true);
	assert.equal(cache.get('made'), 1);
	const next = engine.setPage({ ...PAGE, permalink: '/docs/other' });
	assert.ok(next !== edition, 'another page has an edition of its own');
	assert.equal(edition.entered, false, 'the old page\'s edition was left');
	assert.equal(pageText(doc), before);
	assert.equal(cache.size, 0, 'what was kept for the old page is dropped');
	assertSame(engine.getEdition(), next);
	next.enter();
	next.ctx.cache.set('made', 2);
	const second = next.ctx.cache;
	assertSame(engine.setPage(null), null);
	assertSame(engine.getEdition(), null);
	assert.equal(second.size, 0);
	assert.equal(pageText(doc), before);
});

test('a plain browser print: beforeprint enters and counts at once, afterprint restores once', () => {
	let settles = 0;
	const { engine, edition, win, doc, html } = setUp({
		settle: () => {
			settles += 1;
			return settled(2);
		},
	});
	engine.installPrintListeners();
	engine.installPrintListeners();
	assert.equal(win.listening('beforeprint'), 2, 'installing twice listens once: the core\'s listener and the tone\'s second one');
	win.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ tone: 'dark', size: 's', sections: ['first'] }));
	win.scrollTo(0, 300);
	const before = pageText(doc);
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(html.getAttribute('data-pe'), 'on', 'the edition is on when the listener returns');
	assert.equal(html.getAttribute('data-pe-tone'), 'dark', 'with the session\'s choices');
	assert.equal(edition.options.sections, null, 'and no per-page choice');
	assert.equal(settles, 1);
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(settles, 1, 'a second beforeprint changes nothing');
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(pageText(doc), before);
	assert.equal(win.scrollY, 300);
	assert.equal(doc.querySelectorAll(`[${MADE}]`).length, 0);
	assert.equal(win.listening('pointerdown'), 0);
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(pageText(doc), before, 'a late afterprint does nothing');
	assert.equal(win.sessionStorage.getItem(SESSION_KEY), JSON.stringify({ tone: 'dark', size: 's', sections: ['first'] }), 'a print stores nothing');
});

test('print events: the options step keeps its edition, other pages and the PDF viewer print plainly', () => {
	const { engine, edition, win, doc, html } = setUp();
	engine.installPrintListeners();
	edition.enter({}, { studio: true });
	win.dispatchEvent(new win.Event('beforeprint'));
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(edition.entered, true, 'afterprint leaves the options step\'s edition alone');
	assert.notEqual(edition.facts.count, null, 'beforeprint counted it');
	edition.exit();
	doc.body.setAttribute('class', 'rpv-print__body-printing');
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(html.hasAttribute('data-pe'), false, 'the PDF viewer\'s own print stands alone');
	doc.body.removeAttribute('class');
	engine.setPage(null);
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(html.hasAttribute('data-pe'), false, 'a page that does not print is printed as it is');
});

test('a browser that never sends afterprint: the next real press on the page leaves the edition, once the print\'s dialog can be up', () => {
	const { engine, edition, win, doc } = setUp();
	engine.installPrintListeners();
	const before = pageText(doc);
	win.dispatchEvent(new win.Event('beforeprint'));
	win.dispatchEvent({ type: 'pointerdown', isTrusted: false });
	assert.equal(edition.entered, true, 'a press made by script does not count');
	// (the browser may still wait for a face before it lays the page out: taken off now, the page printed without the edition)
	win.press();
	win.clock += PRINT_WAIT_MS - 1;
	win.press();
	assert.equal(edition.entered, true, 'nor does a press before the dialog can be up');
	assert.equal(win.listening('pointerdown'), 1, 'the next one is still listened for');
	win.clock += 1;
	win.dispatchEvent({ type: 'pointerdown', isTrusted: false });
	assert.equal(edition.entered, true);
	win.press();
	assert.equal(edition.entered, false);
	assert.equal(pageText(doc), before);
	assert.equal(win.listening('pointerdown'), 0);
});

test('a second print where no browser told the end of the first is waited for from its own beginning: no press on the page takes the edition off any sooner', () => {
	// ("the reader's next press on the page, PRINT_WAIT_MS or more after the print began […] until then the browser may
	//  still wait for a face, its dialog not up, and the page printed without the edition if it were taken off")
	const { engine, edition, win } = setUp();
	engine.installPrintListeners();
	win.dispatchEvent(new win.Event('beforeprint'));
	win.clock += PRINT_WAIT_MS * 3;
	win.dispatchEvent(new win.Event('beforeprint'));
	win.clock += 700;
	assert.equal(edition.printing, true, 'known by its own beginning, not by the first one\'s');
	win.press();
	assert.equal(edition.entered, true, 'the second print is on');
	win.clock += PRINT_WAIT_MS;
	win.press();
	assert.equal(edition.entered, false);
});

test('the edition says that a print is on its way from the browser\'s beforeprint until its afterprint, and no longer than a browser can wait before its dialog is up', () => {
	// (the options step asks as it opens: a dialog drawn under a print on its way leaves its modal state at once)
	const { engine, edition, win } = setUp();
	engine.installPrintListeners();
	assert.equal(edition.printing, false, 'at rest');
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(edition.printing, true);
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(edition.printing, false, 'its end was told');
	win.dispatchEvent(new win.Event('beforeprint'));
	win.clock += PRINT_WAIT_MS - 1;
	assert.equal(edition.printing, true, 'no end told yet');
	win.clock += 1;
	assert.equal(edition.printing, false, 'by then its dialog is up, and nothing is drawn under it');
	win.dispatchEvent(new win.Event('afterprint'));
	// (the step open, a print begun under it, and the step closed before the browser has laid the page out)
	edition.enter(null, { studio: true });
	win.dispatchEvent(new win.Event('beforeprint'));
	edition.exit();
	assert.deepEqual([edition.entered, edition.printing], [false, true], 'the step has gone; the print it left behind is still on its way');
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(edition.printing, false);
});

test('a print that began before the engine was there is known by the time the shell hands over: until its end is told, and no longer than a browser can wait', () => {
	// ("when a print began that the browser still has on its way as the engine starts (the window's clock, ms), where
	//  the shell has noted one; else null")
	const { engine, edition, win } = setUp();
	const began = win.clock - 700;
	engine.installPrintListeners(began);
	assert.equal(edition.printing, true, 'the engine heard no beforeprint');
	win.clock = began + PRINT_WAIT_MS - 1;
	assert.equal(edition.printing, true);
	win.clock = began + PRINT_WAIT_MS;
	assert.equal(edition.printing, false, 'by its own age, not from the moment it was handed over');

	const ended = setUp();
	ended.engine.installPrintListeners(ended.win.clock);
	ended.win.dispatchEvent(new ended.win.Event('afterprint'));
	assert.equal(ended.edition.printing, false, 'the browser has told its end');

	// (the options step opened under it: counted in the go it is dressed in, its preview told before that)
	const { calls, taker, ...step } = setUpCount({ settle: () => settled(5) });
	step.edition.exit();
	step.edition.taking({ ...taker, before: () => calls.push('before') });
	step.engine.installPrintListeners(step.win.clock);
	step.edition.enter(null, { studio: true });
	assert.deepEqual(calls, ['before', 'beforeCount', 'wants', 'settle', 'afterCount']);
});

test('no print is known where the shell hands over no time; and a second call hands nothing over and takes nothing back', () => {
	for (const none of [[], [undefined], [null]]) {
		const { engine, edition, win } = setUp();
		engine.installPrintListeners(...none);
		assert.equal(edition.printing, false, JSON.stringify(none));
		win.dispatchEvent(new win.Event('beforeprint'));
		assert.equal(edition.printing, true, 'and the browser\'s own word is heard as ever');
	}
	const late = setUp();
	late.engine.installPrintListeners();
	late.engine.installPrintListeners(late.win.clock);
	assert.equal(late.edition.printing, false, 'the engine hears of every print itself by then');
	const kept = setUp();
	kept.engine.installPrintListeners(kept.win.clock);
	kept.engine.installPrintListeners();
	assert.equal(kept.edition.printing, true);
});

test('the time the shell hands to the engine\'s front door reaches the page\'s edition', () => {
	// (../index.js has one engine for its window's whole life: this is the only test here that goes through it)
	const win = fakeWindow();
	docsPage(win);
	const own = Object.getOwnPropertyDescriptor(globalThis, 'window');
	globalThis.window = win;
	try {
		boot({ site: { title: 'Site', lang: 'en' }, words: {}, config: {}, bridge: {} });
		installPrintListeners(win.clock);
		setPage(PAGE);
		assert.equal(getEdition().printing, true);
		win.dispatchEvent(new win.Event('afterprint'));
		assert.equal(getEdition().printing, false);
	} finally {
		if (own) Object.defineProperty(globalThis, 'window', own);
		else delete globalThis.window;
	}
});

test('a print that begins where no page of the edition is shown is noted all the same: the page that is shown next knows of it', () => {
	const { engine, win } = setUp();
	engine.installPrintListeners();
	engine.setPage(null);
	win.dispatchEvent(new win.Event('beforeprint'));
	const next = engine.setPage({ ...PAGE, permalink: '/docs/next' });
	assert.deepEqual([next.entered, next.printing], [false, true]);
	const after = engine.setPage({ ...PAGE, permalink: '/docs/after' });
	assert.equal(after.printing, true, 'and so does the page shown after that one, the print on its way still');
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(after.printing, false);
});

test('a stay that the options step has entered since is the step\'s own: no press on the page and no late afterprint ends it', () => {
	const { engine, edition, win, doc, html } = setUp();
	engine.installPrintListeners();
	const before = pageText(doc);
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(edition.entered, true, 'a print the browser started, whose end nobody told yet');
	edition.enter(null, { studio: true });
	assert.equal(html.hasAttribute('data-pe-studio'), true, 'the options step opens meanwhile');
	win.clock += PRINT_WAIT_MS;
	win.press();
	assert.equal(edition.entered, true, 'a press, as on a control of the step, leaves its edition on');
	assert.equal(win.listening('pointerdown'), 0, 'and no further press is listened for');
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(edition.entered, true, 'and so does the afterprint of the print that came first');
	edition.exit();
	assert.equal(pageText(doc), before, 'the step\'s own exit gives the page back as it was before that print');
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(edition.entered, true, 'the next print the browser starts is a stay of its own again');
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(edition.entered, false);
	assert.equal(pageText(doc), before);
});

test('print events a piece sends while it is applied are not answered', () => {
	let pokes = 0;
	const poker = {
		id: 'poker',
		order: 1,
		find: (ctx) => [ctx.text],
		apply(el, ctx) {
			pokes += 1;
			ctx.win.dispatchEvent(new ctx.win.Event('beforeprint'));
			ctx.win.dispatchEvent(new ctx.win.Event('afterprint'));
		},
	};
	const { engine, edition, win } = setUp({ lists: { forms: [poker] } });
	engine.installPrintListeners();
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(pokes, 1, 'the piece ran once: its own beforeprint did not enter again');
	assert.equal(edition.entered, true, 'its own afterprint did not leave the edition');
	win.dispatchEvent(new win.Event('afterprint'));
	assert.equal(edition.entered, false);
});

test('an afterprint that comes from a piece as it is applied, or as the page is counted, is not the end of the browser\'s print: that is on its way still, and its edition stays on', () => {
	const poke = (ctx) => {
		ctx.win.dispatchEvent(new ctx.win.Event('beforeprint'));
		ctx.win.dispatchEvent(new ctx.win.Event('afterprint'));
	};
	const asApplied = { lists: { furniture: [{ id: 'poker', order: 1, apply: poke }] } };
	const asCounted = { settle: (ctx) => { poke(ctx); return settled(3); } };
	for (const [when, parts] of [['as it is applied', asApplied], ['as the page is counted', asCounted]]) {
		const { engine, edition, win } = setUp(parts);
		engine.installPrintListeners();
		win.dispatchEvent(new win.Event('beforeprint'));
		assert.deepEqual([edition.entered, edition.printing], [true, true], when);
		win.dispatchEvent(new win.Event('afterprint'));
		assert.deepEqual([edition.entered, edition.printing], [false, false], `${when}: the browser's own ends it`);
	}
});

test('what a piece leaves behind outside the ledger is removed and reported', () => {
	const stray = {
		id: 'stray',
		order: 1,
		apply(ctx) {
			const node = h(ctx.doc, 'div', { [MADE]: '' }, 'left behind');
			ctx.text.appendChild(node);
			ctx.doc.documentElement.setAttribute('data-pe-stray', '');
		},
	};
	const { edition, doc } = setUp({ lists: { furniture: [stray] } });
	const before = pageText(doc);
	edition.enter();
	edition.exit();
	assert.equal(pageText(doc), before);
	const issue = edition.log.read().issues.find((entry) => entry.code === 'restore-mismatch');
	assert.equal(issue.data.leftovers, 2);
});

test('a collapsing box caught half-way through its animation is told the end once the page is given back', () => {
	const { edition, doc, win } = setUp();
	win.TransitionEvent = class {
		constructor(type, init) {
			Object.assign(this, { type }, init);
		}
	};
	const box = (style) => {
		const node = h(doc, 'div', { style });
		node.got = [];
		node.dispatchEvent = (event) => node.got.push(`${event.type}:${event.propertyName}:${event.bubbles}`);
		doc.body.appendChild(node);
		return node;
	};
	const opening = box('display: block; overflow: hidden; height: 120px; will-change: height; transition: height 250ms ease-in-out');
	const closing = box('display: block; overflow: hidden; height: 0px; will-change: height');
	const rest = [
		box('display: block; overflow: visible; height: auto; will-change: height'),
		box('display: none; overflow: hidden; height: 0px; will-change: height'),
		box('display: block; height: 40px; will-change: transform'),
		box('display: block; will-change: height'),
	];
	const before = pageText(doc);
	edition.enter();
	assert.deepEqual([opening.got, closing.got], [[], []], 'not while the edition is on');
	edition.exit();
	assert.deepEqual([opening.got, closing.got], [['transitionend:height:true'], ['transitionend:height:true']]);
	assert.deepEqual(rest.map((node) => node.got.length), [0, 0, 0, 0], 'a box at rest and another script\'s box are left alone');
	assert.equal(edition.log.read().steps.find((step) => step.name === 'restore').data.told, 2);
	assert.equal(pageText(doc), before);
	assert.deepEqual(issueCodes(edition), []);
	// A box whose telling throws does not keep the page from being given back.
	opening.dispatchEvent = () => {
		throw new Error('no');
	};
	edition.enter();
	edition.exit();
	assert.equal(edition.entered, false);
	assert.deepEqual(issueCodes(edition), []);
});

/** A collapsing box in the middle of its animation, and at its end, as the site's own script writes them. */
const HALF_WAY = 'display: block; overflow: hidden; height: 120px; will-change: height';
const AT_ITS_END = 'display: block; overflow: visible; height: auto';

/** One that has only been asked to open: its script gives it its height with the next frame. */
const ASKED_TO_OPEN = 'display: block; overflow: hidden; height: 0px; will-change: height';

/**
 * setUp() with the browser's prints answered, for collapsing boxes. half(more) puts one on the page in the middle of its
 * animation, with `more` of a browser's parts (getAnimations): `sent` counts how often it was told its end, and its style
 * says whether it has heard, which it does only while the page is not `paused`. printed(paused) is a print from beginning
 * to end, the page paused at its end or not. frame() draws one frame, and win.runTimers() runs the timers alone: frames are
 * no timers here, for it matters which of the two is waited for (`frames`: false, a window that has none).
 */
function setUpBoxes({ frames = true } = {}) {
	const page = setUp();
	const { engine, win, doc } = page;
	engine.installPrintListeners();
	win.TransitionEvent = class {};
	let asked = [];
	win.requestAnimationFrame = frames ? (run) => asked.push(run) : undefined;
	const frame = () => {
		const due = asked;
		asked = [];
		for (const run of due) run();
	};
	const state = { paused: false };
	const half = (more = {}) => {
		const box = h(doc, 'div', { style: HALF_WAY });
		box.sent = 0;
		box.dispatchEvent = () => {
			box.sent += 1;
			if (!state.paused) box.setAttribute('style', AT_ITS_END);
		};
		doc.body.appendChild(box);
		return Object.assign(box, more);
	};
	const printed = (paused) => {
		win.dispatchEvent(new win.Event('beforeprint'));
		state.paused = paused;
		win.dispatchEvent(new win.Event('afterprint'));
		state.paused = false;
	};
	return { ...page, half, printed, frame, stands: (box) => [box.sent, box.getAttribute('style')] };
}

test('a collapsing box that could not hear its end, the page paused for the print, is told it once more when the pause is over: two frames on, not at once and not in the first of them', () => {
	// ("A page that the browser has paused for a print a script began hears no event the page sends itself […], and the box
	//  stayed half-way on the reader's page […]. The boxes are told once more when the pause is over: two frames on, not at once.")
	const { edition, win, half, printed, frame, stands } = setUpBoxes();
	const box = half();
	printed(true);
	assert.deepEqual(stands(box), [1, HALF_WAY], 'told, and not heard');
	win.runTimers();
	assert.deepEqual(stands(box), [1, HALF_WAY], 'not by a timer: that comes before the frames the pause held back');
	frame();
	assert.deepEqual(stands(box), [1, HALF_WAY], 'not in the first frame');
	frame();
	assert.deepEqual(stands(box), [2, AT_ITS_END]);
	assert.deepEqual(issueCodes(edition), []);
});

test('a box that had only been asked to open as the page was paused is given its height in a frame the pause held back: it is told after that, and ends as high as its text', () => {
	// ("told before that, it kept that height for good, and no longer followed its text")
	const { win, half, printed, frame, stands } = setUpBoxes();
	const box = half();
	box.setAttribute('style', ASKED_TO_OPEN);
	win.requestAnimationFrame(() => box.setAttribute('style', HALF_WAY));
	printed(true);
	assert.deepEqual(stands(box), [1, ASKED_TO_OPEN]);
	win.runTimers();
	for (let drawn = 0; drawn < 4; drawn += 1) frame();
	assert.deepEqual(stands(box), [2, AT_ITS_END]);
});

test('in a window that has no frames the box is told once more by a timer of no length', () => {
	const { win, half, printed, stands } = setUpBoxes({ frames: false });
	const box = half();
	printed(true);
	assert.deepEqual(stands(box), [1, HALF_WAY]);
	assert.equal(win.timers.filter(({ run, ms }) => run && !ms).length, 1, 'the first thing after the pause');
	win.runTimers();
	assert.deepEqual(stands(box), [2, AT_ITS_END]);
});

test('a box whose animation runs by the second telling is left to it, and the boxes after it are told; at the first telling every box is told, whatever runs', () => {
	// ("a box whose animation runs by then began once the pause was over, ends by itself, and is left alone")
	const { half, printed, frame, stands } = setUpBoxes();
	const running = half({ getAnimations: () => [{}] });
	const still = half({ getAnimations: () => [] });
	printed(true);
	assert.deepEqual([stands(running), stands(still)], [[1, HALF_WAY], [1, HALF_WAY]], 'the edition has just cut both short');
	frame();
	frame();
	assert.deepEqual(stands(running), [1, HALF_WAY], 'left alone');
	assert.deepEqual(stands(still), [2, AT_ITS_END]);
});

test('nothing is told a second time where every box has heard, where no box was told as the edition left, or while an edition is on again', () => {
	const { edition, half, printed, frame, stands } = setUpBoxes();
	const heard = half();
	printed(false);
	assert.deepEqual(stands(heard), [1, AT_ITS_END]);
	frame();
	frame();
	assert.equal(heard.sent, 1, 'it no longer reads half-way');
	// (no box was half-way as the edition left: one that the reader sets going the moment after runs to its own end)
	printed(true);
	const pressed = half();
	frame();
	frame();
	assert.deepEqual(stands(pressed), [0, HALF_WAY]);
	pressed.remove();
	// (the options step opened, or a second print, before the second frame: that stay gives the box its paper height, and tells it as it leaves)
	const under = half();
	printed(true);
	frame();
	edition.enter(null, { studio: true });
	frame();
	assert.deepEqual(stands(under), [1, HALF_WAY], 'not while the edition is on');
	edition.exit();
	assert.deepEqual(stands(under), [2, AT_ITS_END]);
});

test('a box that fails as it is told once more breaks nothing, and is not told a third time', () => {
	const { edition, half, printed, frame } = setUpBoxes();
	const deaf = half();
	deaf.dispatchEvent = () => {
		deaf.sent += 1;
		if (deaf.sent > 1) throw new Error('told again, it fails');
	};
	printed(false);
	for (let drawn = 0; drawn < 6; drawn += 1) assert.doesNotThrow(frame, 'nobody hears of an error in a frame');
	assert.equal(deaf.sent, 2);
	assert.deepEqual(issueCodes(edition), []);
});

test('a piece that changes the page outside the ledger and marks nothing is caught by the fingerprint', async () => {
	const sloppy = { id: 'sloppy', order: 1, apply: (ctx) => ctx.text.appendChild(h(ctx.doc, 'p', {}, 'unmarked')) };
	const { edition, win } = setUp({ lists: { furniture: [sloppy] } });
	edition.enter();
	edition.exit();
	await untilQuiet(win);
	const issue = edition.log.read().issues.find((entry) => entry.code === 'restore-mismatch');
	assert.deepEqual(issue.data.fields, ['elements', 'text']);
	assert.equal(issue.data.quiet, true, 'text and elements are compared once the page is quiet');
});

test('the title a piece sets goes back, but a newer title stays', () => {
	const titled = { id: 'titled', order: 1, apply: (ctx) => { ctx.doc.title = 'Sample - Site'; } };
	const { edition, doc } = setUp({ lists: { furniture: [titled] } });
	edition.enter();
	assert.equal(doc.title, 'Sample - Site');
	edition.exit();
	assert.equal(doc.title, 'Sample | Site', 'the piece forgot its undo: exit put the title back');
	edition.enter();
	doc.title = 'Another page | Site';
	edition.exit();
	assert.equal(doc.title, 'Another page | Site', 'a title written meanwhile is a newer one');
});

/**
 * A site's shell that switches the colour mode as ToneBridge does (on <html>, which `htmlOf()` gives),
 * writing down every call. `answer(tone)` is what setTone answers.
 */
function fakeShell(calls, htmlOf, answer = () => true) {
	let held = null;
	return {
		setTone(tone) {
			calls.push(`set ${tone}`);
			held ??= htmlOf().getAttribute('data-theme');
			htmlOf().setAttribute('data-theme', tone);
			return answer(tone);
		},
		restoreTone() {
			calls.push('restore');
			if (held === null) return false;
			htmlOf().setAttribute('data-theme', held);
			held = null;
			return true;
		},
		settleTone() {
			calls.push('settle');
		},
	};
}

/** setUp() with a fake shell on the page's own <html>. */
function setUpWithShell(calls, answer) {
	let page = null;
	page = setUp({ env: { bridge: fakeShell(calls, () => page.html, answer) } });
	return page;
}

test('the tone: the shell switches it and is undone; a print from the options step waits for a quiet page', async () => {
	const calls = [];
	const { edition, win, html, doc } = setUpWithShell(calls);
	const before = pageText(doc);
	const facts = edition.enter({ tone: 'light' }, { studio: true });
	assert.equal(facts.tone, 'bridge');
	assert.equal(html.getAttribute('data-theme'), 'light', 'the shell switched the mode');
	assert.equal(html.getAttribute('data-pe-tone'), 'light');
	const printing = edition.print();
	assert.equal(typeof printing.then, 'function');
	assert.equal(win.printed, 0, 'nothing is printed before the page is quiet');
	win.runTimers();
	await printing;
	assert.equal(win.printed, 1, 'then it is counted afresh and printed');
	assert.equal(edition.facts.count.sheets, 3);
	edition.exit();
	assert.deepEqual(calls, ['set light', 'restore']);
	assert.equal(pageText(doc), before);
	assert.deepEqual(issueCodes(edition), []);
});

test('the tone: a shell that cannot switch leaves the page as it is, in the reader\'s mode, and says so', () => {
	for (const answer of [() => false, () => { throw new Error('no provider'); }]) {
		const calls = [];
		const { edition, win, html, doc } = setUpWithShell(calls, answer);
		const before = pageText(doc);
		const facts = edition.enter({ tone: 'light' });
		assert.equal(facts.entered, false);
		assert.equal(facts.reason, 'failed');
		assert.deepEqual(issueCodes(edition).filter((code) => code.startsWith('failed:')), ['failed:tone', 'failed:enter']);
		assert.equal(calls.at(-1), 'restore', 'the undo, recorded first, still asks the shell to put back what it did');
		assert.equal(html.hasAttribute('data-pe'), false);
		assert.equal(html.getAttribute('data-theme'), 'dark');
		assert.equal(pageText(doc), before);
		edition.print();
		assert.equal(win.printed, 1, 'the browser prints the page as it is');
	}
});

test('a bare print with a shell: it switches inside beforeprint, a second listener commits once more, afterprint mirrors it', () => {
	const calls = [];
	const { engine, win, html, doc } = setUpWithShell(calls);
	engine.installPrintListeners();
	win.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ tone: 'light' }));
	const before = pageText(doc);
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.deepEqual(calls, ['set light', 'settle']);
	assert.equal(html.getAttribute('data-theme'), 'light');
	win.dispatchEvent(new win.Event('afterprint'));
	assert.deepEqual(calls, ['set light', 'settle', 'restore', 'settle']);
	assert.equal(pageText(doc), before);
});

/**
 * setUpWithShell() and a part of the page that follows the colour mode, as a diagram or the PDF viewer
 * does: `draw(text)` is that part drawing itself again, which on a real page comes after the switch.
 */
function setUpWithFollower(calls, extra = {}) {
	let page = null;
	page = setUp({ env: { bridge: fakeShell(calls, () => page.html) }, ...extra });
	const part = h(page.doc, 'p', {}, 'drawn for dark');
	page.text.appendChild(part);
	return { ...page, draw: (words) => { part.childNodes[0].nodeValue = words; } };
}

/** Lets the quiet watch end (its timers) and what waits on it run. */
async function untilQuiet(win) {
	win.runTimers();
	await new Promise((done) => setImmediate(done));
}

test('a light print on a dark page: what the page\'s own parts draw again is compared once the page is quiet', async () => {
	const calls = [];
	const { edition, win, html, doc, draw } = setUpWithFollower(calls);
	const before = pageText(doc);
	edition.enter({ tone: 'light' });
	draw('drawn for the light mode');
	edition.exit();
	assert.equal(html.getAttribute('data-theme'), 'dark');
	assert.deepEqual(issueCodes(edition), [], 'not yet: the part has not drawn itself again');
	assert.deepEqual(edition.log.read().steps.find((step) => step.name === 'restore').data.later, ['text']);
	draw('drawn for dark');
	await untilQuiet(win);
	assert.equal(pageText(doc), before);
	assert.deepEqual(issueCodes(edition), [], 'drawn again for dark: the page is as it was');

	edition.enter({ tone: 'light' });
	draw('drawn for the light mode');
	edition.exit();
	await untilQuiet(win);
	const issue = edition.log.read().issues.find((entry) => entry.code === 'restore-mismatch');
	assert.deepEqual(issue.data, { fields: ['text'], failed: [], leftovers: 0, quiet: true }, 'still not as it was once quiet: logged');
});

test('a check left for the quiet page is dropped when the edition is entered again first', async () => {
	const calls = [];
	const { edition, win, draw } = setUpWithFollower(calls);
	edition.enter({ tone: 'light' });
	draw('drawn for the light mode');
	edition.exit();
	edition.enter({ tone: 'light' });
	await untilQuiet(win);
	assert.deepEqual(issueCodes(edition), [], 'the first check is dropped: the new stay has a check of its own');
	edition.exit();
	draw('drawn for dark');
	await untilQuiet(win);
	assert.deepEqual(issueCodes(edition), [], 'the second stay began and ended with the part drawn for light: nothing to check');
});

test('with the reader\'s own mode, a part that draws itself again for the resize exit sends is compared once the page is quiet', async () => {
	const { edition, win, doc, draw } = setUpWithFollower([]);
	const before = pageText(doc);
	win.addEventListener('resize', () => win.setTimeout(() => draw('drawn for dark'), 0));
	edition.enter({ tone: 'dark' });
	draw('drawn for the sheet\'s width');
	edition.exit();
	assert.deepEqual(issueCodes(edition), [], 'not yet: the part draws itself again after exit has returned');
	assert.deepEqual(edition.log.read().steps.find((step) => step.name === 'restore').data.later, ['text']);
	await untilQuiet(win);
	assert.equal(pageText(doc), before);
	assert.deepEqual(issueCodes(edition), [], 'drawn again: the page is as it was');
});

test('what a piece leaves in the page is caught once the page is quiet, with the reader\'s own mode or the other', async () => {
	const sloppy = { id: 'sloppy', order: 1, apply: (ctx) => ctx.text.appendChild(h(ctx.doc, 'p', {}, 'unmarked')) };
	for (const tone of ['dark', 'light']) {
		const page = setUpWithFollower([], { lists: { furniture: [sloppy] } });
		page.edition.enter({ tone });
		page.edition.exit();
		assert.deepEqual(issueCodes(page.edition), [], `${tone}: not at once`);
		await untilQuiet(page.win);
		const late = page.edition.log.read().issues.find((entry) => entry.code === 'restore-mismatch');
		assert.deepEqual(late.data, { fields: ['elements', 'text'], failed: [], leftovers: 0, quiet: true }, `${tone}: what the piece left is caught`);
	}
});

test('ready prepares at idle without touching the page; print counts and asks the browser', async () => {
	const prepared = [];
	const slow = {
		id: 'slow',
		order: 1,
		find: (ctx) => Array.from(ctx.text.querySelectorAll('table')),
		async ready(el, ctx) {
			assertSame(ctx.ledger, null);
			prepared.push(el);
			ctx.cache.set(el, 'made');
		},
		apply() {},
	};
	const { edition, win, doc, tables } = setUp({ lists: { forms: [slow] } });
	const before = pageText(doc);
	assert.deepEqual(await edition.ready(), { started: 2, ready: 2, failed: 0, late: 0 });
	assert.deepEqual(await edition.ready(), { started: 0, ready: 2, failed: 0, late: 0 }, 'a second ready starts nothing again');
	assertSame(prepared, tables);
	assert.equal(pageText(doc), before);
	edition.print();
	assert.equal(win.printed, 1);
	edition.enter();
	edition.print();
	assert.equal(win.printed, 2);
	assert.notEqual(edition.facts.count, null, 'an entered edition is counted before the print');
});

test('faces(): nothing to wait for without an edition, or where no face is on its way; else a promise, and the log names what the count waited for', async () => {
	const { edition, win, doc } = setUp();
	assert.equal(edition.faces(), null, 'no edition on the page: nothing asks for a face');
	edition.enter();
	assert.equal(edition.faces(), null, 'a document that lists no faces');
	const before = pageText(doc);
	// (a face the edition's type calls for and the screen never used: on its way from the first layout on)
	let keep = null;
	const mono = { family: '"Plex Mono"', weight: '600', style: 'normal', status: 'loading', loaded: new Promise((resolve) => { keep = resolve; }) };
	doc.fonts = { forEach: (visit) => visit(mono) };
	const wait = edition.faces();
	assert.ok(wait && typeof wait.then === 'function', 'a promise while a face is on its way');
	win.clock += 17;
	mono.status = 'loaded';
	keep(mono);
	assert.deepEqual(await wait, { faces: ['Plex Mono 600 normal'], waited: 17, late: false, came: ['Plex Mono 600 normal'] });
	const steps = edition.log.read().steps.filter((step) => step.name === 'faces');
	assert.equal(steps.length, 1);
	assert.deepEqual(steps[0].data, { faces: ['Plex Mono 600 normal'], late: false });
	assert.equal(steps[0].ms, 17);
	assert.equal(pageText(doc), before, 'the wait changes nothing on the page');
	assert.equal(edition.faces(), null, 'the face is there: the next count waits for nothing');
	// (a set that cannot be read costs the count nothing)
	doc.fonts = { forEach: () => { throw new Error('no faces to list'); } };
	assert.equal(edition.faces(), null);
	edition.exit();
	doc.fonts = { forEach: (visit) => visit({ ...mono, status: 'loading' }) };
	assert.equal(edition.faces(), null, 'the page is given back: nothing is waited for');
});

/**
 * The page's set of faces with one that only the edition's type calls for. A layout that needs it (long() is one) puts
 * it on its way, and until arrive() the browser sets the text in the next family of the stack. arrive() gives the
 * face's promise back: whoever awaits it goes on once everyone who listened before has heard.
 */
function lateFace(doc) {
	let end = null;
	const face = {
		family: '"Plex Mono"',
		weight: '600',
		style: 'normal',
		status: 'unloaded',
		loaded: new Promise((resolve) => { end = resolve; }),
		/** A length read off the page: what it comes to in the face, or in the family that stands in for it. */
		long(there, standIn) {
			if (face.status === 'unloaded') face.status = 'loading';
			return face.status === 'loaded' ? there : standIn;
		},
		arrive() {
			face.status = 'loaded';
			end(face);
			return face.loaded;
		},
	};
	doc.fonts = { forEach: (visit) => visit(face) };
	return face;
}

/** The tallest a listing may be that is kept whole here: between what one of 22 rows comes to in its face and in the stand-in (both measured, on a real page). */
const WHOLE = 306;

/**
 * setUp() with a late face and a piece that goes by a length, as the one that keeps a listing whole does. `runs`: what
 * it read, run by run; `had`: whether the listing carried its mark, at each settle.
 */
function setUpLate({ lists = {}, ...rest } = {}) {
	const runs = [];
	const had = [];
	let face = null;
	const listing = (ctx) => ctx.text.querySelector('pre');
	const whole = {
		id: 'whole',
		order: 1,
		apply(ctx) {
			runs.push(face.long(304, 311));
			if (runs.at(-1) <= WHOLE) ctx.ledger.attr(listing(ctx), 'data-pe-short', '');
		},
	};
	const page = setUp({
		lists: { furniture: [whole], ...lists },
		settle: (ctx) => {
			had.push(listing(ctx).hasAttribute('data-pe-short'));
			return settled(3);
		},
		...rest,
	});
	face = lateFace(page.doc);
	return { ...page, runs, had, face };
}

test('where a face came that was on its way as the pieces measured, they run once more before the next settle: the page is the one every later stay gives', async () => {
	const { edition, doc, runs, had, face } = setUpLate();
	const before = pageText(doc);
	edition.enter();
	const standIn = edition.count();
	assert.deepEqual([runs, had], [[311], [false]], 'still on its way: there is nothing better to go by');
	assert.equal(edition.count(), standIn, 'and while it is, the count that stands is given as it is');
	assert.deepEqual([runs, had], [[311], [false]]);
	await face.arrive();
	// (A COUNT IN A STAND-IN: asked for afresh or not. The browser's own print command asks without, and printed the stand-in's page.)
	const inFace = edition.count();
	assert.deepEqual([runs, had], [[311, 304], [false, true]], 'the face has come: the count that stood is made anew, measured in the face and only then settled');
	assert.notEqual(inFace, standIn);
	assert.equal(edition.count(), inFace, 'which stands from then on');
	assert.deepEqual([runs, had], [[311, 304], [false, true]]);
	const counted = pageText(doc);
	edition.count({ fresh: true });
	assert.deepEqual([runs, had], [[311, 304], [false, true, true]], 'and the pieces once: they have the face now');
	edition.exit();
	assert.equal(pageText(doc), before, 'the page is given back to the letter');
	edition.enter();
	edition.count();
	assert.deepEqual(runs, [311, 304, 304]);
	assert.equal(pageText(doc), counted, 'a stay with the face there from the start is the same page');
	edition.exit();
	assert.equal(pageText(doc), before);
	assert.deepEqual(issueCodes(edition), []);
});

test('the options step\'s way, enter, faces(), count(): the facts and the options it holds stay the same objects, and nothing is in them or in the log twice', async () => {
	const seen = {
		id: 'seen',
		order: 1,
		find: (ctx) => Array.from(ctx.text.querySelectorAll('table')),
		apply(el, ctx) {
			ctx.ledger.attr(el, 'data-pe-seen', '');
			ctx.facts.docs.push({ name: ctx.log.el(el) });
		},
	};
	const bad = {
		id: 'bad',
		order: 1,
		apply() {
			throw new Error('boom');
		},
	};
	const { edition, win, runs, had, face, tables } = setUpLate({ lists: { forms: [seen], fit: [bad] } });
	const facts = edition.enter({ size: 'l' }, { studio: true });
	const { options } = edition;
	const [has, docs] = [{ ...facts.has }, [...facts.docs]];
	const wait = edition.faces();
	win.clock += 17;
	face.arrive();
	await wait;
	const counted = edition.count();
	assert.deepEqual([runs, had], [[311, 304], [true]]);
	assert.ok(edition.facts === facts && edition.options === options, 'the step reads both after the count');
	assert.equal(facts.count, counted);
	assert.deepEqual([facts.has, facts.docs], [has, docs]);
	assert.equal(docs.length, tables.length);
	assert.deepEqual(facts.forms, { seen: { found: tables.length, applied: tables.length, failed: 0, notReady: 0 } });

	const log = edition.log.read();
	const own = log.steps.filter((step) => step.run === log.run);
	assert.deepEqual(own.map((step) => step.name), ['enter', 'faces', 'forms', 'fit', 'furniture', 'enter', 'settle'], 'the enter, the wait, the pieces once more, the count');
	const [first, again] = own.filter((step) => step.name === 'enter').map((step) => step.data);
	assert.deepEqual(first, { studio: true, changes: first.changes });
	assert.deepEqual(again, { studio: true, changes: first.changes + 1, again: ['Plex Mono 600 normal'] }, 'which says why, and holds the mark the first one missed');
	assert.deepEqual(log.forms.map((entry) => [entry.run, entry.id]), [[log.run, 'seen']]);
	assert.deepEqual(log.issues.map((issue) => [issue.run, issue.code, issue.count]), [[log.run, 'failed:bad', 1]]);
});

test('for that only what the pieces wrote is taken back: the frame stays on the page, and the site\'s shell is not asked for the colour mode again', async () => {
	const calls = [];
	let page = null;
	page = setUpLate({ env: { bridge: fakeShell(calls, () => page.html) } });
	const { edition, html, doc, runs, face } = page;
	const before = pageText(doc);
	edition.enter({ tone: 'light' }, { studio: true });
	edition.tall(true);
	const marks = html.attributes.map(({ name, value }) => `${name}="${value}"`).sort();
	const taken = [];
	html.removeAttribute = function removeAttribute(name) {
		taken.push(name);
		return Object.getPrototypeOf(this).removeAttribute.call(this, name);
	};
	await face.arrive();
	edition.count();
	delete html.removeAttribute;
	assert.deepEqual(runs, [311, 304]);
	assert.deepEqual(taken, ['data-pe-studio'], 'the step\'s own mark alone: every piece works on the plain edition, as at enter');
	assert.deepEqual(html.attributes.map(({ name, value }) => `${name}="${value}"`).sort(), marks, 'and it is there again, the taller panel with it');
	assert.deepEqual(calls, ['set light']);
	edition.exit();
	assert.deepEqual(calls, ['set light', 'restore']);
	assert.equal(pageText(doc), before);
	assert.deepEqual(issueCodes(edition), []);
});

test('the pieces run once where no face was on its way as they measured, where it still is, and in a print the browser starts by itself', async () => {
	const there = setUpLate();
	await there.face.arrive();
	there.edition.enter();
	there.edition.count();
	there.edition.count({ fresh: true });
	assert.deepEqual([there.runs, there.had], [[304], [true, true]]);

	const still = setUpLate();
	still.edition.enter();
	still.edition.count();
	still.edition.count({ fresh: true });
	assert.deepEqual([still.runs, still.had], [[311], [false, false]], 'the stand-in is what there is');

	// (a face that only the count's own layout calls for: no piece went by its stand-in)
	const runs = [];
	const later = { face: null };
	const { edition, doc } = setUp({
		lists: { furniture: [{ id: 'plain', order: 1, apply: () => runs.push('run') }] },
		settle: () => settled(later.face.long(3, 4)),
	});
	later.face = lateFace(doc);
	edition.enter();
	assert.equal(edition.count().sheets, 4);
	assert.equal(edition.count().sheets, 4, 'on its way still: the count stands');
	await later.face.arrive();
	assert.equal(edition.count().sheets, 3, 'counted in the face, without being asked afresh: the settle had gone by its stand-in');
	assert.equal(edition.count({ fresh: true }).sheets, 3);
	assert.deepEqual(runs, ['run'], 'and the pieces not again: none of them had');

	const bare = setUpLate();
	bare.engine.installPrintListeners();
	bare.win.dispatchEvent(new bare.win.Event('beforeprint'));
	assert.deepEqual([bare.runs, bare.had], [[311], [false]], 'enter and count in one go: no face can come between');
	bare.win.dispatchEvent(new bare.win.Event('afterprint'));
	assert.deepEqual(issueCodes(bare.edition), []);
});

test('a layout that an earlier count left up goes before the pieces run once more, the preview\'s sheets before it, and the preview and the detectors are asked with the context they ran in', async () => {
	const calls = [];
	const given = {};
	let face = null;
	const noted = (name, answer) => (ctx) => {
		calls.push(name);
		given[name] = ctx;
		return answer;
	};
	const measuring = { id: 'measuring', order: 1, apply: (ctx) => { noted('pieces')(ctx); face.long(304, 311); } };
	const { edition, doc } = setUp({
		lists: { furniture: [measuring] },
		settle: (ctx) => noted('settle', settledShown(5))(ctx),
		parts: { beforeCount: noted('beforeCount', SEEN), unshow: noted('unshow') },
	});
	face = lateFace(doc);
	edition.taking({ wants: noted('wants', true), take: noted('take', true), down: noted('down') });
	edition.enter({}, { studio: true });
	edition.count();
	const { ctx } = edition;
	await face.arrive();
	calls.length = 0;
	edition.count({ fresh: true });
	assert.deepEqual(calls, ['down', 'unshow', 'pieces', 'beforeCount', 'wants', 'settle', 'take']);
	assertSame(given.unshow, ctx, 'taken away by the stay that left it up');
	assert.ok(edition.ctx !== ctx);
	for (const name of ['pieces', 'beforeCount', 'wants', 'settle', 'take']) assertSame(given[name], edition.ctx, name);
});

test('where the pieces cannot run once more the edition is taken off: the count says so, and the page is as it was', async () => {
	const { edition, win, html, doc, runs, had, face } = setUpLate();
	const before = pageText(doc);
	edition.enter({}, { studio: true });
	await face.arrive();
	html.refuses = (name) => name === 'data-pe-studio';
	const counted = edition.count();
	delete html.refuses;
	assert.equal(counted.error, 'not-entered');
	assert.deepEqual([runs, had], [[311, 304], []], 'nothing is settled');
	assert.equal(edition.entered, false);
	assert.equal(pageText(doc), before);
	assert.deepEqual(issueCodes(edition), ['failed:enter']);
	edition.print();
	assert.equal(win.printed, 1, 'the browser prints the page as it is');
	assert.equal(edition.enter({}, { studio: true }).entered, true, 'the next enter works');
	assert.equal(edition.count().sheets, 3);
});

test('the faces are noted once everything that enter asks of the page is done: one that the detectors\' look called for is one the pieces\' run went without', async () => {
	// ("the ones on their way when the pieces had run (`standIns`: the pieces measured them)")
	const runs = [];
	const later = { face: null };
	const { edition, doc } = setUp({
		lists: { furniture: [{ id: 'plain', order: 1, apply: () => runs.push('run') }] },
		parts: { afterEnter: () => later.face.long(1, 2) },
	});
	later.face = lateFace(doc);
	edition.enter();
	const standIn = edition.count();
	await later.face.arrive();
	assert.notEqual(edition.count(), standIn);
	assert.deepEqual(runs, ['run', 'run']);
});

test('a face that a measure saw on its way is one the count was made without, though the browser\'s list shows none by the time the settle ends', async () => {
	// ("The faces are heeded where they can be seen: as the pieces end, at every measure of a settle while its layout
	//  stands (the measure says so through ctx.onWay), and as the settle ends.")
	const runs = [];
	const seen = [];
	let mono = null;
	const { edition, doc } = setUp({
		lists: { furniture: [{ id: 'plain', order: 1, apply: () => runs.push('run') }] },
		settle: (ctx) => {
			seen.push(typeof ctx.onWay);
			if (mono.status === 'unloaded') {
				mono.status = 'loading';
				ctx.onWay([mono]);
				// (the layout's end takes the print rules back: every face of the list reads 'unloaded')
				mono.status = 'unloaded';
			}
			return settled(3);
		},
	});
	mono = lateFace(doc);
	edition.enter();
	const standIn = edition.count();
	assert.equal(edition.count(), standIn, 'it has not come yet');
	await mono.arrive();
	const inFace = edition.count();
	assert.notEqual(inFace, standIn);
	assert.equal(edition.count(), inFace, 'and that one stands');
	assert.deepEqual([runs, seen], [['run'], ['function', 'function']], 'no piece had gone by its stand-in');
	// (every run of the pieces has a context of its own, and each can say so)
	edition.apply({ size: 'l' });
	edition.count();
	assert.deepEqual(seen.length, 3);
	assert.equal(seen[2], 'function');
	assert.deepEqual(issueCodes(edition).filter((code) => code !== 'count-changed'), []);
});

/** What was done, in its order, but for the asking of the preview: whether it is asked before a count that nobody is shown is the matter of the tests of taking(). */
const butForAsking = (calls) => calls.filter((call) => call !== 'wants');

test('a count made where an earlier one stands takes the preview\'s sheets down first, and once: before the layout under them goes and before anything of the page is read', () => {
	// ("A count that is made while the options step's preview shows the sheets of the count before it takes them down first
	//  (taker.down(), as the step itself does before a change of the choices), and hands the preview its own layout when it
	//  is done.")
	const { edition, calls, taker } = setUpCount({ settle: (ctx, { show }) => (show ? settledShown(5) : settled(5)) });
	edition.taking({ ...taker, down: () => calls.push('down') });
	edition.count();
	assert.deepEqual(calls.splice(0), ['beforeCount', 'wants', 'settle', 'afterCount', 'take'], 'the first count of a stay: no sheets are shown yet');
	edition.count();
	assert.deepEqual(calls.splice(0), [], 'a count that stands is given as it is, and its sheets stay where they are');
	edition.count({ fresh: true });
	assert.deepEqual(calls.splice(0), ['down', 'unshow', 'beforeCount', 'wants', 'settle', 'afterCount', 'take']);
	edition.count({ fresh: true, show: false });
	assert.deepEqual(butForAsking(calls.splice(0)), ['down', 'unshow', 'beforeCount', 'settle', 'afterCount'], 'for a print of the browser\'s as well');
	// (the preview gone, there is nobody to ask: the layout goes all the same)
	edition.taking(null);
	edition.count({ fresh: true });
	assert.deepEqual(calls.splice(0), ['unshow', 'beforeCount', 'settle', 'afterCount']);
	assert.deepEqual(issueCodes(edition), []);
});

test('a preview without a down() of its own, or whose down() fails, costs the count nothing', () => {
	// ("The last two may be left out.")
	for (const down of [undefined, null, 'later', () => { throw new Error('no sheets to take down'); }]) {
		const { edition, calls, taker } = setUpCount();
		edition.taking({ ...taker, down });
		edition.count();
		calls.length = 0;
		assert.equal(edition.count({ fresh: true }).sheets, 5, String(down));
		assert.deepEqual(calls, ['unshow', 'beforeCount', 'wants', 'settle', 'afterCount', 'take'], String(down));
		assert.deepEqual(issueCodes(edition), [], String(down));
	}
});

test('a print that the browser starts with the options step open: the preview is told first, and only then is anything counted', () => {
	// ("The step's preview is told of the print BEFORE that count (taker.before(): …)")
	const { engine, edition, win, calls, taker } = setUpCount({ settle: () => settled(5) });
	engine.installPrintListeners();
	edition.taking({ ...taker, down: () => calls.push('down'), before: () => calls.push('before') });
	const printed = () => {
		calls.length = 0;
		win.dispatchEvent(new win.Event('beforeprint'));
		const heard = butForAsking(calls.splice(0));
		win.dispatchEvent(new win.Event('afterprint'));
		return [heard, calls.splice(0)];
	};
	assert.deepEqual(printed(), [['before', 'beforeCount', 'settle', 'afterCount'], []], 'not counted yet');
	assert.deepEqual(printed(), [['before'], []], 'counted: the count stands, and the preview hears of the print all the same');
	edition.exit();
	assert.deepEqual(printed()[0], ['beforeCount', 'settle', 'afterCount'], 'a print from the page itself is a stay of its own: the preview, shut, has nothing to put away');
});

test('a preview without a before() of its own, or whose before() fails: the page is counted for the print all the same', () => {
	for (const before of [undefined, null, 'later', () => { throw new Error('not now'); }]) {
		const { engine, edition, win, calls, taker } = setUpCount({ settle: () => settled(5) });
		engine.installPrintListeners();
		edition.taking({ ...taker, before });
		win.dispatchEvent(new win.Event('beforeprint'));
		assert.deepEqual(butForAsking(calls), ['beforeCount', 'settle', 'afterCount'], String(before));
		assert.equal(edition.facts.count.sheets, 5);
		assert.equal(edition.entered, true, 'and the options step is still open');
	}
});

test('a preview that begins while a print is on its way is told of it by the next count, though the one before it was told of that very print; one that begins with no print on is not', () => {
	// ("A preview that begins has heard of no print: the next count tells it of one that is on its way.")
	const { engine, edition, win, calls, taker } = setUpCount({ settle: () => settled(5) });
	engine.installPrintListeners();
	// (each says its own name as it is told of a print)
	const begins = (name) => {
		edition.taking(null);
		edition.taking({ ...taker, before: () => calls.push(name) });
	};
	begins('first');
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.deepEqual(calls.splice(0), ['first', 'beforeCount', 'wants', 'settle', 'afterCount']);
	// (the step closed while the browser waits for a face, and opened again before that print is laid out)
	edition.taking(null);
	edition.exit();
	begins('second');
	edition.enter(null, { studio: true });
	assert.deepEqual(calls.splice(0), ['second', 'beforeCount', 'wants', 'settle', 'afterCount'], 'before anything is laid out');
	edition.count();
	edition.count({ fresh: true });
	assert.equal(calls.splice(0).includes('second'), false, 'once');
	begins('third');
	edition.count();
	assert.deepEqual(calls.splice(0), ['third'], 'by a count that is given as it stands, too');
	// (no print on: the browser has told its end; or it has not, and the print began longer ago than a browser can wait)
	win.dispatchEvent(new win.Event('afterprint'));
	begins('fourth');
	edition.count({ fresh: true });
	assert.equal(calls.splice(0).includes('fourth'), false);
	win.dispatchEvent(new win.Event('beforeprint'));
	assert.equal(calls.splice(0).includes('fourth'), true, 'the next print it hears of as it begins');
	win.clock += PRINT_WAIT_MS;
	begins('fifth');
	edition.count({ fresh: true });
	assert.equal(calls.splice(0).includes('fifth'), false);
	assert.deepEqual(issueCodes(edition), []);
});

test('ready() asks for the faces that came inside the stylesheets, at every page view: the pieces then measure in the face from the first enter on', async () => {
	const { engine, edition, doc, runs, face } = setUpLate();
	const before = pageText(doc);
	const asked = [];
	doc.fonts.load = (font) => {
		asked.push(font);
		face.arrive();
		return Promise.resolve([face]);
	};
	const said = { 'font-family': '"Plex Mono"', 'font-weight': '600', src: 'url("data:font/woff2;base64,d09GMg==") format("woff2")' };
	doc.styleSheets = [{ cssRules: [{ type: 5, style: { getPropertyValue: (name) => said[name] || '' } }] }];
	await edition.ready();
	assert.deepEqual(asked, ['normal 600 1em "Plex Mono"']);
	assert.equal(pageText(doc), before);
	edition.enter();
	assert.equal(edition.faces(), null, 'nothing to wait for');
	edition.count();
	assert.deepEqual(runs, [304]);
	edition.exit();
	await engine.setPage({ ...PAGE, permalink: '/docs/another' }).ready();
	assert.equal(asked.length, 2, 'a stylesheet that came meanwhile can have had the browser make every face anew');

	// (what goes wrong there costs a page nothing)
	const broken = setUp();
	broken.doc.fonts = { load: () => { throw new Error('no such font'); } };
	broken.doc.styleSheets = doc.styleSheets;
	await broken.edition.ready();
	assert.deepEqual(issueCodes(broken.edition), []);
});

/** What a settle told the log of its last sheet and its spaces, as measure/settle.js keeps it with its notes. */
const TOLD = Object.freeze([
	{ name: 'last-sheet', data: Object.freeze({ sheets: 17, saved: true, list: 2, to: 16 }) },
	{ name: 'spaces', data: Object.freeze({ holes: 2, sheets: 16, kept: 0.875 }) },
	{ name: 'last-sheet', data: Object.freeze({ sheets: 16, why: 'full' }) },
]);

test('a count made from the notes of an earlier settle tells what that one told of its last sheet and its spaces, each step marked as told again', () => {
	const asked = [];
	let again = false;
	const { edition } = setUp({
		settle: () => ({ ...settled(16), ...(again ? { again: true } : {}) }),
		parts: { told: (ctx) => { asked.push(ctx); return TOLD; } },
	});
	const toldAgain = () => edition.log.read().steps.filter((step) => step.data && 'toldAgain' in step.data);
	edition.enter();
	edition.count();
	assert.deepEqual([asked.length, toldAgain().length], [0, 0], 'a settle that found the page out told it itself');
	again = true;
	edition.enter();
	edition.count();
	assertSame(asked, [edition.ctx]);
	assert.deepEqual(toldAgain().map(({ name, ms, data }) => ({ name, ms, data })), TOLD.map(({ name, data }) => ({ name, ms: 0, data: { ...data, toldAgain: true } })), 'all of it, in its order');
	assert.equal(edition.log.read().steps.at(-1).name, 'settle', 'before the count is closed');
	edition.enter();
	edition.count();
	assert.equal(toldAgain().length, TOLD.length, 'and not more of it with every stay');
	assert.deepEqual(issueCodes(edition), []);
});

test('what cannot be told again costs the count nothing', () => {
	const { edition } = setUp({
		settle: () => ({ ...settled(3), again: true }),
		parts: { told: () => { throw new Error('no notes'); } },
	});
	edition.enter();
	assert.equal(edition.count().sheets, 3);
	assert.deepEqual(issueCodes(edition), []);
	assert.equal(edition.log.read().steps.at(-1).name, 'settle');
});

/**
 * A page whose text has a form that makes something for `docs: 'first'` and `docs: 'pages'` only, as the form of an
 * embedded document does. `applied` says with what it was applied, each time ("pages l: made", "first m: plain");
 * `make(docs)` ends the ready() that makes it for that choice, and `fail(docs)` breaks it; `calls` names, in order, what
 * the preview was told and when the page was dressed; `tries` for which choices ready() was run.
 */
function setUpAsked({ settle, env } = {}) {
	const applied = [];
	const calls = [];
	const tries = [];
	const due = new Map();
	const form = {
		id: 'asker',
		order: 1,
		find: (ctx) => [ctx.text],
		asked: (ctx) => ctx.options.docs !== 'card',
		readyKey: (ctx) => ctx.options.docs,
		ready(element, { options: { docs }, cache }) {
			tries.push(docs);
			return new Promise((resolve, reject) => { due.set(docs, { make() { cache.set(`made ${docs}`, true); resolve(); }, fail: () => reject(new Error('no line')) }); });
		},
		apply(element, ctx) {
			const { docs, size } = ctx.options;
			calls.push('dressed');
			applied.push(`${docs} ${size}: ${ctx.cache.has(`made ${docs}`) ? 'made' : 'plain'}`);
			ctx.ledger.attr(element, 'data-asker', docs);
		},
	};
	const page = setUp({ lists: { forms: [form] }, ...(settle ? { settle } : {}), ...(env ? { env } : {}) });
	page.edition.taking({ wants: () => false, take: () => false, down: () => calls.push('sheets down') });
	return { ...page, applied, calls, tries, make: (docs) => due.get(docs).make(), fail: (docs) => due.get(docs).fail() };
}

test('what a choice asks for: started by the choice, waited for by faces(), and the page dressed once more with the same options object when it is there', async () => {
	const { edition, doc, applied, calls, make } = setUpAsked({ env: { config: { defaults: { docs: 'card' } } } });
	const before = pageText(doc);
	assert.deepEqual(await edition.ready(), { started: 0, ready: 0, failed: 0, late: 0 }, 'nothing at idle: the choice at rest asks for nothing');
	edition.enter({ docs: 'card', tone: 'light' }, { studio: true });
	assert.equal(edition.faces(), null, 'nor at a count of it');
	const facts = edition.apply({ docs: 'first' });
	const { options, ctx } = edition;
	assert.deepEqual(applied, ['card m: plain', 'first m: plain'], 'the page stands at once, with what there is');
	assert.deepEqual(issueCodes(edition), ['not-ready']);
	const wait = edition.faces();
	assert.ok(wait && typeof wait.then === 'function');
	let kept = false;
	wait.then(() => { kept = true; });
	await untilQuiet({ runTimers() {} });
	assert.equal(kept, false, 'not before it is there');
	assert.equal(applied.length, 2);
	calls.length = 0;
	make('first');
	await wait;
	assert.deepEqual(applied.slice(2), ['first m: made'], 'dressed once more');
	assert.deepEqual(calls, ['sheets down', 'dressed'], 'the sheets the preview shows go first');
	assert.ok(edition.options === options, 'the same choices: whoever counts them can tell');
	assert.ok(edition.ctx !== ctx && edition.facts !== facts, 'a new stay');
	assert.equal(edition.facts.studio, true, 'with the options step still there');
	assert.deepEqual(issueCodes(edition), [], 'and nothing said of what was missing a moment ago');
	assert.equal(edition.faces(), null, 'nothing is waited for a second time');
	const steps = edition.log.read().steps.filter((step) => step.name === 'asked');
	assert.deepEqual(steps.map((step) => step.data), [{ entered: true }]);
	edition.apply({ docs: 'card' });
	assert.equal(edition.faces(), null);
	edition.apply({ docs: 'first' });
	assert.equal(edition.faces(), null, 'it is there already');
	assert.equal(edition.exit(), true);
	assert.equal(pageText(doc), before);
	assert.deepEqual(issueCodes(edition), []);
});

test('what a choice asks for: a newer choice is the one that is dressed, and the wait goes on until nothing is waited for', async () => {
	const { edition, applied, make } = setUpAsked();
	edition.enter({ docs: 'card' });
	edition.apply({ docs: 'first' });
	const wait = edition.faces();
	edition.apply({ size: 'l' });
	edition.apply({ docs: 'pages' });
	applied.length = 0;
	make('first');
	await untilQuiet({ runTimers() {} });
	assert.deepEqual(applied, [], 'what an older choice asked for changes nothing');
	let kept = false;
	wait.then(() => { kept = true; });
	await untilQuiet({ runTimers() {} });
	assert.equal(kept, false, 'the older wait waits for the newer choice too');
	make('pages');
	await wait;
	assert.deepEqual(applied, ['pages l: made']);
});

test('what a choice asks for: leaving the edition ends it, and a wait whose time is up goes on with what there is', async () => {
	const gone = setUpAsked();
	const before = pageText(gone.doc);
	gone.edition.enter({ docs: 'first' });
	const wait = gone.edition.faces();
	gone.edition.exit();
	gone.make('first');
	await wait;
	assert.deepEqual(gone.applied, ['first m: plain'], 'nothing is dressed after the reader left');
	assert.equal(pageText(gone.doc), before);

	const slow = setUpAsked();
	slow.edition.enter({ docs: 'pages' });
	const late = slow.edition.faces();
	slow.win.runTimers();
	await late;
	assert.deepEqual(slow.applied, ['pages m: plain', 'pages m: plain']);
	assert.equal(slow.edition.faces(), null, 'and it is not waited for again');
	assert.ok(issueCodes(slow.edition).includes('not-ready'), 'the report says so');
});

test('what a choice asks for: where the edition cannot be put on once more when it is there, the wait ends all the same, and nothing is waited for a second time', async (t) => {
	// (enter() leaves the page alone where it is not React's, and the stay that waited then stands as it stood. The wait goes
	// on until nothing is waited for: a stay that still said it waited would have it go round for ever, so the rounds are counted.)
	const { race } = Promise;
	let rounds = 0;
	Promise.race = function counted(...waits) {
		rounds += 1;
		if (rounds > 40) throw new Error('waited for ever');
		return race.apply(this, waits);
	};
	t.after(() => {
		Promise.race = race;
	});
	const { edition, html, applied, make } = setUpAsked();
	edition.enter({ docs: 'card' });
	edition.apply({ docs: 'first' });
	const wait = edition.faces();
	html.setAttribute('data-has-hydrated', 'false');
	make('first');
	await wait;
	assert.deepEqual(applied, ['card m: plain', 'first m: plain'], 'the page stands as it stood');
	assert.equal(edition.entered, true);
	assert.equal(edition.faces(), null);
	assert.deepEqual(edition.log.read().steps.filter((step) => step.name === 'asked').map((step) => step.data), [{ entered: false }]);
});

test('what a choice asks for: what failed is tried again when the choice is made again or the edition is opened again, and at no other choice', async () => {
	const { edition, applied, tries, make, fail } = setUpAsked();
	edition.enter({ docs: 'card' });
	edition.apply({ docs: 'first' });
	const wait = edition.faces();
	fail('first');
	await wait;
	assert.deepEqual(applied, ['card m: plain', 'first m: plain', 'first m: plain'], 'the wait ends, with what there is');
	assert.deepEqual(edition.log.read().issues.map(({ code, data }) => [code, data.state]), [['not-ready', 'failed']]);
	assert.equal(edition.faces(), null, 'the page dressed after a wait begins no other');
	edition.apply({ size: 'l' });
	assert.equal(edition.faces(), null);
	assert.deepEqual(tries, ['first'], 'another choice does not try it again');
	edition.exit();
	edition.enter({ docs: 'first' });
	const opened = edition.faces();
	assert.deepEqual(tries, ['first', 'first'], 'the edition opened again does');
	fail('first');
	await opened;
	edition.apply({ docs: 'card' });
	edition.apply({ docs: 'first' });
	assert.deepEqual(tries, ['first', 'first', 'first'], 'and so does the choice made again, at once');
	make('first');
	await edition.faces();
	assert.equal(applied.at(-1), 'first m: made');
	assert.equal(edition.faces(), null);
});

test('what a choice asks for: a print waits for it, once, and counts the page that has it', async () => {
	let sheets = 1;
	const { edition, win, applied, make } = setUpAsked({ settle: () => settled(sheets) });
	edition.enter({ docs: 'card' }, { studio: true });
	edition.apply({ docs: 'pages' });
	edition.count();
	assert.equal(edition.facts.count.sheets, 1, 'counted by a caller that did not wait');
	const printing = edition.print();
	assert.ok(edition.print() === printing, 'a second press waits for the same print');
	await untilQuiet({ runTimers() {} });
	assert.equal(win.printed, 0);
	sheets = 4;
	make('pages');
	await printing;
	assert.equal(win.printed, 1);
	assert.equal(applied.at(-1), 'pages m: made');
	assert.equal(edition.facts.count.sheets, 4);
	assert.equal(edition.print(), undefined, 'the next one is at once');
	assert.equal(win.printed, 2);

	const broken = setUpAsked();
	broken.edition.enter({ docs: 'pages' });
	const { step } = broken.edition.log;
	broken.edition.log.step = (name, ...rest) => {
		if (name === 'asked') throw new Error('the wait breaks');
		return step(name, ...rest);
	};
	const anyway = broken.edition.print();
	broken.make('pages');
	await anyway;
	assert.equal(broken.win.printed, 1, 'a wait that breaks prints the page as it stands');
	broken.edition.print();
	assert.equal(broken.win.printed, 2, 'and the next press prints as well');

	const left = setUpAsked();
	left.edition.enter({ docs: 'pages' });
	const never = left.edition.print();
	left.edition.exit();
	left.make('pages');
	await never;
	assert.equal(left.win.printed, 0, 'a reader who left meanwhile gets no print');
});

test('what a choice asks for: a print waits for it first, then for the faces of the page dressed with it, and counts once', async () => {
	// ("What the choices ask for is waited for first, then the faces that are on their way (with their limit …)")
	const settles = [];
	const { edition, win, doc, applied, make } = setUpAsked({ settle: () => { settles.push(applied.at(-1)); return settled(3); } });
	const face = lateFace(doc);
	/** The limits of a wait for faces that run now (what is asked for has a time of its own). */
	const limits = () => win.timers.filter((timer) => timer.run && timer.ms === FACES_LIMIT_MS).length;
	edition.enter({ docs: 'pages' }, { studio: true });
	const printing = edition.print();
	await untilQuiet({ runTimers() {} });
	assert.equal(limits(), 0, 'what was asked for is not there: no face is asked about yet');
	make('pages');
	face.status = 'loading';
	await untilQuiet({ runTimers() {} });
	assert.deepEqual([win.printed, settles], [0, []], 'dressed with it, and a face of that page is on its way');
	assert.equal(applied.at(-1), 'pages m: made');
	assert.equal(limits(), 1, 'which has the limit of every print');
	await face.arrive();
	await printing;
	assert.deepEqual([win.printed, settles], [1, ['pages m: made']]);
	const steps = edition.log.read().steps.map((step) => step.name).filter((name) => name === 'asked' || name === 'faces' || name === 'settle');
	assert.deepEqual(steps, ['asked', 'faces', 'settle']);

	// (a face that was on its way already as the reader pressed, and came: the page dressed since calls for another)
	const other = setUpAsked();
	const [early, later] = [lateFace(other.doc), lateFace(other.doc)];
	other.doc.fonts = { forEach: (visit) => [early, later].forEach(visit) };
	other.edition.enter({ docs: 'pages' }, { studio: true });
	early.status = 'loading';
	const pressed = other.edition.print();
	await early.arrive();
	await untilQuiet({ runTimers() {} });
	other.make('pages');
	later.status = 'loading';
	await untilQuiet({ runTimers() {} });
	assert.equal(other.win.printed, 0, 'the faces are looked for in the page that is printed');
	await later.arrive();
	await pressed;
	assert.equal(other.win.printed, 1);

	// (left while the faces are waited for, that print is not made)
	const left = setUpAsked();
	const late = lateFace(left.doc);
	left.edition.enter({ docs: 'pages' }, { studio: true });
	const never = left.edition.print();
	left.make('pages');
	late.status = 'loading';
	await untilQuiet({ runTimers() {} });
	left.edition.exit();
	left.edition.enter({ docs: 'card' }, { studio: true });
	await late.arrive();
	await never;
	assert.equal(left.win.printed, 0);
	assert.equal(left.edition.facts.count, null, 'and the stay after it is not counted for it');
});

test('a print that waits for a face goes on where that wait breaks, and with a colour mode the shell switched it waits for both and counts once, afresh', async () => {
	// ("a wait that breaks prints the page as it stands")
	const broken = setUp();
	const lost = lateFace(broken.doc);
	broken.edition.enter();
	lost.status = 'loading';
	const { step } = broken.edition.log;
	broken.edition.log.step = (name, ...rest) => {
		if (name === 'faces') throw new Error('the wait breaks');
		return step(name, ...rest);
	};
	const anyway = broken.edition.print();
	assert.equal(broken.win.printed, 0);
	await lost.arrive();
	await anyway;
	assert.equal(broken.win.printed, 1);
	assert.equal(broken.edition.facts.count.sheets, 3, 'counted all the same');

	const calls = [];
	let settles = 0;
	let page = null;
	page = setUp({ env: { bridge: fakeShell(calls, () => page.html) }, settle: () => { settles += 1; return settled(3); } });
	const face = lateFace(page.doc);
	page.edition.enter({ tone: 'light' }, { studio: true });
	page.edition.count();
	face.status = 'loading';
	const printing = page.edition.print();
	await face.arrive();
	await untilQuiet({ runTimers() {} });
	assert.deepEqual([page.win.printed, settles], [0, 1], 'the face is there, the page not quiet yet');
	page.win.runTimers();
	await printing;
	assert.deepEqual([page.win.printed, settles], [1, 2]);
});

test('what a choice asks for: a print waits for the choices in force: taken back, the wait is over; left and entered afresh, the older print is called off', async () => {
	const back = setUpAsked({ settle: () => settled(1) });
	back.edition.enter({ docs: 'card' }, { studio: true });
	back.edition.apply({ docs: 'pages' });
	const printing = back.edition.print();
	back.edition.apply({ size: 'l' });
	await untilQuiet({ runTimers() {} });
	assert.equal(back.win.printed, 0, 'another choice changes nothing about what is missing');
	back.edition.apply({ docs: 'card' });
	await printing;
	assert.equal(back.win.printed, 1, 'nothing is missing any more: the print goes on by itself');
	assert.equal(back.edition.facts.count.sheets, 1, 'and prints a counted page');
	back.applied.length = 0;
	back.make('pages');
	await untilQuiet({ runTimers() {} });
	assert.deepEqual([back.win.printed, back.applied], [1, []], 'what comes too late prints nothing and changes nothing');

	const again = setUpAsked();
	again.edition.enter({ docs: 'pages' }, { studio: true });
	const older = again.edition.print();
	again.edition.exit();
	again.edition.enter({ docs: 'pages' }, { studio: true });
	await older;
	again.make('pages');
	await again.edition.faces();
	await untilQuiet({ runTimers() {} });
	assert.equal(again.win.printed, 0, 'the reader left: that print is not made in the stay after it');
	assert.equal(again.edition.print(), undefined);
	assert.equal(again.win.printed, 1);

	// (the print called off waits for nothing of the stay after it: until it is over, a press there is one more word for it)
	const next = setUpAsked();
	const face = lateFace(next.doc);
	next.edition.enter({ docs: 'pages' }, { studio: true });
	const first = next.edition.print();
	next.edition.exit();
	next.edition.enter({ docs: 'card' }, { studio: true });
	face.status = 'loading';
	let over = false;
	first.then(() => { over = true; });
	await untilQuiet({ runTimers() {} });
	assert.equal(over, true, 'though a face of the stay after it is on its way');
	const second = next.edition.print();
	assert.ok(second && second !== first, 'a print of its own, which waits for the face');
	await untilQuiet({ runTimers() {} });
	assert.equal(next.win.printed, 0);
	await face.arrive();
	await second;
	assert.equal(next.win.printed, 1);
});

test('what a choice asks for: with a colour mode the shell switched, the print waits for both', async () => {
	const calls = [];
	let page = null;
	page = setUpAsked({ env: { bridge: fakeShell(calls, () => page.html) } });
	const { edition, win, make } = page;
	edition.enter({ docs: 'first', tone: 'light' }, { studio: true });
	const printing = edition.print();
	make('first');
	await untilQuiet({ runTimers() {} });
	assert.equal(win.printed, 0, 'the mode was switched again with the page dressed again: not quiet yet');
	win.runTimers();
	await printing;
	assert.equal(win.printed, 1);
	edition.exit();
	assert.deepEqual(calls, ['set light', 'restore', 'set light', 'restore']);
});

test('a page that lacks what a selector expects is logged as selector drift, at every enter', () => {
	const { edition, doc } = setUp();
	const line = doc.querySelector('.token-line');
	line.setAttribute('class', 'renamed-line');
	edition.enter();
	const issue = edition.log.read().issues.find((entry) => entry.code === 'selector-drift');
	assert.deepEqual(issue.data, { name: 'prism.line', selector: '.token-line', needs: 'docusaurus.codeBlock' });
	edition.apply({});
	assert.deepEqual(issueCodes(edition), ['selector-drift'], 'each enter says it once');
});

test('a missing word prints its key in brackets and is logged; the report is text', () => {
	const wordy = { id: 'wordy', order: 1, apply: (ctx) => ctx.ledger.insert(h(ctx.doc, 'p', { class: 'pe-x' }, ctx.t('noSuchKey')), ctx.text, null) };
	const { edition, doc } = setUp({ lists: { furniture: [wordy] } });
	edition.enter();
	assert.equal(doc.querySelector('.pe-x').textContent, '⟦noSuchKey⟧');
	const issue = edition.log.read().issues.find((entry) => entry.code === 'words-missing');
	assert.deepEqual(issue.data, { key: 'noSuchKey' });
	assert.match(edition.report({ note: 'x' }), /^# print-edition-report 1\n/);
});

test('from enter until the frame after exit, a scroll of the window is kept from the page\'s own listeners', () => {
	const { edition, win, doc, text } = setUp();
	const heard = [];
	win.addEventListener('scroll', (event) => heard.push(event.what));
	const scroll = (what, target = doc) => win.dispatchEvent({ type: 'scroll', target, what });
	scroll('before');
	edition.enter();
	scroll('while the edition is on');
	scroll('inside an element', text);
	edition.apply({ size: 'l' });
	scroll('after a change of options');
	edition.exit();
	scroll('the one the restore causes');
	assert.deepEqual(heard, ['before', 'inside an element']);
	win.runTimers();
	scroll('one frame later');
	win.runTimers();
	scroll('after');
	assert.deepEqual(heard, ['before', 'inside an element', 'after']);
	assert.equal(win.listening('scroll'), 1, 'only the page\'s own listener is left');
});

test('scrolls are let through again whatever way the edition ends', () => {
	const failing = setUp();
	failing.html.refuses = (name) => name === 'data-pe-kind';
	assert.equal(failing.edition.enter().entered, false);
	failing.win.runTimers();
	failing.win.runTimers();
	assert.equal(failing.win.listening('scroll'), 0, 'after a core that failed');

	const twice = setUp();
	twice.edition.enter();
	twice.edition.exit();
	twice.edition.enter();
	assert.equal(twice.win.listening('scroll'), 2, 'the stay before is still within its frame');
	twice.edition.exit();
	twice.win.runTimers();
	twice.win.runTimers();
	assert.equal(twice.win.listening('scroll'), 0, 'after two stays, one straight after the other');

	const moved = setUp();
	moved.edition.enter();
	moved.engine.setPage(null);
	moved.win.runTimers();
	moved.win.runTimers();
	assert.equal(moved.win.listening('scroll'), 0, 'after the reader went to another page');

	const frameless = setUp();
	delete frameless.win.requestAnimationFrame;
	frameless.edition.enter();
	assert.equal(frameless.win.listening('scroll'), 1);
	frameless.edition.exit();
	assert.equal(frameless.win.listening('scroll'), 0, 'at once where frames cannot be asked for');
});
