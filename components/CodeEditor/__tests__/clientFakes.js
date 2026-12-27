/**
 * clientFakes.js — stand-ins, so a test can render the loaded editor (../CodeEditorClient.jsx) on the
 * server in node (not a test file itself): Node module hooks for what the editor imports from outside
 * its folder and for the print copy's hook (../usePrintRefresh.js), and `seen`, what two of them were
 * handed: `monaco` (the props of Monaco's component, its onMount among them) and `getCode` (the
 * function that reached the hook).
 *
 *     register('./jsxHooks.js', import.meta.url);
 *     register('./clientFakes.js', import.meta.url);   // then DYNAMIC imports of the .jsx files
 *
 * HOW TO CHANGE IT  A new import of the editor from outside its folder: a row in FAKES.
 */

/** What the stand-ins were handed, by name. */
export const seen = {};

const HERE = JSON.stringify(import.meta.url);
const module = (code) => `data:text/javascript,${encodeURIComponent(code)}`;

const FAKES = new Map([
	['@monaco-editor/react', module(`import { seen } from ${HERE};
		export const loader = { config() {}, init() { return Object.assign(new Promise(() => {}), { cancel() {} }); } };
		export default function Editor(props) { seen.monaco = props; return null; }
		export function DiffEditor() { return null; }`)],
	['@docusaurus/useGlobalData', module("export const usePluginData = () => ({ vsPath: '/vs' });")],
	['@docusaurus/theme-common', module("export const useColorMode = () => ({ colorMode: 'light' });")],
	['@docusaurus/router', module("export const useLocation = () => ({ pathname: '/docs/page', search: '', hash: '' });")],
	['@theme/CodeBlock', module('export default function CodeBlock() { return null; }')],
	['./usePrintRefresh.js', module(`import { seen } from ${HERE};
		export const PRINT_EVENT = 'beforeprint';
		export function usePrintRefresh(nodeRef, getCode) { seen.getCode = getCode; }`)],
]);

/** Node module hook: each name of FAKES is its stand-in. */
export async function resolve(specifier, context, nextResolve) {
	if (FAKES.has(specifier)) return { url: FAKES.get(specifier), shortCircuit: true };
	return nextResolve(specifier, context);
}
