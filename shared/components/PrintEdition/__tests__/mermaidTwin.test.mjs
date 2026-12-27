/**
 * mermaidTwin.test.mjs: the drawing code of the Mermaid follower (../mermaidTwin.js), with no browser:
 *   - the theme goes into an init directive, after a front matter; a front matter that names a theme of its
 *     own keeps it;
 *   - every id of a drawing becomes its own, and every reference with it (in a tag's attributes and in the
 *     drawing's style rules), while the text of a label and colours in the style stay as they were;
 *   - drawTwin draws through the Mermaid it is handed, with an id of its own each time, and takes away the
 *     error drawing Mermaid leaves when a diagram cannot be drawn;
 *   - a Gantt chart is drawn as wide as the column, in both modes, its second drawing marked, its axes keep only as
 *     many dates as have room beside each other, and a line for today outside of it goes.
 * The follower itself (when it draws, the twin's markup) is proved in a built site, in a browser.
 *
 * HOW TO CHANGE IT
 *   A new kind of reference to an id in Mermaid's output: a case in the ownIds test and in ownIds(). Run with
 *   `npm run test:shared`, or on its own with `node --test shared/components/PrintEdition/__tests__/mermaidTwin.test.mjs`.
 */

import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

register('../../../__tests__/renderHooks.mjs', import.meta.url);

const { drawTwin, isChart, OWN_MODE, ownIds, thinDates, withoutUnseen, withTheme } = await import('../mermaidTwin.js');

test('the theme goes into an init directive before the text, or after its front matter', () => {
	assert.equal(withTheme('graph TD\n  A-->B', 'dark'), '%%{init: {"theme":"dark"}}%%\ngraph TD\n  A-->B');
	const front = '---\ntitle: Flow\n---\ngraph TD\n  A-->B';
	assert.equal(withTheme(front, 'default'), '---\ntitle: Flow\n---\n%%{init: {"theme":"default"}}%%\ngraph TD\n  A-->B');
});

test('a front matter that names a theme of its own keeps it, in both modes', () => {
	const own = '---\nconfig:\n  theme: forest\n---\ngraph TD\n  A-->B';
	assert.equal(withTheme(own, 'dark'), own);
});

test('settings of Mermaid\'s go into the same directive as the theme; with neither there is none', () => {
	const width = { gantt: { useWidth: 640 } };
	assert.equal(withTheme('gantt\n  title T', 'dark', width), '%%{init: {"theme":"dark","gantt":{"useWidth":640}}}%%\ngantt\n  title T');
	assert.equal(withTheme('gantt\n  title T', null, width), '%%{init: {"gantt":{"useWidth":640}}}%%\ngantt\n  title T', 'no theme: the one Mermaid is set to');
	assert.equal(withTheme('---\nconfig:\n  theme: forest\n---\ngantt', 'dark', width), '---\nconfig:\n  theme: forest\n---\n%%{init: {"gantt":{"useWidth":640}}}%%\ngantt', 'the author\'s theme, and the width');
	assert.equal(withTheme('gantt', null), 'gantt');
});

test('a chart is known by its first word, after a front matter, directives and comments', () => {
	const charts = ['gantt', '\n  gantt\n  title T', '---\ntitle: T\n---\ngantt\n', '%% a comment\n%%{init: {"gantt": {"barHeight": 30}}}%%\ngantt\n'];
	const others = ['graph TD\n  gantt --> b', '%% gantt\nsequenceDiagram', '%%{init: {"gantt": {}}}%%\npie', 'gantts'];
	assert.deepEqual([...charts, ...others].map(isChart), [...charts.map(() => true), ...others.map(() => false)]);
});

/** An axis as Mermaid writes it out: a line and a date every `step` px from `from`. */
function axis(dates, from, step) {
	const ticks = dates.map((date, n) => `<g class="tick" opacity="1" transform="translate(${from + n * step},0)"><line stroke="currentColor" y2="-98"></line><text fill="#000" y="3" dy="1em" stroke="none" font-size="10" style="text-anchor: middle;">${date}</text></g>`);
	return `<g class="grid" transform="translate(75, 122)" fill="none"><path class="domain" stroke="currentColor" d="M0.5,-98"></path>${ticks.join('')}</g>`;
}

/** The dates a drawing shows, and how many lines its axes have. */
function datesOf(svg) {
	return { dates: [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(([, date]) => date), lines: svg.match(/<line /g).length };
}

test('an axis keeps as many dates as have room: all, every second, or every third, always the first; every line stays', () => {
	const days = ['2026-01-01', '2026-01-03', '2026-01-05', '2026-01-07', '2026-01-09'];
	assert.deepEqual(datesOf(thinDates(axis(days, 0, 70))), { dates: days, lines: 5 }, 'ten letters and the room beside them take 68');
	assert.deepEqual(datesOf(thinDates(axis(days, 0, 54.4))), { dates: [days[0], days[2], days[4]], lines: 5 });
	assert.deepEqual(datesOf(thinDates(axis(days, 0, 25))), { dates: [days[0], days[3]], lines: 5 });
	assert.deepEqual(datesOf(thinDates(axis(['Jan', 'Feb', 'Mar'], 0, 30))).dates, ['Jan', 'Feb', 'Mar'], 'short dates take less');
	const both = `${axis(days, 12.5, 54.4)}<g class="section"><text x="10">2026-01-03</text></g>${axis(days, 12.5, 54.4)}`;
	assert.deepEqual(datesOf(thinDates(both)).dates, [days[0], days[2], days[4], '2026-01-03', days[0], days[2], days[4]], 'a second axis is thinned as the first; other words stay');
	assert.equal(thinDates('<svg><text>a</text></svg>'), '<svg><text>a</text></svg>');
});

test('every id becomes the drawing\'s own, and every reference to it in tags and style rules follows', () => {
	const svg = [
		'<svg id="pe-mermaid-3" aria-labelledby="chart-title-x chart-desc-x" aria-roledescription="flowchart-v2">',
		'<style>#pe-mermaid-3{fill:#ccc;}#pe-mermaid-3 #arrowhead path{fill:#333;}#pe-mermaid-3 .x{stroke:url(#grad);}</style>',
		'<title id="chart-title-x">T</title><desc id="chart-desc-x">D</desc>',
		'<defs><marker id="arrowhead"><path d="M0,0"></path></marker><linearGradient id="grad"></linearGradient></defs>',
		'<path marker-end="url(#arrowhead)" style="fill:url(&quot;#grad&quot;)"></path>',
		'<use href="#arrowhead" xlink:href="#arrowhead"></use>',
		'<g id="pe-mermaid-3-already"></g>',
		'<foreignObject><span class="nodeLabel">see id="arrowhead" and url(#arrowhead) here</span></foreignObject>',
		'</svg>',
	].join('');
	const out = ownIds(svg, 'pe-mermaid-3');
	assert.match(out, /^<svg id="pe-mermaid-3" aria-labelledby="pe-mermaid-3-chart-title-x pe-mermaid-3-chart-desc-x"/);
	assert.match(out, /<title id="pe-mermaid-3-chart-title-x">/);
	assert.match(out, /<marker id="pe-mermaid-3-arrowhead">/);
	assert.match(out, /<linearGradient id="pe-mermaid-3-grad">/);
	assert.match(out, /marker-end="url\(#pe-mermaid-3-arrowhead\)"/);
	assert.match(out, /style="fill:url\(&quot;#pe-mermaid-3-grad&quot;\)"/);
	assert.match(out, /<use href="#pe-mermaid-3-arrowhead" xlink:href="#pe-mermaid-3-arrowhead">/);
	assert.match(out, /#pe-mermaid-3 #pe-mermaid-3-arrowhead path\{fill:#333;\}/, 'a selector follows; a colour stays');
	assert.match(out, /stroke:url\(#pe-mermaid-3-grad\)/);
	assert.match(out, /#pe-mermaid-3\{fill:#ccc;\}/, 'the root id is the drawing\'s own already');
	assert.match(out, /<g id="pe-mermaid-3-already">/);
	assert.match(out, /see id="arrowhead" and url\(#arrowhead\) here/, 'a label\'s text is text');
	const ids = [...out.matchAll(/<[^<>]*?\sid="([^"]+)"/g)].map(([, id]) => id);
	assert.ok(ids.every((id) => id === 'pe-mermaid-3' || id.startsWith('pe-mermaid-3-')), ids.join(' '));
});

test('a drawing with no other ids comes back as it was', () => {
	const svg = '<svg id="pe-mermaid-1"><style>#pe-mermaid-1{fill:#fff;}</style><g></g></svg>';
	assert.equal(ownIds(svg, 'pe-mermaid-1'), svg);
});

test('drawTwin draws with the theme in a directive and an id of its own each time, never through initialize', async () => {
	const asked = [];
	const mermaid = {
		initialize: () => asked.push('initialize'),
		render: async (id, text) => {
			asked.push({ id, text });
			return { svg: `<svg id="${id}"><marker id="arrowhead"></marker><path marker-end="url(#arrowhead)"></path></svg>` };
		},
	};
	const loadMermaid = async () => mermaid;
	const first = await drawTwin({ loadMermaid, text: 'graph TD\n  A-->B', themeName: 'dark' });
	const second = await drawTwin({ loadMermaid, text: 'graph TD\n  A-->B', themeName: 'default' });
	assert.equal(asked.includes('initialize'), false);
	assert.notEqual(asked[0].id, asked[1].id);
	assert.match(asked[0].id, /^pe-mermaid-\d+$/);
	assert.equal(asked[0].text, '%%{init: {"theme":"dark"}}%%\ngraph TD\n  A-->B');
	assert.equal(asked[1].text, '%%{init: {"theme":"default"}}%%\ngraph TD\n  A-->B');
	assert.equal(first, `<svg id="${asked[0].id}"><marker id="${asked[0].id}-arrowhead"></marker><path marker-end="url(#${asked[0].id}-arrowhead)"></path></svg>`);
	assert.ok(second.includes(`${asked[1].id}-arrowhead`));
});

test('a chart is drawn twice, as wide as the column: in the mode the page is not in, and, marked, in the page\'s own', async () => {
	const asked = [];
	const days = ['2026-01-01', '2026-01-03', '2026-01-05'];
	const loadMermaid = async () => ({
		render: async (id, text) => {
			asked.push(JSON.parse(/^%%\{init: (.*)\}%%$/.exec(text.split('\n')[0])[1]));
			return { svg: `<svg id="${id}" viewBox="0 0 692 156">${axis(days, 0, 54)}<g class="today"><line x1="343679" x2="343679" y1="41" y2="115" class="today"></line></g><text>T</text></svg>` };
		},
	});
	const twin = await drawTwin({ loadMermaid, text: 'gantt\n  title T', themeName: 'dark' });
	assert.deepEqual(asked.map(({ theme }) => theme), ['dark', undefined]);
	for (const { gantt } of asked) {
		// (what a chart draws ends half its right padding, 37.5, before its width)
		assert.ok(gantt.useWidth - 37.5 <= 663 && gantt.useWidth - 37.5 > 641, 'the column of a Letter sheet, near enough that of A4');
		assert.ok(gantt.fontSize * 0.75 * (641 / 663) >= 6.5 && gantt.sectionFontSize >= gantt.fontSize, 'words a reader can read, on either paper');
		assert.ok(gantt.barHeight + gantt.barGap <= 14, 'no taller than the wide chart was once it was shrunk');
	}
	const drawings = twin.match(/<svg [^>]*>/g);
	assert.equal(drawings.length, 2);
	assert.deepEqual(drawings.map((drawing) => drawing.includes(` ${OWN_MODE}=""`)), [false, true]);
	assert.notEqual(...drawings.map((drawing) => /id="([^"]+)"/.exec(drawing)[1]));
	assert.deepEqual(datesOf(twin).dates, [days[0], days[2], 'T', days[0], days[2], 'T']);
	assert.equal(twin.includes('class="today"'), false, 'a line for today that lies outside the chart is no part of it');
	assert.match(readFileSync(new URL('../../../lib/print/forms/mermaid.js', import.meta.url), 'utf8'), new RegExp(`'${OWN_MODE}'`), 'the form knows the mark by the same name');
	await drawTwin({ loadMermaid, text: 'gantt\n  topAxis\n  title T', themeName: 'dark' });
	assert.deepEqual(asked.map(({ gantt }) => gantt.titleTopMargin), [41, 41, 32, 32], 'dates over the chart stand where the title would');
});

test('a chart keeps its line for today where it shows today, and only names that say something', () => {
	const line = (at) => `<g class="today"><line x1="${at}" x2="${at}" y1="41" y2="115" class="today" style="stroke-width:5px"></line></g>`;
	assert.equal(withoutUnseen(`<svg>${line(300.5)}<text>T</text></svg>`), `<svg>${line(300.5)}<text>T</text></svg>`);
	for (const far of [343679, 693, -0.5, -20000]) assert.equal(withoutUnseen(`<svg>${line(far)}<text>T</text></svg>`), '<svg><text>T</text></svg>');
	const name = (words) => `<text dy="0em" x="10" y="98" class="sectionTitle sectionTitle0"><tspan alignment-baseline="central" x="10">${words}</tspan></text>`;
	assert.equal(withoutUnseen(`<g>${name('')}${name('A section')}</g>`), `<g>${name('A section')}</g>`);
});

test('a diagram Mermaid cannot draw rejects, and the error drawing it leaves is taken away', async () => {
	const removed = [];
	globalThis.document = { querySelector: (selector) => ({ remove: () => removed.push(selector) }) };
	try {
		const loadMermaid = async () => ({ render: async () => { throw new Error('Parse error'); } });
		await assert.rejects(drawTwin({ loadMermaid, text: 'graph ??', themeName: 'dark' }), /Parse error/);
		assert.equal(removed.length, 1);
		assert.match(removed[0], /^#dpe-mermaid-\d+$/);
	} finally {
		delete globalThis.document;
	}
});
