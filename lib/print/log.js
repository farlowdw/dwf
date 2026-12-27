/**
 * log.js: what the print engine did, kept so that a diagnostic report can say it. Every module
 * writes here through `ctx.log`; nothing here formats a report or decides what is wrong (that is
 * diagnostics/). It only collects. Pure, with the clock passed in; __tests__/log.test.mjs.
 *
 * WHAT IS KEPT
 *   steps    { name, ms, data }: one per phase and per piece, with its time
 *   forms    { id, n, applied, failed, notReady, items }: what each paper form did
 *   issues   { code, severity, data, count }: anomalies; the same issue twice is counted, not
 *            repeated (the codes are listed in the maintainer's guide, shared/lib/README.md)
 *   notes    key and value: single facts (the tone path taken, the paper)
 *   Every entry carries `run`: 0 for what belongs to the page view (ready, before any enter),
 *   then one number per enter. A new run drops the runs before it, so the log never grows with
 *   the number of choices a reader tries. (Where the pieces run once more in the same stay, the
 *   steps that say how it came to that go on into the new run: newRun(names).)
 *
 * HOW TO CHANGE IT
 *   A new kind of entry is a new array in createLog() with its writer, and a line in read(). To
 *   keep more than the last run: newRun(). Issue codes are plain strings: a new one needs no
 *   change here, only a line in the guide and, to be shown, a reader in diagnostics/.
 */

/** The severities an issue may have, mildest first. */
export const SEVERITIES = Object.freeze(['info', 'warn', 'error']);

/** What an error says, as text, whatever was thrown. */
export function messageOf(error) {
	try {
		return error && error.message ? String(error.message) : String(error);
	} catch {
		// (a thing thrown that cannot be written as text: the callers are catch blocks and must not throw)
		return 'an error that cannot be put into words';
	}
}

/** Data as text, to tell two issues apart; '' when it cannot be written as text. */
function signature(data) {
	try {
		return JSON.stringify(data) || '';
	} catch {
		return '';
	}
}

/**
 * A log for one page view. `nameOf(el)` gives an element its short stable name (page.js) and
 * `now()` the time in milliseconds.
 */
export function createLog({ nameOf, now }) {
	let run = 0;
	let steps = [];
	let forms = [];
	let issues = [];
	const notes = new Map();

	/** Keeps the page view's own entries and drops every earlier run's. */
	const current = (entries) => entries.filter((entry) => entry.run === 0);

	return {
		/** Starts the entries of a new enter and returns its number. The steps named in `keep` go on into it. */
		newRun(keep = []) {
			const going = steps.filter((entry) => entry.run !== 0 && keep.includes(entry.name));
			run += 1;
			steps = [...current(steps), ...going.map((entry) => ({ ...entry, run }))];
			forms = current(forms);
			issues = current(issues);
			return run;
		},

		/** One phase or piece and how long it took. */
		step(name, ms, data) {
			steps.push({ run, at: now(), name, ms: Math.round(ms * 10) / 10, data: data === undefined ? null : data });
		},

		/** What one paper form did: { n, applied, failed, notReady, items: [{ el, what, w, h }] }. */
		form(id, result) {
			forms.push({ run, id, n: 0, applied: 0, failed: 0, notReady: 0, items: [], ...result });
		},

		/** An anomaly. An unknown severity counts as 'warn'. */
		issue(code, severity, data) {
			const level = SEVERITIES.includes(severity) ? severity : 'warn';
			const key = `${code}\n${signature(data)}`;
			const seen = issues.find((entry) => entry.run === run && entry.key === key);
			if (seen) seen.count += 1;
			else issues.push({ run, at: now(), key, code, severity: level, data: data === undefined ? null : data, count: 1 });
		},

		/** A single fact; a second note under the same key replaces the first. */
		note(key, value) {
			notes.set(key, value);
		},

		/** An element's short stable name, the same after the page is loaded again. */
		el(element) {
			return nameOf(element);
		},

		/** Everything kept, as plain copies: { run, steps, forms, issues, notes }. */
		read() {
			return {
				run,
				steps: steps.map((entry) => ({ ...entry })),
				forms: forms.map((entry) => ({ ...entry })),
				issues: issues.map(({ key, ...entry }) => entry),
				notes: Object.fromEntries(notes),
			};
		},
	};
}
