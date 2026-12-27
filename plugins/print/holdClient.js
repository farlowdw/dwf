/**
 * holdClient.js: the print plugin's first client module, named in getClientModules (index.js) before
 * client.js while the option holdWidthListeners is on, which is the default. It installs the hold of the
 * page's window-size listeners (shared/lib/print/hold.js) the moment the page's main bundle runs, before
 * React draws the page, so a component's width query cannot redraw it for the sheet's width while the
 * browser prints. It runs on every page of the site, printable or not: Chrome narrows any page it prints.
 *
 * Docusaurus evaluates a client module on the server too: there is no window there, and nothing happens.
 *
 * HOW TO CHANGE IT  What the hold does: shared/lib/print/hold.js. A site without it:
 * printPlugin({ holdWidthListeners: false }), which leaves this module out of the bundle. After an edit
 * here, restart `npm start`.
 */

import { holdWidthListeners } from '../../lib/print/hold.js';

if (typeof window !== 'undefined') holdWidthListeners(window);
