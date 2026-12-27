/**
 * mermaidHold.js — how the print plugin's Mermaid follower (shared/plugins/print/theme/Mermaid) keeps the theme's
 * own drawing of a diagram and its twin (the drawing for the other tone, mermaidTwin.js) in step: which colour
 * mode the drawing is made in, and the ids Mermaid makes up. It is loaded with the follower on every page, so it
 * stays small; the drawing code itself is mermaidTwin.js, a lazy chunk.
 *
 * THE MODE
 *   The drawing follows the page's colour mode,
 * except while the print edition is on: the edition switches the mode on entering and back on leaving
 * (ToneBridge.jsx), and a diagram drawn again comes out different each time (Mermaid's counters in its ids, the
 * hand-drawn look's random strokes, text measured again), so the page would not be given back as it was. While
 * the edition is on, the drawing keeps the mode it had; the paper shows the twin drawn for the edition's tone
 * (forms/mermaid.js). The edition is on from before its first switch until after its switch back: <html
 * data-pe> is set first and taken away last (shared/lib/print/frame.js, the ledger undoes newest first).
 *
 * THE IDS
 *   A gitGraph commit with no id of its author's gets one Mermaid makes up: its number, a dash and seven random
 *   hex digits, shown as the commit's label. The twin would show other digits than the screen does, so the
 *   twin takes the screen's (sameAutoIds), commit by commit.
 *
 * HOW TO CHANGE IT
 *   What counts as the edition being on: EDITION_ATTRIBUTE (the frame's mark on <html>). What the follower does
 *   with the answer: the follower. Another made-up label Mermaid shows: a pattern beside AUTO_COMMIT_ID, and a
 *   case in sameAutoIds. Tests: __tests__/mermaidHold.test.mjs.
 */

/** The frame's mark on <html> while the edition is on (shared/lib/print/frame.js ROOT.on). */
export const EDITION_ATTRIBUTE = 'data-pe';

/** True while the print edition is on in `doc` (none on the server). */
export function editionOn(doc) {
	return Boolean(doc && doc.documentElement && doc.documentElement.hasAttribute(EDITION_ATTRIBUTE));
}

/**
 * A hold that starts in `mode`. modeFor(pageMode, on) gives the mode to draw in now: the page's, or while the
 * edition is on (`on`) the one the drawing had. behind(pageMode, on) is true when the edition is off and the
 * drawing is in another mode than the page (a mode another tab chose while the edition held its own): the
 * follower then draws again in the page's mode.
 */
export function createModeHold(mode) {
	let drawnIn = mode;
	return {
		modeFor(pageMode, on) {
			if (!on) drawnIn = pageMode;
			return drawnIn;
		},
		behind(pageMode, on) {
			return !on && drawnIn !== pageMode;
		},
	};
}

/** A commit id Mermaid makes up (gitGraph's getID): the commit's number, a dash, seven random hex digits. */
const AUTO_COMMIT_ID = /^(\d+)-[0-9a-f]{7}$/;

/** A commit's label in a gitGraph drawing, as the browser writes the markup out. */
const COMMIT_LABEL = /<text\b[^>]*\bclass="commit-label"[^>]*>([^<]*)<\/text>/g;

/** The made-up commit ids among a drawing's commit labels, by commit number. */
function autoIdsOf(svg) {
	const ids = new Map();
	for (const [, label] of svg.matchAll(COMMIT_LABEL)) {
		const made = AUTO_COMMIT_ID.exec(label);
		if (made) ids.set(made[1], label);
	}
	return ids;
}

/**
 * The twin's SVG markup with each made-up commit id the screen's drawing (`like`, its markup) shows for the same
 * commit, wherever the twin has it (its label and its classes). A commit the screen does not show, an id of the
 * author's and any other diagram stay as they are; with nothing to go by (`like` empty), so does the twin.
 */
export function sameAutoIds(svg, like) {
	if (!svg || !like) return svg;
	const wanted = autoIdsOf(like);
	const renamed = new Map();
	for (const [commit, id] of autoIdsOf(svg)) {
		if (wanted.has(commit) && wanted.get(commit) !== id) renamed.set(id, wanted.get(commit));
	}
	if (renamed.size === 0) return svg;
	const anyId = new RegExp(`(?<![\\w-])(?:${[...renamed.keys()].join('|')})(?![\\w-])`, 'g');
	return svg.replace(anyId, (id) => renamed.get(id));
}
