/**
 * printCopyClient.test.js — the loaded editor (../CodeEditorClient.jsx) and its print copy
 * (../PrintCopy.jsx), rendered on the server with stand-ins for Monaco and the site (clientFakes.js):
 * the function that reaches the copy's hook reads the text that is on the surface NOW, and gives null
 * while there is no surface (the copy then keeps its text). Without it every printout has the code the
 * editor opened on. Run with `npm run test:shared`.
 * To change it: another thing the loaded editor hands its copy gets a test here; what the hook does
 * with the function is printRefresh.test.js's.
 */

import { register } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';

register('./jsxHooks.js', import.meta.url);
register('./clientFakes.js', import.meta.url);

const { seen } = await import('./clientFakes.js');
const { createElement } = await import('react');
const { renderToStaticMarkup } = await import('react-dom/server');
const { normalizeEditorProps } = await import('../props.js');
const { default: CodeEditorClient } = await import('../CodeEditorClient.jsx');

/** Something that gives more of itself, whatever is asked of it: the parts of Monaco this test does not look at. */
const anything = new Proxy(function more() {}, {
	get(target, name) {
		if (name === 'then') return undefined;
		if (name === Symbol.toPrimitive) return () => 0;
		return name === Symbol.iterator ? [][Symbol.iterator].bind([]) : anything;
	},
	apply: () => anything,
});
const withTheRest = (own) => new Proxy(own, { get: (target, name) => (name in target || name === 'then' ? target[name] : anything) });

test('the print copy is handed the function that reads the text on the surface now, and null while there is no surface', () => {
	const names = ['document', 'getComputedStyle'];
	const own = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
	globalThis.document = { documentElement: {} };
	globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
	try {
		renderToStaticMarkup(createElement(CodeEditorClient, { settings: normalizeEditorProps({ initialCode: 'as it opened' }) }));
		assert.equal(seen.getCode(), null);
		let text = 'as it opened';
		const model = withTheRest({ getValue: () => text });
		seen.monaco.onMount(withTheRest({ getModel: () => model }), anything);
		assert.equal(seen.getCode(), 'as it opened');
		text = 'as the reader left it';
		assert.equal(seen.getCode(), 'as the reader left it');
	} finally {
		names.forEach((name, at) => (own[at] ? Object.defineProperty(globalThis, name, own[at]) : delete globalThis[name]));
	}
});
