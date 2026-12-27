/**
 * client.js — the print plugin's client module (index.js > getClientModules): it tells the print shell's
 * loader (shared/components/PrintEdition/loader.js) about every page view, so the engine is told the new
 * page, or that no page to print is shown, and a pending idle fetch of the engine is dropped when the
 * reader leaves the printable page before it ran. The loader holds the rules; this file is the hook.
 *
 * Docusaurus evaluates a client module on the server too: nothing here runs before a route update, which
 * only the browser has.
 *
 * HOW TO CHANGE IT  What a page view does: routeChanged() in loader.js. After an edit here, restart
 * `npm start`.
 */

import { routeChanged } from '../../components/PrintEdition/loader.js';

/** Docusaurus calls this after every route update has rendered, the first page view and hash changes included. */
export function onRouteDidUpdate() {
	routeChanged();
}
