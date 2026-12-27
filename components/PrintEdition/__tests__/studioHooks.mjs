/**
 * studioHooks.mjs — Node module hooks for the options step's render test (studioRows.test.mjs). With the hub's
 * render hooks registered first (__tests__/renderHooks.mjs compiles the .jsx files), these let Studio.jsx itself
 * be imported, so that its head can be rendered on the server: its stylesheet, a CSS module that only webpack
 * loads, becomes an empty module, and @docusaurus/router a stand-in whose useLocation() names one page. The
 * dialog as a whole is client-only (a portal into document.body) and is proven in a browser. Test-only:
 *
 *     register('../../../__tests__/renderHooks.mjs', import.meta.url);
 *     register('./studioHooks.mjs', import.meta.url);   // then DYNAMIC imports of Studio.jsx
 *
 * HOW TO CHANGE IT
 *   Another module Studio.jsx comes to import that Node cannot load: a stand-in in STAND_INS, or a branch in
 *   resolve() for a kind of file.
 */

/** The modules Node cannot load here, each as the source of a small module in its place. */
const STAND_INS = Object.freeze({
	'@docusaurus/router': "export function useLocation() { return { pathname: '/docs/lab/text', search: '', hash: '' }; }",
});

/** What a stylesheet becomes: a module with nothing in it. */
const NO_STYLES = 'export default {};';

/** A data: address that holds the source of a module. */
const moduleOf = (source) => `data:text/javascript,${encodeURIComponent(source)}`;

export async function resolve(specifier, context, nextResolve) {
	if (STAND_INS[specifier] !== undefined) return { url: moduleOf(STAND_INS[specifier]), shortCircuit: true };
	if (specifier.endsWith('.css')) return { url: moduleOf(NO_STYLES), shortCircuit: true };
	return nextResolve(specifier, context);
}
