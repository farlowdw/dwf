/**
 * mermaidHold.test.mjs: how the theme's own drawing of a diagram and its twin are kept in step (../mermaidHold.js),
 * with no browser:
 *   - with the edition off, the drawing follows the page's mode;
 *   - while the edition is on, the drawing keeps the mode it had, through the edition's switch to its tone and
 *     its switch back, so the diagram is not drawn again for either;
 *   - when the edition has gone and the page is in another mode than the drawing (another tab chose one
 *     meanwhile), the hold says the drawing is behind, and the next answer follows the page;
 *   - the edition is on exactly while <html data-pe> is set, and never on the server;
 *   - the twin of a gitGraph shows the commit ids Mermaid made up for the drawing on screen, commit by commit,
 *     in its labels and classes; an author's id, a commit the screen does not show and other diagrams stay.
 * The follower itself (shared/plugins/print/theme/Mermaid) is proved in a built site, in a browser.
 *
 * HOW TO CHANGE IT
 *   A new reason to keep or follow the mode: a case here and in mermaidHold.js. Run with `npm run test:shared`,
 *   or on its own with `node --test shared/components/PrintEdition/__tests__/mermaidHold.test.mjs`.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EDITION_ATTRIBUTE, createModeHold, editionOn, sameAutoIds } from '../mermaidHold.js';

test('with the edition off, the drawing follows the page\'s mode', () => {
	const hold = createModeHold('dark');
	assert.equal(hold.modeFor('dark', false), 'dark');
	assert.equal(hold.modeFor('light', false), 'light');
	assert.equal(hold.behind('light', false), false);
});

test('while the edition is on, the drawing keeps its mode through the switch and the switch back', () => {
	const hold = createModeHold('dark');
	assert.equal(hold.modeFor('dark', false), 'dark');
	// enter: <html data-pe> is set, then the edition switches the page to its tone
	assert.equal(hold.modeFor('dark', true), 'dark');
	assert.equal(hold.modeFor('light', true), 'dark', 'the edition\'s switch draws nothing again');
	// exit: the switch back comes while <html data-pe> is still set, then the mark goes
	assert.equal(hold.modeFor('dark', true), 'dark');
	assert.equal(hold.behind('dark', false), false, 'the same mode as before: nothing to draw');
	assert.equal(hold.modeFor('dark', false), 'dark');
});

test('a mode another tab chose while the edition was on is followed once the edition has gone', () => {
	const hold = createModeHold('dark');
	hold.modeFor('dark', false);
	assert.equal(hold.modeFor('light', true), 'dark');
	assert.equal(hold.behind('light', true), false, 'never behind while the edition is on');
	assert.equal(hold.behind('light', false), true);
	assert.equal(hold.modeFor('light', false), 'light');
	assert.equal(hold.behind('light', false), false);
});

test('the edition is on exactly while <html data-pe> is set, and never without a document', () => {
	const marks = new Set();
	const doc = { documentElement: { hasAttribute: (name) => marks.has(name) } };
	assert.equal(editionOn(doc), false);
	marks.add(EDITION_ATTRIBUTE);
	assert.equal(editionOn(doc), true);
	assert.equal(EDITION_ATTRIBUTE, 'data-pe');
	assert.equal(editionOn(null), false);
	assert.equal(editionOn(undefined), false);
});

/** A gitGraph drawing as Mermaid writes it: a bullet and a label per commit, by commit number. */
function gitGraph(ids) {
	const commits = ids.map((id) => `<circle class="commit ${id} commit0"></circle>`).join('');
	const labels = ids.map((id) => `<g><rect class="commit-label-bkg"></rect><text x="1" y="2" class="commit-label">${id}</text></g>`).join('');
	return `<svg id="pe-mermaid-4" aria-roledescription="gitGraph"><g class="commit-bullets">${commits}</g><g class="commit-labels">${labels}</g></svg>`;
}

test('the twin of a gitGraph shows the commit ids made up for the drawing on screen, in its labels and classes', () => {
	const screen = gitGraph(['0-1a2b3c4', '1-5d6e7f8', 'release', '3-0f0f0f0']);
	const twin = gitGraph(['0-aaaaaaa', '1-bbbbbbb', 'release', '3-ccccccc']);
	assert.equal(sameAutoIds(twin, screen), screen);
});

test('an author\'s id, a commit the screen does not show, other diagrams and an empty drawing stay as they are', () => {
	const twin = gitGraph(['0-aaaaaaa', '1-bbbbbbb', '2-ccccccc']);
	const fewer = sameAutoIds(twin, gitGraph(['0-1a2b3c4', 'mine']));
	assert.equal(fewer, gitGraph(['0-1a2b3c4', '1-bbbbbbb', '2-ccccccc']), 'commit 1 is the author\'s on screen; commit 2 is not shown there');
	const flow = '<svg aria-roledescription="flowchart-v2"><text class="nodeLabel">0-aaaaaaa</text></svg>';
	assert.equal(sameAutoIds(flow, gitGraph(['0-1a2b3c4'])), flow, 'only a commit label counts');
	assert.equal(sameAutoIds(twin, null), twin);
	assert.equal(sameAutoIds(twin, ''), twin);
	assert.equal(sameAutoIds(null, twin), null);
	const longer = gitGraph(['0-aaaaaaa']).replace('commit0', 'x0-aaaaaaa0');
	assert.equal(sameAutoIds(longer, gitGraph(['0-1a2b3c4'])).includes('x0-aaaaaaa0'), true, 'part of a longer word stays');
});
