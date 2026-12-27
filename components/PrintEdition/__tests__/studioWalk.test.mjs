/**
 * studioWalk.test.mjs: the options step walked, event after event, in orders drawn by lot: choices, the step's Print,
 * font files and pictures that come, that fail and that never answer, the browser's own prints with what can happen while
 * they last, time that passes, the step closed and opened again (../Studio/Studio.jsx, over the real lifecycle.js, pager.js,
 * faces.js, pictures.js and settle.js).
 *
 * WHAT IS PROVEN
 *   Whatever came before, in whatever order:
 *   - as the browser lays the paper out, nothing of the preview's is on the page ("From the moment a print begins until it
 *     is over, nothing of the pager's is on the page and nothing is laid out", pager.js), and the page is the one that a
 *     first count of the same choices gives with the same files there;
 *   - the step's Print asks the browser once for each print, however many presses it took and however often the page was
 *     counted for it, and not at all for one that the reader left;
 *   - once nothing is left to happen the sheets stand, the step is not busy and waits for no print, it shows the edition's
 *     own count, and the page is that same one;
 *   - once the step is closed and no print is on, the page is as it was before the step opened.
 *   The files beside this one hold each rule by itself (studioLateFaces.test.mjs, and in lib/print pager.test.mjs,
 *   standin-count.test.mjs, print-preview.test.mjs): this one holds that they stand together.
 *
 * HOW IT IS RUN
 *   The step as a whole needs a browser. Its functions that touch the edition are taken out of the source as they stand
 *   there (studioSource.mjs) and given stand-ins for its refs and setters; what React does after a change of state, the
 *   effects of ../Studio/Preview.jsx, is drawn() below. The page is one of t2-paper.mjs with four files. Two faces: "Text"
 *   draws a paragraph (11 lines in its stand-in, 9 in it), which only a layout calls for; "Piece" is what a piece of the
 *   edition fits a paragraph in. Two pictures, "Chart" and "Plan": one line high until the file comes, three where it fails;
 *   a piece writes under them what it saw of each. In the first walks the pictures are there from the start. In the last a
 *   part of the page comes late, as a component does that the site loads on demand: a paragraph grows, and the text's box
 *   with it. Half of the pages have the site's shell over them, as every page of a real site has: the step's Print waits
 *   for a quiet page then.
 *   The clock and the timers are lateFaces.mjs's (timed()), and the lot is the same at every run (lots()). A walk that goes
 *   wrong is told with its number and its whole story.
 *
 * HOW TO CHANGE IT
 *   Something else that can happen goes into EVENTS, a function of the step's that one of these comes to call into
 *   FUNCTIONS, a ref or a setter into stepOver(). After a change of the step or of the engine's waits, try another lot (the
 *   number walk() multiplies by) and more walks (WALKS) too: what goes wrong once in two thousand walks is not in these.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine } from '../../../lib/print/lifecycle.js';
import { settle } from '../../../lib/print/measure/settle.js';
import { PAGER_MARK, createPager } from '../../../lib/print/preview/pager.js';
import { h } from '../../../lib/print/__tests__/fakeDom.mjs';
import { quiet, timed } from '../../../lib/print/__tests__/lateFaces.mjs';
import { comparable, paperView } from '../../../lib/print/__tests__/t2-paper.mjs';
import { afterPaint, countTimer } from '../Studio/dom.js';
import { functionOf, printOf, stepRefs } from './studioSource.mjs';

/** The functions of the step this file runs, besides what its Print button does. */
const FUNCTIONS = [
	'sheetsDown', 'boxDown', 'leave', 'close', 'facesOf', 'lateFacesOf', 'countNow', 'sheetsUp', 'waitOn', 'watchOn', 'countAgain', 'countSoon', 'heard', 'chosenOptions', 'work', 'apply', 'workNow',
];

/** The pane the sheets are shown in. */
const BOX = { left: 0, top: 0, width: 900, height: 760, right: 900, bottom: 760, x: 0, y: 0 };

/** How many walks there are, and how many events one has at the least and at the most. */
const WALKS = 150;
const EVENTS_IN_ONE = [2, 7];

/** How long a print lasts, once its dialog is up: longer than whatever the engine waits after a print began. */
const DIALOG_MS = 9000;

/** A face as a browser lists it: on its way once something calls for it; `come()` is what the page is with it. */
function faceOf(family, come) {
	const face = { family: `"${family}"`, weight: '400', style: 'normal', status: 'unloaded' };
	let keep = null;
	let drop = null;
	face.loaded = new Promise((resolve, reject) => {
		keep = resolve;
		drop = reject;
	});
	face.loaded.catch(() => {});
	const open = () => face.status === 'unloaded' || face.status === 'loading';
	return Object.assign(face, {
		there: () => face.status === 'loaded',
		/** Something is drawn in it: whether it is there. */
		call() {
			if (face.status === 'unloaded') face.status = 'loading';
			return face.status === 'loaded';
		},
		comes() {
			if (!open()) return;
			face.status = 'loaded';
			come();
			keep(face);
		},
		fails() {
			if (!open()) return;
			face.status = 'error';
			drop(new Error('no file'));
		},
	});
}

/**
 * A picture of the page as a browser has it while its file is on its way: no shape, a line of its words high. `high` is
 * its height once the file has come; where that fails something quiet stands in its place.
 */
function pictureFile(picture, high) {
	const laidOut = picture.getClientRects.bind(picture);
	let listeners = [];
	let state = 'away';
	const ends = (now, type, shape, height) => {
		if (state !== 'away') return;
		state = now;
		Object.assign(picture, { complete: true, naturalWidth: shape, naturalHeight: shape });
		picture.setAttribute('data-high', String(height));
		for (const one of listeners.slice()) if (one.type === type) one.run({ type, target: picture });
	};
	Object.assign(picture, {
		complete: false, naturalWidth: 0, naturalHeight: 0,
		// (on the screen it has a box as well, where t2-paper.mjs lays nothing out)
		getClientRects() {
			const boxes = laidOut();
			return boxes.length > 0 ? boxes : [BOX];
		},
		addEventListener: (type, run) => listeners.push({ type, run }),
		removeEventListener: (type, run) => { listeners = listeners.filter((one) => one.type !== type || one.run !== run); },
	});
	picture.setAttribute('data-high', '20');
	return {
		there: () => state === 'there',
		failed: () => state === 'failed',
		comes: () => ends('there', 'load', 1000, high),
		fails: () => ends('failed', 'error', 0, 60),
	};
}

/**
 * A part of the page that the site draws late: `comes()` makes the paragraph as long as it is with it, and the text's box
 * higher, of which a ResizeObserver of the window hears.
 */
function latePart({ win, text }, paragraph, lines) {
	const laidOut = text.getBoundingClientRect.bind(text);
	const watching = new Set();
	let there = false;
	text.getBoundingClientRect = () => ({ ...laidOut(), height: there ? 4700 : 4000 });
	win.ResizeObserver = class {
		constructor(run) {
			this.tell = () => Promise.resolve().then(() => { if (watching.has(this)) run([], this); });
		}

		observe() {
			watching.add(this);
			// (a browser tells of a box as it is when it begins to look, too)
			this.tell();
		}

		unobserve() {}

		disconnect() {
			watching.delete(this);
		}
	};
	return {
		there: () => there,
		comes() {
			if (there) return;
			there = true;
			paragraph.setAttribute('data-lines', String(lines));
			for (const one of [...watching]) one.tell();
		},
	};
}

/** The names of the two pictures. */
const PICTURES = ['Chart', 'Plan'];

/**
 * The site's shell, which switches the colour mode for the edition (tone.js): with it, as on a real site, every print of
 * the step's waits until nothing on the page has changed for 600 ms, and counts the page afresh.
 */
const SHELL = Object.freeze({ setTone: () => true, restoreTone() {}, settleTone() {} });

/**
 * The page with its files, those that are `there` and those that have `failed` from the start, and the engine over it.
 * `drawn`: whether the part that comes late is there. `sends` and `shell`: see walk().
 */
function pageWith({ there = [], failed = [], drawn = false, sends = false, shell = false } = {}) {
	const view = paperView([{ p: 16 }, { p: 9 }, { pic: 150 }, { p: 12 }, { p: 8 }, { p: 14 }, { pic: 160 }, { p: 11 }, { end: true }]);
	const { win, doc } = view;
	const faces = { Text: faceOf('Text', () => view.block(7).setAttribute('data-lines', '9')), Piece: faceOf('Piece', () => {}) };
	const pictures = { Chart: pictureFile(view.block(2), 150), Plan: pictureFile(view.block(6), 160) };
	const files = { ...faces, ...pictures };
	for (const name of there) files[name].comes();
	for (const name of failed) files[name].fails();
	const part = latePart(view, view.block(3), 31);
	if (drawn) part.comes();
	doc.fonts = { forEach: (visit) => Object.values(faces).forEach((face) => visit(face)) };
	const send = (type) => win.dispatchEvent(new win.Event(type));
	const pieces = [
		// (its lines say which face it was fitted in, and what is chosen)
		{ id: 'fitted', order: 1, apply: (ctx) => ctx.ledger.attr(view.block(4), 'data-lines', String((faces.Piece.call() ? 6 : 8) + (ctx.options.date === 'off' ? 1 : 0))) },
		// (what a piece makes of each picture goes by its shape, as fit/pictures.js does)
		{ id: 'pictures', order: 2, apply: (ctx) => Object.values(pictures).forEach((picture, at) => ctx.ledger.attr(view.block(1 + 4 * at), 'data-lines', String((at ? 14 : 9) + (picture.there() ? 0 : picture.failed() ? 1 : 2)))) },
		// (as a code editor's form does, for the editor to write its print copy: forms/editor.js)
		{ id: 'sends', order: 3, apply: () => ['beforeprint', 'afterprint'].forEach(send) },
	];
	const unshow = (ctx) => {
		const kept = ctx.cache.get('measure:shown');
		if (!kept) return;
		ctx.cache.delete('measure:shown');
		kept.undo();
	};
	const standing = (ctx, options) => {
		faces.Text.call();
		return view.standing(ctx, options);
	};
	const engine = createEngine(win, { site: { title: 'Site', lang: 'en' }, words: {}, config: {}, bridge: shell ? SHELL : {} }, {
		lists: { forms: [], fit: [], furniture: sends ? pieces : pieces.slice(0, 2) },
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
	/** The sheets, what each picture was given in height, and the lines of the paragraphs that a piece fitted. */
	const page = () => JSON.stringify([edition.measured && edition.measured.sheets, ...doc.querySelectorAll('img').map((img) => img.style.getPropertyValue('height')), ...[4, 1, 5].map((at) => view.block(at).getAttribute('data-lines'))]);
	/** What has become of the files and of the late part by now, for a page of its own that has them so from the start. */
	const now = () => ({ there: Object.keys(files).filter((name) => files[name].there()), failed: PICTURES.filter((name) => pictures[name].failed()), drawn: part.there() });
	return { win, doc, files, part, engine, edition, unshow, page, now, send };
}

/** What a page comes to where the step is opened once with these choices and its files as they are `now`, and counted once. */
const firstCounts = new Map();
function firstCount(now, date) {
	const key = JSON.stringify([now, date]);
	if (!firstCounts.has(key)) {
		const { edition, page } = pageWith(now);
		edition.enter({ paper: 'letter', date }, { studio: true });
		edition.count();
		firstCounts.set(key, page());
	}
	return firstCounts.get(key);
}

/** The options step over a page, as ../Studio/Studio.jsx and ../Studio/Preview.jsx hold it, closed to begin with. */
function stepOver({ win, doc, edition, unshow }) {
	const host = h(doc, 'div', { class: 'pe-preview-pane' });
	host.getBoundingClientRect = () => BOX;
	doc.body.getBoundingClientRect = () => BOX;
	const layout = { up: false };
	const state = { open: false, busy: true, pending: false, count: null, turn: 0 };
	let pager = null;
	let drawnFor = null;
	const set = (name) => (next) => {
		state[name] = typeof next === 'function' ? next(state[name]) : next;
	};
	const refs = Object.fromEntries(['held', 'due', 'waiting', 'working', 'opening', 'printFocus', 'pagerNow', 'dialog', 'lift'].map((name) => [name, { current: null }]));
	const given = {
		...stepRefs(), ...refs, closing: { current: false }, timer: { current: countTimer(win) }, done: { current: () => { state.open = false; } },
		window: win, afterPaint, config: { defaults: {} }, withPatch: () => null, originalOf: () => null,
		givePrintFocusBack() {}, setView() {}, setPager() {}, setPending: set('pending'), setBusy: set('busy'), setWaits: set('waits'), setCount: set('count'), setChangeKey: set('turn'),
	};
	const step = new Function(...Object.keys(given), `${FUNCTIONS.map(functionOf).join('\n')}\n${printOf()}\nreturn { ${FUNCTIONS.join(', ')}, print };`)(...Object.values(given));

	/** What React does once the state has changed: the effects of Preview.jsx, and its end once the step is closed. */
	function drawn() {
		if (!state.open) {
			if (!pager) return;
			edition.taking(null);
			pager.close();
			pager = null;
			doc.body.removeChild(host.parentNode);
			return;
		}
		if (!pager) return;
		const now = `${state.turn} ${state.busy}`;
		if (now === drawnFor) return;
		drawnFor = now;
		if (state.busy) pager.stand(host);
		else step.heard(pager.keep(edition.ctx, host).open ? pager : null);
	}

	/** The dialog drawn, then its edition on, then the first count, as the step's effect has them. */
	function open() {
		// (the dialog of the step before is off the page by then)
		drawn();
		Object.assign(state, { open: true, busy: true, pending: true, count: null });
		given.closing.current = false;
		refs.opening.current = afterPaint(win, () => {
			refs.opening.current = null;
			// (the paper is asked for: left out, it is the one of the language of the machine that runs this)
			const facts = edition.enter({ paper: 'letter' }, { studio: true });
			if (!facts || !facts.entered) {
				step.close();
				return;
			}
			refs.held.current = edition;
			const { options } = edition;
			refs.due.current = options;
			doc.body.appendChild(h(doc, 'dialog', {}, host));
			const mine = createPager(edition, {
				onChange(next) {
					if (next.open && pager === mine) step.heard(mine);
				},
				measure(ctx) {
					unshow(ctx);
					layout.up = true;
					ctx.cache.set('measure:shown', { undo: () => { layout.up = false; } });
					return { W: 663, H: 879, pitch: 759, shrink: 1, sheets: 5 };
				},
				unshow,
				describe: () => null,
			});
			pager = mine;
			drawnFor = null;
			edition.taking(pager);
			drawn();
			refs.opening.current = afterPaint(win, () => {
				refs.opening.current = null;
				if (refs.held.current === edition && edition.entered && edition.options === options && refs.due.current === options) step.countNow();
			});
		});
	}

	/** Whether anything of the preview's is on the page. */
	const onPage = () => Boolean((pager && pager.state.open) || layout.up || doc.documentElement.hasAttribute(PAGER_MARK) || doc.head.querySelector(`style[${PAGER_MARK}]`));
	/** Whether the press before has yet to reach the page: it does as soon as the browser has drawn the dialog, or the choice. */
	const waits = () => state.open && (refs.working.current !== null || refs.held.current === null);
	return { ...step, state, open, drawn, onPage, waits, shown: () => Boolean(pager && pager.state.open) };
}

/**
 * What can happen, by name, each run with the walk it happens in. `step`: only while the step is open (true), or closed
 * (false). `own`: a print the browser starts by itself, which runs the page's tasks before it lays the paper out where it
 * waits for a font file ("after beforeprint a browser can wait for a font file and run the page's tasks meanwhile",
 * pager.js). `print`: the step's own. `picture`: only where the pictures are not there from the start. `part`: only where a
 * part of the page comes late.
 */
const EVENTS = {
	'a choice': { step: true, run: ({ step, edition }) => step.apply({ date: edition.options.date === 'off' ? 'on' : 'off' }) },
	'the step\'s Print': { step: true, print: true, run: ({ step }) => step.print() },
	'the step is closed': { step: true, run: ({ step }) => step.close() },
	'the step is opened': { step: false, run: ({ step }) => step.open() },
	'the file of Text comes': { run: ({ files }) => files.Text.comes() },
	'the file of Piece comes': { run: ({ files }) => files.Piece.comes() },
	'both files come': { run: ({ files }) => ['Text', 'Piece'].forEach((name) => files[name].comes()) },
	'the file of Text fails': { run: ({ files }) => files.Text.fails() },
	'the file of Chart comes': { picture: true, run: ({ files }) => files.Chart.comes() },
	'the file of Plan comes': { picture: true, run: ({ files }) => files.Plan.comes() },
	'the file of Chart fails': { picture: true, run: ({ files }) => files.Chart.fails() },
	'a part of the page comes': { part: true, run: ({ part }) => part.comes() },
	'every file comes': { picture: true, run: ({ files }) => Object.values(files).forEach((file) => file.comes()) },
	'the browser prints': { own: true, run: ({ prints }) => prints({}) },
	'the browser prints, the page\'s tasks run first': { own: true, run: ({ prints }) => prints({ waits: true }) },
	'the browser prints, the page\'s tasks run first and the reader moves the mouse': { own: true, run: ({ prints }) => prints({ waits: true, moves: true }) },
	'the browser prints, the file of Text comes first': { own: true, run: ({ prints }) => prints({ waits: true, comes: 'Text' }) },
	'the browser prints, the file of Chart comes first': { own: true, picture: true, run: ({ prints }) => prints({ waits: true, comes: 'Chart' }) },
	'the browser prints and never says that it is over': { own: true, run: ({ prints }) => prints({ told: false }) },
	'the reader presses on the page': { run: ({ hand }) => hand() },
	'tasks run': { run: ({ pass }) => pass(0) },
	'a fifth of a second': { run: ({ pass }) => pass(200) },
	'a second and a half': { run: ({ pass }) => pass(1600) },
};

/** Numbers from 0 to 1 by lot, the same ones for the same seed. */
function lots(seed) {
	let at = seed >>> 0;
	return () => {
		at = (at + 0x6d2b79f5) >>> 0;
		let mixed = Math.imul(at ^ (at >>> 15), at | 1);
		mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
		return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * The walk of this number over `events`: a page by lot (which files are there from the start; `late`: whether the pictures
 * are among those that may not be, and which files never answer), then events by lot, each followed by the next in the same
 * go, once the step has drawn itself, or once the page is quiet. Every second page has a piece that sends the window's
 * print events of its own as it is applied (`sends`), and two of every four have the site's shell over them (`shell`).
 * Returns { printed, rest, left }, each the list of what was wrong of its kind (see WHAT IS PROVEN).
 */
async function walk(number, events, late) {
	const next = lots(number * 7919);
	const pick = (list) => list[Math.floor(next() * list.length)];
	const there = ['Text', 'Piece'].filter(() => next() < 0.2);
	there.push(...PICTURES.filter(() => !late || next() < 0.3));
	const shell = number % 4 > 1;
	const page = pageWith({ there, sends: number % 2 === 1, shell });
	const { win, doc, edition, send, now } = page;
	const never = late ? Object.keys(page.files).filter((name) => !there.includes(name) && next() < 0.2) : [];
	const files = Object.fromEntries(Object.entries(page.files).map(([name, file]) => [name, never.includes(name) ? { comes() {}, fails() {} } : file]));
	const step = stepOver(page);
	const drawnQuiet = async () => {
		for (let turn = 0; turn < 5; turn += 1) {
			step.drawn();
			await quiet();
		}
		step.drawn();
	};
	const pass = timed(win, drawnQuiet);
	const story = [`walk ${number}${shell ? ' with the shell' : ''}, there from the start: ${there.join(' and ') || 'none'}${never.length > 0 ? `, never answering: ${never.join(' and ')}` : ''}`];
	const wrong = { printed: [], rest: [], left: [] };
	const note = (kind, what) => wrong[kind].push(`${what} (${story.join('; ')})`);
	const theFirst = () => firstCount(now(), edition.options.date);

	/** The browser lays the paper out: now. `counted`: no file came since it said that it prints. */
	const paper = (counted = true) => {
		if (step.onPage()) note('printed', 'the preview was on the paper');
		if (counted && page.page() !== theFirst()) note('printed', `the paper was ${page.page()}, a first count is ${theFirst()}`);
	};
	/** The reader's hand: a move and a press, as a browser sends them. */
	const hand = () => ['pointermove', 'pointerdown'].forEach((type) => win.dispatchEvent({ type, isTrusted: true }));
	// (a browser has one print at a time: what the step's own print asks for while another is being laid out opens nothing)
	let printing = false;
	const prints = async ({ waits = false, moves = false, comes = null, told = true }) => {
		// (its command is a reader's too, and comes no sooner than the press before it has reached the page)
		if (step.waits()) await pass(20);
		printing = true;
		send('beforeprint');
		if (waits) {
			await pass(700);
			if (moves) hand();
			if (comes) files[comes].comes();
			await pass(0);
			await drawnQuiet();
		}
		paper(!comes);
		win.clock += DIALOG_MS;
		printing = false;
		if (told) send('afterprint');
	};
	// (the step's Print asks the browser, whose dialog holds everything up from the first event to the second)
	win.print = () => {
		const pressed = asked.filter(({ out, left }) => out === 0 && !left).at(-1);
		if (pressed) pressed.out += 1;
		else note('printed', 'the browser was asked for a print that nobody waits for');
		if (printing) return;
		send('beforeprint');
		paper();
		win.clock += DIALOG_MS;
		send('afterprint');
	};
	/** The prints that were asked for: `out`, how often the browser was asked for this one; `left`: the reader left before. */
	const asked = [];
	const { print, exit } = edition;
	edition.print = () => {
		const one = { wait: undefined, out: 0, left: false };
		asked.push(one);
		one.wait = print();
		// (a press while one waits is that same print)
		if (one.wait && asked.some((other) => other !== one && other.wait === one.wait)) asked.splice(asked.indexOf(one), 1);
		return one.wait;
	};
	edition.exit = () => {
		for (const one of asked) if (one.out === 0) one.left = true;
		return exit();
	};
	step.open();
	await pass(100);
	const count = EVENTS_IN_ONE[0] + Math.floor(next() * (EVENTS_IN_ONE[1] - EVENTS_IN_ONE[0] + 1));
	for (let done = 0; done < count; done += 1) {
		const name = pick(events.filter((one) => EVENTS[one].step === undefined || EVENTS[one].step === step.state.open));
		const pause = pick(['at once', 'drawn', 'quiet', 'quiet']);
		story.push(`${name}${pause === 'at once' ? ', and at once' : ''}`);
		await EVENTS[name].run({ step, edition, files, part: page.part, prints, hand, pass });
		if (pause === 'drawn') step.drawn();
		if (pause === 'quiet') await drawnQuiet();
	}
	// Nothing is left to happen: a print that no browser ended is ended by the reader's hand, and time passes.
	await drawnQuiet();
	hand();
	await pass(20000);
	for (const { out, left } of asked) if (out !== (left ? 0 : 1)) note('printed', `a print ${left ? 'the reader left' : 'that was pressed'} asked the browser ${out} times`);
	if (step.state.waits) note('rest', 'the step waits for a print still');
	if (step.state.open) {
		if (!step.shown()) note('rest', 'no sheets are shown');
		if (step.state.busy || step.state.pending) note('rest', 'the step is busy');
		if (step.state.count !== edition.facts.count) note('rest', 'the step shows another count than the edition\'s');
		if (page.page() !== theFirst()) note('rest', `the page is ${page.page()}, a first count is ${theFirst()}`);
		step.close();
		await drawnQuiet();
	}
	if (edition.entered || step.onPage()) note('left', edition.entered ? 'the edition is on still' : 'the preview is on the page still');
	if (comparable(doc) !== comparable(pageWith(now()).doc)) note('left', 'the page is not as it was');
	return wrong;
}

/**
 * Every walk over the events that `may` be in one, made once, for the first test that asks: what was wrong of each kind.
 * `late`: see walk().
 */
function walks(may, late = false) {
	const events = Object.keys(EVENTS).filter((name) => may(EVENTS[name]));
	const all = async () => {
		const wrong = { printed: [], rest: [], left: [] };
		for (let number = 1; number <= WALKS; number += 1) {
			const one = await walk(number, events, late);
			for (const kind of Object.keys(wrong)) wrong[kind].push(...one[kind]);
		}
		return wrong;
	};
	let made = null;
	return () => {
		made = made || all();
		return made;
	};
}

const byTheStep = walks(({ own, picture, part }) => !own && !picture && !part);
const byTheBrowserToo = walks(({ picture, part }) => !picture && !part);
const withPictures = walks(({ own, part }) => !own && !part, true);
const withPicturesAndTheBrowser = walks(({ part }) => !part, true);
const withALatePart = walks(({ own, print }) => !own && !print, true);
const withALatePartAndPrints = walks(() => true, true);

test('choices, files that come and that fail, the step closed and opened again, in whatever order: what Print prints is the page as a first count makes it, and so are the sheets once nothing is left to happen', async () => {
	const { printed, rest, left } = await byTheStep();
	assert.deepEqual([printed.length, rest.length, left.length, [...printed, ...rest, ...left].slice(0, 3)], [0, 0, 0, []]);
});

test('with prints the browser starts by itself among them: what it lays out for paper is that page, with nothing of the preview\'s on it', async () => {
	const { printed } = await byTheBrowserToo();
	assert.deepEqual([printed.length, printed.slice(0, 3)], [0, []]);
});

test('with prints the browser starts by itself among them: the sheets stand once nothing is left to happen, and they are that page\'s', async () => {
	const { rest } = await byTheBrowserToo();
	assert.deepEqual([rest.length, rest.slice(0, 3)], [0, []]);
});

test('with prints the browser starts by itself among them: the page is as it was once the step is closed and no print is on', async () => {
	const { left } = await byTheBrowserToo();
	assert.deepEqual([left.length, left.slice(0, 3)], [0, []]);
});

test('with pictures that come, that fail and that never answer among them, and a font file that never answers: what Print prints, and the sheets once nothing is left to happen, are the page as a first count makes it with everything there that came', async () => {
	const { printed, rest, left } = await withPictures();
	assert.deepEqual([printed.length, rest.length, left.length, [...printed, ...rest, ...left].slice(0, 3)], [0, 0, 0, []]);
});

test('and with prints the browser starts by itself among those', async () => {
	const { printed, rest, left } = await withPicturesAndTheBrowser();
	assert.deepEqual([printed.length, rest.length, left.length, [...printed, ...rest, ...left].slice(0, 3)], [0, 0, 0, []]);
});

test('with a part of the page that the site draws late among all of it, and no print: the sheets, once nothing is left to happen, are those of the page with that part', async () => {
	const { printed, rest, left } = await withALatePart();
	assert.deepEqual([printed.length, rest.length, left.length, [...printed, ...rest, ...left].slice(0, 3)], [0, 0, 0, []]);
});

test('and with prints among those, the step\'s and the browser\'s own', async () => {
	// (What comes while the page stands without sheets, under a print's dialog or in the moment after it, is found by
	//  the two heights the engine keeps, and a second print before the sheets are back counts anew: lifecycle.js >
	//  WHAT CAME WHILE NOBODY WATCHED. Before, 10 walks of the 150 ended with the sheets of the page without the part.)
	// (and what each print lays out is the page as a first count makes it then, the part with it once it has come)
	const { printed, rest, left } = await withALatePartAndPrints();
	assert.deepEqual([printed.length, rest.length, left.length, [...printed, ...rest, ...left].slice(0, 3)], [0, 0, 0, []]);
});
