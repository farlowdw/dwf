/**
 * stepStage.mjs: one component of the print shell run without a browser, so that a test can press its keys and tell its
 * window of a print (studioStep.test.mjs, previewField.test.mjs, printIcon.test.mjs). No test itself. It is two things in
 * one file, as the code editor's reactHookShim.js is:
 *   - Node module hooks: what the component imports of React, of React's dom and of the router becomes this file; the
 *     engine's pager, for the preview alone, one that lays nothing out (createPager below; all else it exports is its own);
 *     and the two chunks that the icon fetches, for the icon alone: the engine as engineChunk has it, and a step with
 *     nothing in it, or none (stepChunk);
 *   - those modules' parts, for ONE component at a time, and mount() to run it.
 *
 *     register('../../../__tests__/renderHooks.mjs', import.meta.url);   // the .jsx files
 *     register('./studioHooks.mjs', import.meta.url);                    // the stylesheet
 *     register('./stepStage.mjs', import.meta.url);                      // last: it is asked first
 *     const { elementOf, mount } = await import('./stepStage.mjs');
 *     const { default: Studio } = await import('../Studio/Studio.jsx');
 *     const step = mount(Studio, props, (element) => the node that a browser would have made of it, or null);
 *     step.now()               what the component draws now: drawn again wherever a state of it has changed since
 *     step.again(props)        drawn again with other props, or with the same
 *     step.unmount()           taken off the page: the ends of its effects
 *     elementOf(step.now(), 'dialog')     one element of the drawing, by its tag, its class or its component; its `props`
 *                              hold what the reader's hand does: elementOf(...).props.onKeyDown(event)
 *
 * AS REACT HAS IT
 *   A drawing is made whole; then the ends of the effects that are to run again; then the refs; then the effects, those of
 *   the layout first. An effect runs the first time and whenever one of its dependencies is another thing (none given: after
 *   every drawing). A state that is set to what it is changes nothing. A component inside the drawing is not drawn itself:
 *   it stays the element with the props it is given.
 *
 * HOW TO CHANGE IT
 *   Another part of React's that a component here comes to use: added below, in the same shape (one slot for each call, in
 *   the order of the calls). Another module that it imports and that Node cannot load: into OURS, with its parts exported
 *   here. What the preview asks of its pager: createPager(). What the icon fetches: CHUNKS.
 */

import assert from 'node:assert/strict';

/** The modules that become this file. */
const OURS = Object.freeze(['react', 'react/jsx-runtime', 'react-dom', '@docusaurus/router']);

/** A data: address that holds the source of a module. */
const moduleOf = (source) => ({ url: `data:text/javascript,${encodeURIComponent(source)}`, shortCircuit: true });

/** What PrintButton.jsx imports to fetch the engine and the step. */
const CHUNKS = Object.freeze({
	'./loader.js': `export { fetchEngine as load } from ${JSON.stringify(import.meta.url)};`,
	'./Studio/Studio.jsx': `import { stepChunk } from ${JSON.stringify(import.meta.url)};
		if (stepChunk.fails) throw new Error('chunk failed');
		export default function Step() { return null; }`,
});

/** The fetches of a chunk so far. (Each has an address of its own: a module that failed once would fail for good.) */
let fetches = 0;

/** Node module hook: the modules of OURS, the icon's chunks, and the pager as the preview imports it. */
export async function resolve(specifier, context, nextResolve) {
	if (OURS.includes(specifier)) return { url: import.meta.url, shortCircuit: true };
	if (CHUNKS[specifier] && context.parentURL?.endsWith('/PrintButton.jsx')) return moduleOf(`${CHUNKS[specifier]} // ${(fetches += 1)}`);
	const found = await nextResolve(specifier, context);
	if (!specifier.endsWith('/preview/pager.js') || !context.parentURL?.endsWith('/Studio/Preview.jsx')) return found;
	return moduleOf(`export * from ${JSON.stringify(found.url)};\nexport { createPager } from ${JSON.stringify(import.meta.url)};`);
}

// ---------------------------------------------------------------- react/jsx-runtime

export const Fragment = Symbol('fragment');
export const jsx = (type, props, key = null) => ({ type, key, props: props || {} });
export const jsxs = jsx;

// ---------------------------------------------------------------- react

/** The component that is being drawn: { slots, at (the next one), layout and passive (its effects that are due), stale }. */
let drawing = null;

/** What the next call of a hook goes by: made by `make` as the component is drawn first. */
function slot(make) {
	const { slots, at } = drawing;
	if (at === slots.length) slots.push(make());
	drawing.at += 1;
	return slots[at];
}

export const useRef = (first) => slot(() => ({ current: first }));

let ids = 0;
export const useId = () => slot(() => ({ id: `:stage${(ids += 1)}:` })).id;

export function useState(first) {
	const own = drawing;
	const state = slot(() => ({ value: typeof first === 'function' ? first() : first }));
	state.set ??= (next) => {
		const value = typeof next === 'function' ? next(state.value) : next;
		if (Object.is(value, state.value)) return;
		state.value = value;
		own.stale = true;
	};
	return [state.value, state.set];
}

/** An effect is due the first time, and when a dependency is another thing than it was. */
function effectOf(due, run, needs) {
	const effect = slot(() => ({ needs: null, end: null, begun: false }));
	const same = effect.begun && Array.isArray(needs) && needs.every((one, at) => Object.is(one, effect.needs[at]));
	if (same) return;
	Object.assign(effect, { begun: true, needs });
	due.push({ effect, run });
}

export const useLayoutEffect = (run, needs) => effectOf(drawing.layout, run, needs);
export const useEffect = (run, needs) => effectOf(drawing.passive, run, needs);

export default Object.freeze({ Fragment, useEffect, useId, useLayoutEffect, useRef, useState });

// ---------------------------------------------------------------- react-dom, the router

export const createPortal = (children) => children;
export const flushSync = (run) => run();

/** The page the router is at: another object for another page view, as the router gives it. */
let place = Object.freeze({ pathname: '/one/', search: '', hash: '' });
export const useLocation = () => place;
/** The router goes to another address (a test draws the component again after it, as React does for whoever asked). */
export const goTo = (next) => { place = Object.freeze({ ...place, ...next }); };

// ---------------------------------------------------------------- the icon's fetch of the engine and of the step

/** How the fetch of the engine ends: a test puts another function in `load`. (No export here is named load: Node would take it for a hook.) */
export const engineChunk = { load: () => Promise.resolve(null) };
export const fetchEngine = () => engineChunk.load();

/** Whether the fetch of the step fails: a test says so before the press. */
export const stepChunk = { fails: false };

// ---------------------------------------------------------------- the preview's pager

/** Every pager made since the test emptied the list. */
export const pagers = [];

/** A pager with nine sheets up, that notes in `went` which sheet it was asked to show. */
export function createPager(edition, { onChange }) {
	const says = (more) => {
		pager.state = Object.freeze({ mode: 'stack', sheets: 9, exact: true, open: true, scroll: null, ms: 1, size: 'whole', ...pager.state, ...more });
		onChange(pager.state);
		return pager.state;
	};
	const pager = {
		laid: 1,
		went: [],
		state: Object.freeze({ sheet: 1 }),
		keep: () => says(),
		show(sheet) {
			pager.went.push(sheet);
			says({ sheet });
		},
		where: () => null,
		close() {},
	};
	pagers.push(pager);
	return pager;
}

// ---------------------------------------------------------------- a component on the stage

/** The elements of a drawing, from the outside in: { type, key, props }. */
function elementsOf(drawn) {
	if (Array.isArray(drawn)) return drawn.flatMap(elementsOf);
	return drawn && drawn.props ? [drawn, ...elementsOf(drawn.props.children)] : [];
}

/** The elements of a drawing of one kind: a tag ('dialog'), a class with its dot ('.pe-print-btn') or a component. */
function allOf(drawn, kind) {
	const named = typeof kind === 'string' && kind.startsWith('.') ? kind.slice(1) : null;
	return elementsOf(drawn).filter(({ type, props }) => (named ? (props.className || '').split(' ').includes(named) : type === kind));
}

/** The one element of that kind: there must be one. */
export function elementOf(drawn, kind) {
	const found = allOf(drawn, kind);
	assert.equal(found.length, 1, `one is drawn: ${typeof kind === 'string' ? kind : kind.name}`);
	return found[0];
}

/** A component that is drawn over and over without coming to rest is stopped here. */
const DRAWINGS = 25;

/**
 * A component put on the page, its effects run. `nodeOf(element)` gives the node of an element that has a ref, or null
 * for one that no test needs. What an effect throws is thrown here, as React lets it through to whoever drew the component.
 */
export function mount(component, props, nodeOf = () => null) {
	const own = { slots: [], at: 0, layout: [], passive: [], stale: false };
	const refs = new Set();
	const effects = new Set();
	let given = props;
	let drawn = null;
	let gone = false;
	const draw = () => {
		for (let round = 0; round < DRAWINGS; round += 1) {
			Object.assign(own, { at: 0, stale: false });
			drawing = own;
			try {
				drawn = component(given);
			} finally {
				drawing = null;
			}
			const due = [...own.layout.splice(0), ...own.passive.splice(0)];
			for (const { effect } of due) if (effect.end) effect.end();
			for (const element of elementsOf(drawn)) {
				const { ref } = element.props;
				if (typeof element.type !== 'string' || !ref || ref.current) continue;
				ref.current = nodeOf(element);
				refs.add(ref);
			}
			for (const { effect, run } of due) {
				const end = run();
				effect.end = typeof end === 'function' ? end : null;
				effects.add(effect);
			}
			if (!own.stale) return drawn;
		}
		throw new Error('the component is drawn again and again, and never comes to rest');
	};
	draw();
	return {
		now: () => (own.stale && !gone ? draw() : drawn),
		again(next = {}) {
			given = { ...given, ...next };
			return draw();
		},
		unmount() {
			if (gone) return;
			gone = true;
			for (const effect of effects) if (effect.end) effect.end();
			for (const ref of refs) ref.current = null;
		},
	};
}
