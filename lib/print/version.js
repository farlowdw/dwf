/**
 * version.js: the version of the print engine. It is written into every diagnostic report (the
 * `env` line's `feature` field) and shown as `window.__pe.version`, so a report says which code
 * made it.
 *
 * HOW TO CHANGE IT
 *   Raise the number in the commit that changes what the edition prints or what a report holds.
 *   Nothing compares it: it is there to be read.
 */

/** The engine's version, as a report and `window.__pe.version` show it. */
export const VERSION = '0.2.0';
