/**
 * registry.js: the list of everything that dresses the page for paper, and the two runs over
 * it. The paper forms run first, then the fitting rules, then the furniture, each kind in the
 * order its pieces give; a site's `forms` setting switches any of them off by id. Every piece
 * runs inside ctx.safe, so one that fails is logged and leaves its part of the page as it was.
 * __tests__/registry.test.mjs drives both runs with made-up pieces.
 *
 * THE TWO RUNS
 *   runReady(ctx)   at idle, async: each piece's ready(), once per element and page view, with
 *                   a time limit. What they make stays in ctx.cache. Calling it again starts
 *                   only what is new and waits for what is still on its way. A piece whose
 *                   ready() depends on an option says so with readyKey(ctx) (the tone, say):
 *                   it is then run once per element and key. A form whose ready() is only for
 *                   some choices says so with asked(ctx) (WHAT A CHOICE ASKS FOR).
 *   runApply(ctx)   inside enter, sync: the empty boxes of the furniture first (see below), then
 *                   find() and apply() of each form, apply() of each fitting rule and furniture
 *                   piece. A form whose ready() has not finished for an element is still applied
 *                   (its own plain fallback) and the issue `not-ready` is logged here, once, for
 *                   every form alike.
 *
 * WHAT A CHOICE ASKS FOR
 *   What ready() makes is made for every reader, printing or not, so it must be cheap, and a print the browser
 *   begins does not wait for it (PUT ON EARLY has what the options step does). The pages of an embedded document
 *   are neither: a library, a second copy of the file and a
 *   drawing of every page, for a choice few readers make. So a form may have asked(ctx): whether the choices in
 *   force ask for what its ready() makes. Where they do not, ready() is not run and nothing is missing. Where
 *   they do and it is not there yet (the choice was just made in the options step), runAsked(ctx) starts it and
 *   says what is still on its way: whoever can wait (the options step before a count, a print from it) waits
 *   for that, as long as one ready() may take at the most (READY_LIMIT_MS), and the page is dressed again with
 *   what came (lifecycle.js, askedFor()).
 *   What failed (a file or a library that did not load) is tried again when the choice is made again, or the
 *   edition put on afresh: the line may be back. It is not tried again for a choice that stands: a file that is
 *   not there would cost a wait at every other choice the reader makes.
 *
 * PUT ON EARLY
 *   A reader who presses the print icon in the first instant of a visit asks for the edition before what ready()
 *   began is there: the site's mark for the codes, the logo's size for the masthead, a video's poster, the frames
 *   of an animation, the pictures the browser had put off, the diagrams and their twins. Put on then, the page was
 *   dressed with every plain fallback and stayed so until the reader's next choice: codes without the mark (seen
 *   on a development server, where idle comes late: 3 of the 16 codes of a walk), a masthead a few px lower than
 *   it prints. So whoever can wait asks runEarly() BEFORE the edition is put on (the options step, as it opens:
 *   its dialog is up and its bar runs meanwhile): it begins what was not begun and gives a wait for all that is on
 *   its way, EARLY_LIMIT_MS at the most. The page is then dressed once, as it rests, with what came. Nothing is
 *   waited for where everything is there: every opening but one in that first instant, and one right after the
 *   page drew a part of its own anew (a change of the colour mode: a few ms).
 *   What that wait ran out its time on is not waited for again by such a wait in the page view (a host that does
 *   not answer would cost a wait at every opening). It is put on the page when it has come: the life cycle asks
 *   readyNow() before a count, runs the pieces again where more is there than they had (lifecycle.js,
 *   piecesAgain), and tells whoever waits patiently once ONE more ready() has come to its end and the others
 *   have had EARLY_LIMIT_MS to do the same (runLate), so that the options step counts again: what comes close
 *   together is one count, and one that never ends keeps what is there back no longer than that. A print from
 *   the step counts first, so it has what is there at once.
 *   The wait is before the dressing, not after it, for three reasons, each seen when it was after: a second
 *   dressing of the whole page for every such press; the diagrams' twins, which the follower does not draw while
 *   the edition is on, so that the wait for them could not end; and the forms' elements, which are not found on
 *   a dressed page where their cards stand in for them.
 *   A print the browser starts by itself cannot wait: in that instant it prints the plain fallbacks.
 *
 * WHAT AN ELEMENT SAYS A MOMENT LATER
 *   Some of what a form puts on paper is neither made by its ready() nor asked for by a choice: it is read off the
 *   element as it stands, and the element says it only a moment after the page is there. (The card of an embedded
 *   document names its pages, their paper and its size, which the page's own viewer knows once it has opened the
 *   file: 0.1 s after the page was first drawn on a local build. A print icon pressed before that gave a card
 *   without that line, for as long as the edition stayed on, though the viewer had the file a tenth of a second
 *   later.) Such a form has settled(element, ctx): a promise kept with something true once the element says what
 *   it will, with nothing where it never did, and kept at once where nothing is on its way. Its record stands
 *   beside the one of the form's ready(), under a name of its own (`<id>:settled`), and is nobody's choice: so it
 *   is waited for before the edition is put on, and told when it comes later, as a ready() without asked() is
 *   (PUT ON EARLY). One that ends with nothing counts as failed, without a word: nothing is there that the page
 *   could show, so nothing is dressed or counted again for it, and it is not looked for again in the page view.
 *
 * THE BOXES THAT WAIT
 *   A block put in among the text's own blocks has the browser work out the style of the whole text again
 *   (the theme's rules ask which child a block is and what stands before it): 84 ms on a page of 84 000
 *   elements. Put in before the page is first asked for a style or a size it costs nothing, for that first
 *   question works everything out anyway. So a piece of furniture whose blocks stand above the text's has
 *   boxes(ctx): it puts them in empty, right at the start of runApply(), and returns them. Its apply() fills
 *   them (furniture/title.js, putIn), so the page dressed is the same as if they had been put in by then.
 *   Until it is filled a box is not displayed (css/print/_furniture.scss), and the pieces that run before
 *   pass over it as over any node of the engine's (page.js, isOurs). One that is still empty once its
 *   piece has run (it had nothing to say, or it failed) is taken out again, before the piece's facts() is asked.
 *
 * HOW TO CHANGE IT
 *   A new paper form is a file in forms/ with the five-function shape (any stub there states
 *   it), one import below and one name in FORMS; the same for a fitting rule (fit/, FIT) and a
 *   piece of furniture (furniture/, FURNITURE), which has boxes() as well where it puts a block
 *   in above the text's. Ids are unique across the three lists: an id is
 *   also the key a site switches the piece off with. To change the order inside a kind, change
 *   the pieces' `order`; the order of the three kinds is runApply()'s. READY_LIMIT_MS is how
 *   long the edition waits for one piece's ready(). A form that makes something heavy for one choice
 *   alone: asked() beside its ready(), and readyKey() where two choices ask for different amounts of it.
 *   A form that reads something off its element which the element says only a moment later: settled().
 *   EARLY_LIMIT_MS is how long the options step, opened in the first instant, waits before the page is dressed.
 */

import admonitions from './forms/admonitions.js';
import animation from './forms/animation.js';
import asides from './forms/asides.js';
import audio from './forms/audio.js';
import closed from './forms/closed.js';
import details from './forms/details.js';
import documentForm from './forms/document.js';
import editor from './forms/editor.js';
import fixed from './forms/fixed.js';
import frame from './forms/frame.js';
import grid from './forms/grid.js';
import mermaid from './forms/mermaid.js';
import pageMarks from './forms/page-marks.js';
import pseudocode from './forms/pseudocode.js';
import referenceList from './forms/reference-list.js';
import tabs from './forms/tabs.js';
import video from './forms/video.js';
import { keepWhole } from './measure/boxes.js';
import { tableHeads } from './measure/heads.js';
import { keepWith } from './measure/keeps.js';
import { tableRows } from './measure/rows.js';

import code from './fit/code.js';
import colours from './fit/colours.js';
import directives from './fit/directives.js';
import equationNumbers from './fit/equation-numbers.js';
import { tableColumns } from './fit/columns.js';
import lineEnds, { lineFits } from './fit/line-ends.js';
import lists from './fit/lists.js';
import maths from './fit/maths.js';
import pictures from './fit/pictures.js';
import tables from './fit/tables.js';

import colophon from './furniture/colophon.js';
import contents from './furniture/contents.js';
import links, { linkNumbers } from './furniture/links.js';
import { markNeighbours, seeNeighbours } from './furniture/neighbours.js';
import numbering from './furniture/numbering.js';
import references from './furniture/references.js';
import running from './furniture/running.js';
import title from './furniture/title.js';
import mark from './qr/mark.js';

/** The paper forms: one per kind of thing paper cannot show as the screen does. */
export const FORMS = Object.freeze([closed, details, tabs, admonitions, keepWith, pageMarks, asides, referenceList, fixed, pseudocode, mermaid, animation, video, audio, frame, grid, documentForm, editor]);

/** The fitting rules: what makes the page's own content fit the sheet. */
export const FIT = Object.freeze([directives, code, tableHeads, tables, maths, equationNumbers, pictures, lists, lineEnds, colours]);

/** The furniture: what the edition adds around the page's content. */
export const FURNITURE = Object.freeze([title, contents, numbering, linkNumbers, tableColumns, tableRows, seeNeighbours, keepWhole, markNeighbours, references, links, colophon, running, lineFits, mark]);

/** How long one piece's ready() may take before the edition stops waiting for it, in ms. */
export const READY_LIMIT_MS = 12000;

/**
 * How long whoever asks before the edition is put on waits for what ready() began and is not there yet, all of
 * it together, in ms (PUT ON EARLY): as long as a count waits for a face.
 */
export const EARLY_LIMIT_MS = 1500;

/** Where the state of every ready() is kept in ctx.cache. */
const READY_KEY = 'registry:ready';

/** Where the records runEarly()'s wait ran out its time on are kept in ctx.cache: a Set, for the page view. */
const EARLY_KEY = 'registry:early';

/** The key of a fitting rule's or a furniture piece's ready(): it is for the page, not an element. */
const WHOLE_PAGE = 'page';

/** What ctx.safe gives back for a piece that threw. */
const FAILED = Symbol('failed');

/** The lists a run works on, unless a test hands it others. */
const ALL = Object.freeze({ forms: FORMS, fit: FIT, furniture: FURNITURE });

/**
 * The pieces a site has not switched off, each kind in ascending order. `only`, a list of piece
 * ids, narrows a run to those pieces (enter(opts, { only })): a tool for comparing one piece's
 * work alone, never used by the shell.
 */
export function piecesFor(config, lists = ALL, only = null) {
	const off = (config && config.forms) || {};
	const named = Array.isArray(only) ? only.map(String) : null;
	const pick = (list) => list.filter((piece) => off[piece.id] !== false && (!named || named.includes(piece.id))).sort((a, b) => a.order - b.order);
	return { forms: pick(lists.forms), fit: pick(lists.fit), furniture: pick(lists.furniture) };
}

/** What a piece says its ready() depends on (readyKey), or '' where it depends on nothing. */
function keyOf(ctx, piece) {
	return piece.readyKey ? String(ctx.safe(piece.id, () => piece.readyKey(ctx), '')) : '';
}

/**
 * The record of one ready(): { state, done, named } (`named`: of a form with asked(), whose wait is runAsked()'s).
 * Records are kept by piece, then by element (or
 * WHOLE_PAGE), then by what the piece says its ready() depends on (keyOf), so a piece that
 * prepares one thing per tone is asked again when the tone changes and not otherwise.
 * `make` creates the record when there is none; without it a missing record is null.
 */
function readyRecord(ctx, piece, target, make) {
	if (!ctx.cache.has(READY_KEY)) ctx.cache.set(READY_KEY, new Map());
	const all = ctx.cache.get(READY_KEY);
	if (!all.has(piece.id)) all.set(piece.id, new Map());
	const ofPiece = all.get(piece.id);
	if (!ofPiece.has(target)) ofPiece.set(target, new Map());
	const byKey = ofPiece.get(target);
	const key = keyOf(ctx, piece);
	if (!byKey.has(key) && make) byKey.set(key, make());
	return byKey.get(key) || null;
}

/** Forgets a ready() that failed, so that it can be started again. (One that is late is still on its way.) */
function forgetFailed(ctx, piece, target) {
	const record = readyRecord(ctx, piece, target, null);
	if (record && record.state === 'failed') ctx.cache.get(READY_KEY).get(piece.id).get(target).delete(keyOf(ctx, piece));
}

/** Every ready() record of the page view. */
function allRecords(ctx) {
	const records = [];
	for (const ofPiece of (ctx.cache.get(READY_KEY) || new Map()).values()) {
		for (const byKey of ofPiece.values()) records.push(...byKey.values());
	}
	return records;
}

/** Starts one ready() with its time limit, unless it was started before. Returns whether it started now. */
function startReady(ctx, piece, target, start) {
	let fresh = null;
	readyRecord(ctx, piece, target, () => {
		fresh = { state: 'pending', done: null, work: null, named: Boolean(piece.asked) };
		return fresh;
	});
	if (!fresh) return false;
	let timer = null;
	const work = Promise.resolve(ctx.safe(piece.id, start, FAILED)).then((result) => {
		// (also after the limit: what arrives late is there all the same)
		fresh.state = result === FAILED ? 'failed' : 'ready';
	});
	const limit = new Promise((resolve) => {
		timer = ctx.win.setTimeout(() => {
			if (fresh.state === 'pending') {
				fresh.state = 'late';
				ctx.log.issue('not-ready', 'warn', { piece: piece.id, state: 'late', limit: READY_LIMIT_MS });
			}
			resolve();
		}, READY_LIMIT_MS);
	});
	// (`done`: there, failed or out of its time; `work`: there or failed, however long it takes: runLate)
	fresh.work = work;
	fresh.done = Promise.race([work, limit]).then(() => ctx.win.clearTimeout(timer));
	return true;
}

/** The piece a form's settled() is kept under: beside its ready(), with a name of its own and no asked() (WHAT AN ELEMENT SAYS A MOMENT LATER). */
const settledOf = (form) => ({ id: `${form.id}:settled` });

/** One settled(): kept with something true once the element says what it will; where it never did, that counts as failed, without a word. */
function settling(ctx, form, element) {
	return Promise.resolve(form.settled(element, ctx)).then((said) => (said ? true : FAILED));
}

/** Begins every ready() and settled() that was not begun, of the pieces the site has on and the choices ask for: how many. */
function begin(ctx, lists) {
	const pieces = piecesFor(ctx.config, lists);
	let started = 0;
	for (const form of pieces.forms) {
		const asked = Boolean(form.ready) && isAsked(ctx, form);
		if (!asked && !form.settled) continue;
		for (const element of ctx.safe(form.id, () => Array.from(form.find(ctx) || []), [])) {
			if (form.settled && startReady(ctx, settledOf(form), element, () => settling(ctx, form, element))) started += 1;
			if (asked && startReady(ctx, form, element, () => form.ready(element, ctx))) started += 1;
		}
	}
	for (const piece of [...pieces.fit, ...pieces.furniture]) {
		if (piece.ready && startReady(ctx, piece, WHOLE_PAGE, () => piece.ready(ctx))) started += 1;
	}
	return started;
}

/**
 * Prepares what must be fetched, decoded or drawn before a print. Resolves, never rejects, with
 * { started, ready, failed, late } once nothing started here or earlier is still on its way.
 * `started` is how many were begun by this call: more than 0 means the edition has something
 * new to show once this resolves.
 */
export function runReady(ctx, lists = ALL) {
	const started = begin(ctx, lists);
	const records = allRecords(ctx);
	const count = (state) => records.filter((record) => record.state === state).length;
	return Promise.all(records.map((record) => record.done)).then(() => ({ started, ready: count('ready'), failed: count('failed'), late: count('late') }));
}

/** Whether the choices in force ask for what a form's ready() makes: always, unless the form says otherwise (asked()). */
function isAsked(ctx, form) {
	return !form.asked || Boolean(ctx.safe(form.id, () => form.asked(ctx), false));
}

/**
 * What the choices in force ask for and is not there yet: starts what was never started (a choice made after
 * ready()), and what failed where the choice is a new one, and returns a promise that is kept, never broken, once it
 * is there or its time is up; null where there is nothing to wait for. Only of the forms that have asked(): what the
 * others make is waited for before the edition is put on (runEarly), and by nobody once it is on. `was` is a context
 * of the choices these came in place of, null where the edition was not on: it tells a new choice from one that stands.
 */
export function runAsked(ctx, lists = ALL, was = null) {
	const waiting = [];
	for (const form of piecesFor(ctx.config, lists, ctx.only).forms) {
		if (!form.ready || !form.asked || !isAsked(ctx, form)) continue;
		const isNew = !was || !isAsked(was, form) || keyOf(was, form) !== keyOf(ctx, form);
		for (const element of ctx.safe(form.id, () => Array.from(form.find(ctx) || []), [])) {
			if (isNew) forgetFailed(ctx, form, element);
			startReady(ctx, form, element, () => form.ready(element, ctx));
			const record = readyRecord(ctx, form, element, null);
			if (record && record.state === 'pending') waiting.push(record.done);
		}
	}
	return waiting.length > 0 ? Promise.all(waiting).then(() => undefined) : null;
}

/**
 * Asked before the edition is put on, of the page as it rests (PUT ON EARLY): begins every ready() that was not
 * begun, and returns a promise that is kept, never broken, with { awaited, left } once all that is on its way is
 * there, has failed, or EARLY_LIMIT_MS are over (`left`: how many the limit ran out on); null where nothing is
 * waited for. What the limit ran out on once is not waited for again by this wait in the page view.
 */
export function runEarly(ctx, lists = ALL) {
	begin(ctx, lists);
	if (!ctx.cache.has(EARLY_KEY)) ctx.cache.set(EARLY_KEY, new Set());
	const gaveUp = ctx.cache.get(EARLY_KEY);
	// (what a choice asks for by name has the wait of its own, once the edition is on: runAsked)
	const early = allRecords(ctx).filter((record) => record.state === 'pending' && !record.named && !gaveUp.has(record));
	if (early.length === 0) return null;
	let timer = null;
	const limit = new Promise((resolve) => {
		timer = ctx.win.setTimeout(resolve, EARLY_LIMIT_MS);
	});
	return Promise.race([Promise.all(early.map((record) => record.done)), limit]).then(() => {
		ctx.win.clearTimeout(timer);
		const left = early.filter((record) => record.state === 'pending');
		for (const record of left) gaveUp.add(record);
		return { awaited: early.length, left: left.length };
	});
}

/** On its way still: a ready() that is neither there nor failed, within its own time ('pending') or past it ('late'). */
const onItsWay = (record) => record.state === 'pending' || record.state === 'late';

/** The end that a patient wait has for such a one: its own time's end at the latest while it is within it, its work's end once it is past it. */
const endOf = (record) => (record.state === 'late' ? record.work : record.done);

/**
 * What is on its way still: a promise that is kept, never broken, once ONE ready() of the page view has come to an
 * end (it is there, has failed, or is out of its own time) and the others have had their chance to do the same:
 * until none of them is on its way, or EARLY_LIMIT_MS after the first, whichever comes first. Null where none is on
 * its way. Whoever is told asks readyNow() whether more is there, and asks again for the rest: one that never ends
 * keeps the others back no longer than that limit. (Told at the first end alone, the 32 animations of a public
 * page, read within half a second of one another, were told one by one: 24 counts of the page in a row.)
 *
 * One that is OUT OF ITS OWN TIME is on its way still, and is waited for here until its work ends: it is there all
 * the same then (startReady), readyNow() counts it, and the next count of the sheets has it on them. So somebody
 * has to be told, or the sheets shown are not the ones a print counts. (The animations of a public page, their
 * files slower than READY_LIMIT_MS on a line of 10 Mbit/s: the dialog stood at 36 sheets for good, and the print
 * had 33.) What a choice asks for by name is left out while it is within its time (runAsked has that wait), and
 * waited for here once it is past it, where runAsked has let it go.
 */
export function runLate(ctx) {
	const coming = allRecords(ctx).filter((record) => (record.state === 'pending' && !record.named) || record.state === 'late');
	if (coming.length === 0) return null;
	return Promise.race(coming.map(endOf)).then(() => {
		const rest = coming.filter(onItsWay);
		if (rest.length === 0) return undefined;
		let timer = null;
		const limit = new Promise((resolve) => {
			timer = ctx.win.setTimeout(resolve, EARLY_LIMIT_MS);
		});
		return Promise.race([Promise.all(rest.map(endOf)), limit]).then(() => {
			ctx.win.clearTimeout(timer);
		});
	});
}

/** How many ready()s of the page view have come to their end: more than at the last dressing, and the page can show more. */
export function readyNow(ctx) {
	return allRecords(ctx).filter((record) => record.state === 'ready').length;
}

/** The state of a piece's ready() for a target: 'never', 'pending', 'ready', 'failed' or 'late'. */
function readyState(ctx, piece, target) {
	const record = readyRecord(ctx, piece, target, null);
	return record ? record.state : 'never';
}

/** Runs one paper form over the elements it finds. */
function applyForm(ctx, form) {
	const elements = ctx.safe(form.id, () => Array.from(form.find(ctx) || []), []);
	const result = { n: elements.length, applied: 0, failed: 0, notReady: 0, items: [] };
	const asked = Boolean(form.ready) && isAsked(ctx, form);
	for (const element of elements) {
		const state = asked ? readyState(ctx, form, element) : 'ready';
		if (state !== 'ready') {
			result.notReady += 1;
			ctx.log.issue('not-ready', 'info', { piece: form.id, el: ctx.log.el(element), state });
		}
		const applied = ctx.safe(form.id, () => {
			form.apply(element, ctx);
			return true;
		}, false);
		if (!applied) {
			result.failed += 1;
			continue;
		}
		result.applied += 1;
		const fact = form.facts ? ctx.safe(form.id, () => form.facts(element, ctx), null) : null;
		if (fact) result.items.push({ el: ctx.log.el(element), ...fact });
	}
	ctx.log.form(form.id, result);
	ctx.facts.forms[form.id] = { found: result.n, applied: result.applied, failed: result.failed, notReady: result.notReady };
}

/** Runs one fitting rule or furniture piece, takes out the boxes it left empty, and keeps what it says of its work. */
function applyPiece(ctx, piece, boxes = []) {
	const state = piece.ready ? readyState(ctx, piece, WHOLE_PAGE) : 'ready';
	if (state !== 'ready') ctx.log.issue('not-ready', 'info', { piece: piece.id, state });
	const applied = ctx.safe(piece.id, () => {
		piece.apply(ctx);
		return true;
	}, false);
	for (const box of boxes) if (!box.firstChild) ctx.ledger.remove(box);
	const fact = applied && piece.facts ? ctx.safe(piece.id, () => piece.facts(ctx), null) : null;
	ctx.facts.steps[piece.id] = { applied, ...(fact || {}) };
}

/** Runs one kind of piece and logs the phase with each piece's time. */
function phase(ctx, name, pieces, run) {
	const now = () => ctx.win.performance.now();
	const started = now();
	const times = {};
	for (const piece of pieces) {
		const from = now();
		run(ctx, piece);
		times[piece.id] = Math.round((now() - from) * 10) / 10;
	}
	ctx.log.step(name, now() - started, { pieces: times });
}

/** Puts in the empty boxes of the pieces that have some (see THE BOXES THAT WAIT). Returns them by piece. */
function putBoxes(ctx, pieces) {
	const waiting = new Map();
	for (const piece of pieces) if (piece.boxes) waiting.set(piece, ctx.safe(piece.id, () => piece.boxes(ctx), []));
	return waiting;
}

/** Dresses the page: the boxes that wait, the forms, then the fitting rules, then the furniture. Sync; it never throws. */
export function runApply(ctx, lists = ALL) {
	const pieces = piecesFor(ctx.config, lists, ctx.only);
	const waiting = putBoxes(ctx, pieces.furniture);
	phase(ctx, 'forms', pieces.forms, applyForm);
	phase(ctx, 'fit', pieces.fit, applyPiece);
	phase(ctx, 'furniture', pieces.furniture, (_, piece) => applyPiece(ctx, piece, waiting.get(piece)));
}
