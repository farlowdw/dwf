/**
 * src/print/words.js: this site's own texts for the print edition.
 *
 * Every text has a default in shared/lib/print/defaultWords.js, the same on every site. A text written here
 * replaces the default on this site only. With nothing here, the site shows the defaults.
 *
 * HOW TO CHANGE IT
 *   Copy a line from shared/lib/print/defaultWords.js into the object below and change its text. Keep the key,
 *   and keep each {slot} the text uses. A key with { one, other } needs both forms. The build stops and names
 *   the key when a key is unknown or a text has the wrong shape. Restart `npm start` after a change: the config
 *   reads this file once.
 *   To change a text on every site, change it in shared/lib/print/defaultWords.js (see shared/README.md).
 *
 *   module.exports = {
 *     button: 'Print this page',
 *   };
 */
module.exports = {};
