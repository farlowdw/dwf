/**
 * studioSource.mjs: the functions of the options step (../Studio/Studio.jsx) as its source has them, for the tests that
 * run them without a browser over refs and setters of their own.
 *
 *   functionOf(name)   one function of the step, from its first line to the line that closes it
 *   printOf()          what the Print button runs (`act.print`), as a function of its own: print(event)
 *   numberOf(name)     a number the step's file names at its top (`const NAME = 24;`)
 *   stepRefs()         stand-ins for the refs the step's functions count with (`again`, `printedAt`; `turn`, `watched`
 *                      and `resting` of its waits), the numbers they go by (`AGAIN_MOST`, `AGAIN_QUIET_MS`) and the
 *                      window whose timers they set (this machine's, unless a test gives its own after the spread):
 *                      to be spread into what a test gives those functions
 *   stepOver(edition, win)   the functions that count and print, and the one that lets the edition go, over an edition as
 *                      the dialog holds it once it is on. `win`: the page's window, whose clock and timers are the step's
 *                      then too; left out, this machine's
 *
 * HOW TO CHANGE IT
 *   They go by the step's own layout: its functions stand one tab in, print() is a method of `act`, two tabs in, and
 *   a number stands at the file's top level on a line of its own. A new ref or number that countNow, countAgain or
 *   print reads goes into stepRefs(), and every test that runs them has it. A function that one of COUNTING comes to call
 *   goes into that list, a setter into stepOver().
 */

import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const SOURCE = readFileSync(new URL('../Studio/Studio.jsx', import.meta.url), 'utf8');

export function functionOf(name) {
	const from = SOURCE.indexOf(`\n\tfunction ${name}(`);
	assert.ok(from > 0 && SOURCE.indexOf(`\n\tfunction ${name}(`, from + 1) < 0, `the step has one function ${name}`);
	return SOURCE.slice(from, SOURCE.indexOf('\n\t}\n', from) + 3);
}

export function numberOf(name) {
	const found = SOURCE.match(new RegExp(`^const ${name} = (\\d+);$`, 'm'));
	assert.ok(found, `the step names a number ${name}`);
	return Number(found[1]);
}

export function stepRefs() {
	return {
		again: { current: 0 }, printedAt: { current: 0 }, turn: { current: 0 }, watched: { current: null }, resting: { current: null },
		AGAIN_MOST: numberOf('AGAIN_MOST'), AGAIN_QUIET_MS: numberOf('AGAIN_QUIET_MS'),
		window: { setTimeout: (...given) => setTimeout(...given), clearTimeout: (id) => clearTimeout(id) },
	};
}

export function printOf() {
	const start = '\n\t\tprint(event) {\n';
	const from = SOURCE.indexOf(start);
	assert.ok(from > 0 && SOURCE.indexOf(start, from + 1) < 0, 'the step has one print()');
	return `function print(event) {\n${SOURCE.slice(from + start.length, SOURCE.indexOf('\n\t\t},\n', from))}\n}`;
}

/** The functions of the step that count its sheets, the one that hears of the preview's, and the one that lets the edition go. */
const COUNTING = ['facesOf', 'lateFacesOf', 'countNow', 'sheetsUp', 'waitOn', 'watchOn', 'countAgain', 'heard', 'sheetsDown', 'leave'];

/**
 * The step's functions over an edition (COUNTING, and what the Print button runs), with the refs as they stand once the
 * edition is on, and
 *   shown     the sheets of every count it was given to show, in order
 *   turns     how often the preview was told that there is something new to show
 *   said      what the step said of being busy, of a count that is due and of a print that waits, in order ("busy: false")
 *   refs      what its waits go by: `turn`, `watched`, `resting` and `again`
 *   choose()  what a choice comes to, once it is worked in: the count of the choices in force is due
 *   heard()   what the preview says once it shows its sheets, after a count and after a print ({ open: true })
 *   shows()   from now on the preview says that by itself, from inside every count that lays the sheets out afresh, as the
 *             real one does (preview/pager.js > take(): the count hands it its own layout); after a print a test says it
 *   print()   the press of Print, given its event or none; `done` holds what else it did, in order (the wait for a reader to
 *             stop choosing called off, the choices that waited worked in, the focus seen to, the step closed)
 *   leave()   every way out of the step comes to it: the edition let go
 */
export function stepOver(edition, win = null) {
	const shown = [];
	const said = [];
	const done = [];
	const { again, turn, watched, resting, ...others } = stepRefs();
	const step = {
		held: { current: edition }, due: { current: null }, waiting: { current: null }, working: { current: null },
		shown, said, done, turns: 0, count: null, refs: { again, turn, watched, resting },
	};
	const given = {
		...others, ...step.refs,
		...(win ? { window: win } : {}),
		held: step.held, due: step.due, waiting: step.waiting, working: step.working,
		performance: { now: () => (win ? win.clock : performance.now()) },
		timer: { current: { cancel: () => done.push('called off') } },
		opening: { current: null }, printFocus: { current: null },
		workNow: () => done.push('worked in'),
		givePrintFocusBack: () => done.push('focus'),
		close: () => done.push('closed'),
		pagerNow: { current: null }, setPager() {}, setView() {}, originalOf: () => null,
		setCount(next) {
			// (the count that is shown already, given again, shows nothing anew: as a state of React's)
			const count = typeof next === 'function' ? next(step.count) : next;
			if (count === step.count) return;
			step.count = count;
			shown.push(count.sheets);
		},
		setPending: (value) => said.push(`pending: ${value}`),
		setBusy: (value) => said.push(`busy: ${value}`),
		setWaits: (value) => said.push(`waits: ${value}`),
		setChangeKey: (next) => { step.turns = next(step.turns); },
	};
	const make = new Function(...Object.keys(given), `${COUNTING.map(functionOf).join('\n')}\n${printOf()}\nreturn { ${COUNTING.join(', ')}, print };`);
	return Object.assign(step, make(...Object.values(given)), {
		choose() {
			step.due.current = edition.options;
		},
		shows() {
			const { count } = edition;
			let last = null;
			edition.count = (how) => {
				const counted = count(how);
				// (the count that stands, given back: its sheets are up already)
				if (counted !== last && !(how && how.show === false)) step.heard({ open: true, down() {} });
				last = counted;
				return counted;
			};
			return step;
		},
	});
}
