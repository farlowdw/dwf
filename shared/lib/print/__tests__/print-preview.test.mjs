/**
 * print-preview.test.mjs: a print the browser starts by itself while the options step is open, with the edition
 * (../lifecycle.js) and the step's preview (../preview/pager.js) at work together. Each is held alone with a stand-in
 * for the other (lifecycle.test.mjs, pager.test.mjs); what is held here is what only shows between the two: "a
 * window's listeners are called in the order they were added. The edition tells the pager itself."
 *
 * HOW IT IS MADE UP
 *   The page is lateFaces.mjs's, on the real lifecycle, whose print listeners are added as the site loads, before any
 *   preview. The pager is the real one; what it lays the page out with is a stand-in that keeps its layout as
 *   measure/paginate.js does. The preview shows one long column (a browser that cannot count sheets), which needs no
 *   places on the page; what is told here of a print is the same for every way it shows the sheets. The last tests have
 *   the real settle count a page of t2-paper.mjs, whose last text is longer in the stand-in of its face, and the sheets
 *   shown from the count's own layout.
 *
 * HOW TO CHANGE IT
 *   Another thing the step may do while a print is on: a case in the second test. What a print costs in counts is in
 *   standin-count.test.mjs, how the sheets come back in pager.test.mjs.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../lifecycle.js';
import { settle } from '../measure/settle.js';
import { PAGER_MARK, createPager } from '../preview/pager.js';
import { assertSame, h } from './fakeDom.mjs';
import { SHEETS, pageWith, quiet } from './lateFaces.mjs';
import { paperView } from './t2-paper.mjs';

/** The box of the preview's pane, and of a page. */
const BOX = Object.freeze({ left: 0, top: 0, width: 900, height: 760, right: 900, bottom: 760, x: 0, y: 0 });

/**
 * An open options step over a page of pageWith(): its edition on, its pager standing in a pane. Besides the page's:
 *   keep()    the step sees to it that the sheets are shown, as it does after every count
 *   laid      the contexts the page was laid out with for the preview, in order
 *   atCount   at every settle, whether anything of the preview's was on the page
 *   says()    the browser's word for a print's beginning or end
 */
function stepOver(options) {
	const atCount = [];
	const layout = { up: false };
	const onPage = () => layout.up || page.doc.documentElement.hasAttribute(PAGER_MARK) || page.doc.head.querySelector(`style[${PAGER_MARK}]`) !== null;
	const page = pageWith({ ...options, during: () => atCount.push(onPage()) });
	const { win, doc, engine, edition } = page;
	engine.installPrintListeners();
	engine.caps = { ...engine.caps, exactCount: false };
	edition.enter({}, { studio: true });
	const host = h(doc, 'div', { class: 'pe-preview-pane' });
	doc.body.appendChild(h(doc, 'dialog', {}, host));
	host.getBoundingClientRect = () => BOX;
	doc.body.getBoundingClientRect = () => BOX;
	win.getComputedStyle = () => ({ getPropertyValue: () => '' });
	const laid = [];
	const unshow = (ctx) => {
		const kept = ctx.cache.get('measure:shown');
		if (!kept) return;
		ctx.cache.delete('measure:shown');
		kept.undo();
	};
	const pager = createPager(edition, {
		measure(ctx) {
			unshow(ctx);
			laid.push(ctx);
			layout.up = true;
			ctx.cache.set('measure:shown', { undo: () => { layout.up = false; } });
			return { W: 663, H: 879, pitch: 759, shrink: 1, sheets: SHEETS };
		},
		unshow,
		describe: () => null,
	});
	edition.taking(pager);
	pager.stand(host);
	return { ...page, pager, laid, atCount, onPage, keep: () => pager.keep(edition.ctx, host), says: (type) => win.dispatchEvent(new win.Event(type)) };
}

test('the sheets are down before the page is counted for the print, whatever that count has to do to the page, and back once it is over, for the edition as it stands then', async () => {
	// (where the pieces run again for the print's count, the edition takes back what they wrote, and the preview's sheets
	//  with it: a preview that had not heard of the print by then found nothing to bring back after it)
	for (const late of [false, true]) {
		const { edition, pager, win, face, runs, laid, atCount, onPage, keep, says } = stepOver({ pieces: ['Mono 600'] });
		edition.count();
		assert.equal(keep().open, true);
		assert.deepEqual([laid.length, onPage()], [1, true]);
		if (late) {
			face('Mono 600').arrive();
			await quiet();
		}
		const { ctx } = edition;
		says('beforeprint');
		assert.equal(onPage(), false, 'nothing of the preview\'s is on the page that prints');
		assert.deepEqual([runs, atCount], late ? [['Mono 600', ''], [false, false]] : [['Mono 600'], [false]], 'and nothing was as the page was counted');
		assert.equal(edition.ctx === ctx, !late, 'the pieces ran again only for the face that came');
		await quiet();
		assert.equal(laid.length, 1, 'nothing is laid out while it prints');
		says('afterprint');
		win.runTimers();
		assert.deepEqual([laid.length, pager.state.open, onPage()], [2, true, true], late ? 'counted anew for the print' : 'the count stood');
		assertSame(laid[1], edition.ctx);
		assert.equal(edition.entered, true);
		pager.close();
	}
});

test('what the step does while the print is on has nothing laid out in it: a wait that ends and counts, the sheets asked for, a choice; they are shown once, when it is over', async () => {
	// ("a browser print while a face was late printed ONE sheet": the step counted as its wait ended, and had the sheets
	//  laid out in the middle of the print)
	const meanwhile = {
		'the sheets asked for': ({ keep }) => keep(),
		'a count made afresh, and the sheets asked for': ({ edition, keep }) => {
			edition.count({ fresh: true });
			keep();
		},
		'a choice, its count, and the sheets asked for': ({ edition, pager, keep }) => {
			pager.down();
			edition.apply({ paper: 'letter' });
			edition.count();
			keep();
		},
	};
	for (const [name, does] of Object.entries(meanwhile)) {
		const step = stepOver({ settle: ['Mono 600'] });
		const { edition, pager, win, face, laid, atCount, onPage, keep, says } = step;
		edition.count();
		keep();
		says('beforeprint');
		face('Mono 600').arrive();
		await quiet();
		does(step);
		await quiet();
		assert.deepEqual([laid.length, onPage(), pager.state.open], [1, false, false], name);
		assert.ok(atCount.every((on) => !on), name);
		says('afterprint');
		win.runTimers();
		win.runTimers();
		assert.deepEqual([laid.length, pager.state.open], [2, true], name);
		assertSame(laid[1], edition.ctx);
		assert.equal(edition.count().sheets, SHEETS, `${name}: the page with its face`);
		pager.close();
	}
});

test('a print that comes before the first sheets, the step\'s first count waiting for a face: counted for the print, no layout kept for the preview, and the sheets are shown by the step\'s own count after it', async () => {
	const { edition, pager, win, face, settles, laid, onPage, keep, says } = stepOver({ settle: ['Mono 600'] });
	const { ctx } = edition;
	assert.equal(pager.wants(ctx), true);
	says('beforeprint');
	assert.deepEqual([settles, laid.length, onPage()], [['Mono 600'], 0, false]);
	assert.equal(pager.wants(ctx), false, 'a count made now is asked for no layout');
	says('afterprint');
	win.runTimers();
	assert.deepEqual([laid.length, pager.wants(ctx)], [0, true], 'nobody had asked for the sheets');
	face('Mono 600').arrive();
	await quiet();
	assert.equal(edition.count().sheets, SHEETS);
	assert.equal(keep().open, true);
	assert.deepEqual([settles, laid.length], [['Mono 600', ''], 1]);
	pager.close();
});

/**
 * A page of t2-paper.mjs with the step open over it, counted by the real settle. Its last text has 11 lines in the
 * stand-in of its face, and its second picture gives a little so that no sheet is made for the last of them; in the
 * face it has 9, and no picture has to give anything. `there`: the face is there from the start; `fitted`: a piece
 * calls for it already, as one that fits a listing does; `sends`: a piece sends the window's print events of its own as
 * it is applied, as a code editor's form does for the editor to write its print copy (forms/editor.js). Returns
 *   win, edition, pager
 *   face            face.comes(): its file has come, and the text has its lines
 *   own             own.layouts: how often the pager laid the page out itself
 *   keep()          the step sees to it that the sheets are shown
 *   print()         the browser prints by itself, from its first word to its last
 *   page()          the sheets and what each picture was given in height ('' where nothing was asked of it)
 *   onTop()         what the settle said where it could not start from the page as enter left it, or undefined
 */
function paperStep({ there = false, fitted = false, sends = false } = {}) {
	const view = paperView([{ p: 16 }, { p: 9 }, { pic: 150 }, { p: 12 }, { p: 8 }, { p: 14 }, { pic: 160 }, { p: 11 }, { end: true }]);
	const { win, doc } = view;
	const face = { family: '"Mono"', weight: '400', style: 'normal', status: 'unloaded' };
	const inFace = () => {
		face.status = 'loaded';
		view.block(7).setAttribute('data-lines', '9');
	};
	face.loaded = new Promise((resolve) => {
		face.comes = () => {
			inFace();
			resolve(face);
		};
	});
	if (there) inFace();
	doc.fonts = { forEach: (visit) => visit(face) };
	const called = () => {
		if (face.status === 'unloaded') face.status = 'loading';
	};
	const standing = (ctx, options) => {
		called();
		return view.standing(ctx, options);
	};
	const events = () => ['beforeprint', 'afterprint'].forEach((type) => win.dispatchEvent(new win.Event(type)));
	const furniture = [{ id: 'fitted', order: 1, apply: called }, { id: 'sends', order: 2, apply: events }].filter(({ id }) => (id === 'fitted' ? fitted : sends));
	const unshow = (ctx) => {
		const kept = ctx.cache.get('measure:shown');
		if (!kept) return;
		ctx.cache.delete('measure:shown');
		kept.undo();
	};
	const engine = createEngine(win, { site: { title: 'Site', lang: 'en' }, words: {}, config: {}, bridge: {} }, {
		lists: { forms: [], fit: [], furniture },
		// (the sheets are counted exactly, as the stage lays them out; only the preview shows its one long column)
		settle: (ctx, deps) => settle(Object.assign(Object.create(ctx), { caps: { ...ctx.caps, exactCount: true } }), { ...deps, standing }),
		afterEnter() {},
		beforeCount: () => null,
		afterCount() {},
		unshow,
	});
	engine.caps = { ...engine.caps, exactCount: false };
	const edition = engine.setPage({ kind: 'doc', permalink: '/docs/sample', title: 'Sample', pluginId: 'default', unlisted: false });
	engine.installPrintListeners();
	edition.enter({ paper: 'letter' }, { studio: true });
	const host = h(doc, 'div', { class: 'pe-preview-pane' });
	doc.body.appendChild(h(doc, 'dialog', {}, host));
	host.getBoundingClientRect = () => BOX;
	const own = { layouts: 0 };
	const pager = createPager(edition, {
		measure() {
			own.layouts += 1;
			return { W: 663, H: 879, pitch: 759, shrink: 1, sheets: 5 };
		},
		unshow,
		describe: () => null,
	});
	edition.taking(pager);
	pager.stand(host);
	win.print = () => {
		win.printed += 1;
		events();
	};
	return {
		win,
		edition,
		pager,
		face,
		own,
		keep: () => assert.equal(pager.keep(edition.ctx, host).open, true),
		print() {
			events();
			win.runTimers();
		},
		page: () => [edition.measured.sheets, ...doc.querySelectorAll('img').map((img) => img.style.getPropertyValue('height'))],
		onTop: () => edition.log.read().notes.settle,
	};
}

/** What the page comes to where it is counted once, with its face there from the start. */
function countedOnce() {
	const step = paperStep({ there: true });
	step.edition.count();
	return step.page();
}

/**
 * What came before the sheets as they are shown, on the way to them the moment at which the browser prints (`print`):
 * [what the moment is, the page (paperStep), what is done].
 */
const MOMENTS = [
	['before the first count', {}, ({ edition }, print) => {
		print();
		edition.count();
	}],
	// (with a face on its way the pieces would run once more for it, on a ledger of their own)
	['between a choice and its count', { there: true }, ({ edition, pager, keep }, print) => {
		edition.count();
		keep();
		pager.down();
		edition.apply({ date: 'off' });
		print();
		edition.count();
	}],
	['with the sheets shown, a face having come that a piece was fitted without', { fitted: true }, async ({ edition, face, keep }, print) => {
		edition.count();
		keep();
		face.comes();
		await quiet();
		print();
	}],
];

/** The page with its sheets shown, then counted once more in its face: what it comes to, as each of MOMENTS had it. */
async function countedOnceMore({ printed }) {
	const found = [];
	for (const [moment, page, until] of MOMENTS) {
		const step = paperStep(page);
		await until(step, printed ? step.print : () => {});
		step.keep();
		step.face.comes();
		await quiet();
		step.edition.count({ fresh: true });
		found.push([moment, step.page(), step.onTop()]);
	}
	return found;
}

test('a page whose sheets are shown is counted again from the page as enter left it: in its face it comes to what a first count of it comes to', async () => {
	// ("made after the first count (when its layout was taken), the entry made every later count of the stay settle on
	//  top of the one before")
	const standIn = paperStep();
	standIn.edition.count();
	assert.deepEqual([standIn.page().filter((height) => height === '').length, countedOnce()], [1, [5, '', '']], 'in the stand-in one of the two pictures had to give');
	for (const [moment, page, onTop] of await countedOnceMore({ printed: false })) assert.deepEqual([page, onTop], [countedOnce(), undefined], moment);
});

test('and so it is where the browser printed by itself before those sheets were shown, or had them counted anew', async () => {
	// ("that entry has to stand before the FIRST settle on a ledger, whoever that settle is for: count() asks the preview
	//  before every settle (taker.wants(ctx)), a print's too, and the preview makes its entry as it is asked, while a print
	//  is on as well", lifecycle.js)
	for (const [moment, page, onTop] of await countedOnceMore({ printed: true })) assert.deepEqual([page, onTop], [countedOnce(), undefined], moment);
});

/** Which sheets are shown, and by whom they were laid out, where a face came that a piece was fitted without: [when, shown, layouts of the pager's own]. */
async function shownAfterALateFace({ sends }) {
	const found = [];
	{
		const { edition, pager, face, own } = paperStep({ fitted: true, sends });
		edition.count();
		found.push(['the first count', pager.state.open, own.layouts]);
		face.comes();
		await quiet();
		edition.count({ fresh: true });
		found.push(['the count of the step once it had come', pager.state.open, own.layouts]);
	}
	{
		const { win, edition, pager, face, own } = paperStep({ fitted: true, sends });
		edition.count();
		face.comes();
		await quiet();
		edition.print();
		assert.equal(win.printed, 1);
		for (let turn = 0; turn < 3; turn += 1) win.runTimers();
		found.push(['the step\'s Print, the browser\'s dialog closed', pager.state.open, own.layouts]);
	}
	return found;
}

/** The sheets are the count's own each time; only after a print the pager lays them out itself. */
const SHOWN = [['the first count', true, 0], ['the count of the step once it had come', true, 0], ['the step\'s Print, the browser\'s dialog closed', true, 1]];

test('a face that came once the sheets were shown: the pieces run again, and the sheets are shown from the new count\'s own layout, and are back after the step\'s Print', async () => {
	assert.deepEqual(await shownAfterALateFace({ sends: false }), SHOWN);
});

test('and so it is where a piece sends the window\'s print events of its own as it is applied: that is no print', async () => {
	// ("A print event that arrives while a phase of the edition runs is no print at all, but a piece's own: neither of the
	//  two hears it.", pager.js)
	assert.deepEqual(await shownAfterALateFace({ sends: true }), SHOWN);
});

/**
 * The browser prints by itself before the step has counted the page in the face that came. Whether sheets of the preview
 * stand: [as the browser has said that it prints, after the tasks of the page that it runs before it lays the page out,
 * once it has said that the print is over].
 */
async function standingWhileItPrints({ sends }) {
	const { win, edition, pager, face } = paperStep({ fitted: true, sends });
	const found = [];
	const then = (type) => {
		if (type) win.dispatchEvent(new win.Event(type));
		else win.runTimers();
		found.push(pager.state.open);
	};
	edition.count();
	assert.equal(pager.state.open, true);
	face.comes();
	await quiet();
	then('beforeprint');
	then();
	win.dispatchEvent(new win.Event('afterprint'));
	then();
	return found;
}

test('a print of the browser\'s own, before the step has counted the page in the face that came: that print\'s count runs the pieces again, and no sheet of the preview is laid out until the print is over', async () => {
	assert.deepEqual(await standingWhileItPrints({ sends: false }), [false, false, true]);
});

test('and so it is where a piece sends the window\'s print events of its own as that count runs it: they do not end the print', async () => {
	// ("From the moment a print begins until it is over, nothing of the pager's is on the page and nothing is laid out",
	//  pager.js. Its afterprint taken for the end of the print, the sheets were laid out while the browser waited for a
	//  second face: two pages with a code editor on them, counted at 40 sheets and at 46, came out as ONE sheet each.)
	assert.deepEqual(await standingWhileItPrints({ sends: true }), [false, false, true]);
});

test('a count made while the sheets are shown takes them down first, once, and they are back by themselves; the step closed meanwhile, or the edition left, they are not', async () => {
	for (const [then, back] of [['nothing else', 2], ['closed', 1], ['left', 1]]) {
		const { edition, pager, laid, atCount, onPage, keep } = stepOver({});
		edition.count();
		keep();
		edition.count({ fresh: true });
		assert.deepEqual(atCount, [false, false], 'the page is counted without them');
		if (then === 'closed') pager.close();
		if (then === 'left') edition.exit();
		else keep();
		await quiet();
		assert.deepEqual([laid.length, onPage()], [back, back === 2], then);
		pager.close();
	}
});
