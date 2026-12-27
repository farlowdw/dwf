/**
 * b3c-diagram.test.mjs: a second reading of what the edition does with Mermaid's drawings (../forms/mermaid.js), with
 * the cases its own tests leave out: a drawing of a fixed size, the same page put on again and again, a site that has
 * switched one of the two pieces off; and of the drawing of a Gantt chart for the sheet
 * (../../../components/PrintEdition/mermaidTwin.js), with made-up charts. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A case marked `todo` shows a fault as it stands: its reason says what came out on paper. Once the form is mended the
 *   case passes, and the mark goes. drawing() is a drawing as Mermaid writes it: its view box, what it draws (its ink)
 *   and the size its attributes and its style give it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { isChart, thinDates, withTheme, withoutUnseen } from '../../../components/PrintEdition/mermaidTwin.js';
import pictures from '../fit/pictures.js';
import { closeMargins } from '../forms/mermaid.js';
import mermaid from '../forms/mermaid.js';
import { piecesFor, runReady } from '../registry.js';
import { h, pageText } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

/** A diagram's box on the page with a drawing of `box` that draws `ink` ([left, top, width, height] each). */
function drawing(view, box, ink, attributes = {}, natural = null) {
	const svg = h(view.doc, 'svg', { viewBox: box.join(' '), ...attributes });
	if (natural) svg.style.setProperty('max-width', natural);
	svg.getBBox = () => ({ x: ink[0], y: ink[1], width: ink[2], height: ink[3] });
	view.text.appendChild(h(view.doc, 'div', { class: 'docusaurus-mermaid-container' }, svg));
	return svg;
}

const viewBoxOf = (svg) => svg.getAttribute('viewBox').split(' ').map(Number);

test('a drawing of a fixed size keeps its own shape once its white is cut', () => {
	// (before the cure: Mermaid writes a width and a height on it (a radar chart; any diagram with useMaxWidth: false), and only the width goes with the cut view box: the browser takes the shape from the two, so the drawing stands in a box taller than before, white over and under it. The radar chart of /docs/print-lab/diagrams/ went from 663 to 682 px (658 is its shape); with useMaxWidth: false a journey from 416 to 497, a timeline from 356 to 389, a C4 diagram from 328 to 412)
	const view = fakeView();
	const drawings = [
		drawing(view, [0, 0, 700, 700], [18.8, -3, 664.6, 674.3], { width: '700', height: '700' }),
		drawing(view, [95, -61, 995, 534.4], [145, -11.5, 895, 434.9], { width: '995', height: '534.4' }),
	];
	closeMargins(view.contextFor({}));
	for (const svg of drawings) {
		const [, , width, height] = viewBoxOf(svg);
		const [wide, high] = ['width', 'height'].map((side) => Number(svg.getAttribute(side)));
		assert.ok(!high || Math.abs(wide / high - width / height) < 0.01, `a view box of ${width} by ${height} in ${wide} by ${high}`);
	}
});

test('a drawing as wide as Mermaid lets it be keeps its scale, and an attribute that says 100% stays', () => {
	const view = fakeView();
	const journey = drawing(view, [0, -25, 900, 540], [13, -6, 733, 456], { width: '100%', height: '565' }, '900px');
	closeMargins(view.contextFor({}));
	assert.deepEqual(viewBoxOf(journey), [0, -10, 754, 464]);
	assert.equal(journey.style.getPropertyValue('max-width'), '754px');
	assert.equal(journey.getAttribute('width'), '100%');
});

// (Seen with ten kinds of diagram in the closed tab of a set, every tab printed: six kept margins of up to an inch.)
test('a drawing in a tab that is not open is cut like any other where its panel prints, though the panel bears `hidden`', () => {
	const view = fakeView();
	const drawings = ['prints', 'out', null].map((panel) => {
		const svg = drawing(view, [0, 0, 400, 300], [60, 50, 200, 100]);
		const holder = view.text.appendChild(h(view.doc, 'div', { role: 'tabpanel', hidden: '', ...(panel && { 'data-pe-panel': panel }) }));
		holder.appendChild(svg.parentElement);
		return svg;
	});
	assert.equal(closeMargins(view.contextFor({ tabs: 'all' })), 1);
	assert.deepEqual(drawings.map(viewBoxOf), [[52, 46, 216, 108], [0, 0, 400, 300], [0, 0, 400, 300]]);
});

test('an option clicked, and clicked back, cuts the same white once: never a second time', () => {
	const view = fakeView();
	const svg = drawing(view, [0, 0, 400, 300], [60, 50, 200, 100], { width: '100%' }, '400px');
	const before = pageText(view.doc);
	const seen = [];
	for (let n = 0; n < 3; n += 1) {
		const ctx = view.contextFor({});
		assert.equal(closeMargins(ctx), 1);
		seen.push(`${svg.getAttribute('viewBox')} ${svg.style.getPropertyValue('max-width')}`);
		ctx.ledger.restore();
		assert.equal(pageText(view.doc), before, `time ${n + 1}`);
	}
	assert.deepEqual([...new Set(seen)], ['52 46 216 108 216px']);
	// What is left once it is cut is no margin: asked twice in one edition it cuts nothing more.
	const ctx = view.contextFor({});
	assert.deepEqual([closeMargins(ctx), closeMargins(ctx)], [1, 0]);
});

test('a site that switches the rule for pictures off still waits for its diagrams\' second drawings', { todo: 'the wait moved from the diagrams\' form to the rule for pictures: with `forms: { pictures: false }` nothing waits for a diagram or its twin (a print then turns the colours over), no margin is cut and no late drawing is told, and neither piece\'s notes say so; with `forms: { mermaid: false }` a print still waits 11 s for twins nobody shows' }, async () => {
	const lists = { forms: [mermaid], fit: [pictures], furniture: [] };
	for (const [off, waits] of [[null, true], ['pictures', true], ['mermaid', false]]) {
		const config = off ? { forms: { [off]: false } } : {};
		const view = fakeView({ config });
		view.text.appendChild(h(view.doc, 'div', { class: 'docusaurus-mermaid-container' }, h(view.doc, 'svg', {})));
		let ready = false;
		runReady(view.contextFor({}, { idle: true }), piecesFor(config, lists)).then(() => { ready = true; });
		for (let n = 0; n < 5; n += 1) await new Promise((resolve) => { setImmediate(resolve); });
		assert.equal(ready, !waits, `${off || 'nothing'} switched off`);
	}
});

test('a chart is told from other diagrams by its first word alone, whatever stands before it or in its names', () => {
	for (const text of ['gantt\ntitle A', '  gantt\n', '%% made up\n%%{init: {"theme": "forest"}}%%\ngantt\n', '---\ntitle: gantt\n---\n\ngantt\n']) assert.equal(isChart(text), true, JSON.stringify(text));
	for (const text of ['graph TD\n gantt --> B', 'ganttish\n', '%% gantt\nflowchart LR\n A --> B', '---\ntitle: gantt\n---\npie\n "gantt" : 3']) assert.equal(isChart(text), false, JSON.stringify(text));
});

test('a chart\'s own directive comes after the edition\'s, and its front matter stays first', () => {
	const own = '%%{init: {"gantt": {"barHeight": 40}}}%%\ngantt\n';
	const text = withTheme(`---\ntitle: Made up\n---\n${own}`, 'dark', { gantt: { barHeight: 12 } });
	assert.match(text, /^---\ntitle: Made up\n---\n%%\{init: \{"theme":"dark","gantt":\{"barHeight":12\}\}\}%%\n%%\{init: \{"gantt": \{"barHeight": 40\}\}\}%%\ngantt\n$/);
});

test('dates are thinned by the room between them, on each axis for itself, and a chart whose dates have room keeps them all', () => {
	const tick = (at, date) => `<g class="tick" opacity="1" transform="translate(${at},0)"><line y2="-96"></line><text fill="#000" y="3">${date}</text></g>`;
	const axis = (step, dates) => dates.map((date, n) => tick(0.5 + n * step, date)).join('');
	const days = Array.from({ length: 9 }, (_, n) => `2026-01-0${n + 1}`);
	const left = (svg) => Array.from(svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g), ([, date]) => date);
	assert.deepEqual(left(thinDates(axis(70, days))), days, '60 px of a date and 8 between two');
	assert.deepEqual(left(thinDates(axis(40, days))), days.filter((_, n) => n % 2 === 0));
	assert.deepEqual(left(thinDates(axis(25, days))), days.filter((_, n) => n % 3 === 0));
	const both = axis(40, days) + axis(40, days);
	assert.equal(left(thinDates(both)).length, 10, 'an axis above and one below');
	assert.equal((thinDates(both).match(/<line/g) || []).length, 18, 'no line goes');
	assert.equal(thinDates(''), '');
});

test('today\'s line goes where the chart does not show today, and stays where it does', () => {
	const today = (at) => `<g class="today"><line x1="${at}" x2="${at}" y1="25" y2="131"></line></g>`;
	assert.equal(withoutUnseen(today(341000)), '');
	assert.equal(withoutUnseen(today(-20)), '');
	assert.equal(withoutUnseen(today(300)), today(300));
});
