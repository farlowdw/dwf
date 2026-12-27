/**
 * scripts/lib/print/pdfsCheck.mjs: the two checks a ready-made PDF passes before it is kept in the build.
 *
 * The word check reads what a reader of the PDF can see or follow (every sheet's text as pdfjs lays it out, the
 * outline's titles, the document's title, every link's address) against the machine's word list, through
 * check-public.mjs's own code: the same list, the same entries (a word with an allow line is left out, as it is
 * for built files), the same matching (a hit inside a longer word is none; an entry with parts is found over a
 * line break too). check-public reads every built file, but a PDF's text is compressed and drawn as glyphs, so it
 * cannot find a word in one.
 *
 * The address check finds the local server's address in the PDF: a link the page kept pointing at this machine,
 * or text the page took from its own location, would reach every reader.
 *
 * Nothing here prints a word of the list: a hit is its line in the list, and a path that holds a word is shown
 * hidden, as check-public shows it.
 *
 * HOW TO CHANGE IT
 *   What of a PDF is read: pdfText (and readPdf's words choice in proofPdf.mjs). How a word is matched: never
 *   here, always check-public.mjs.
 */

import { Refusal, bundleWordEntries, loadWordEntries, noteBundleWords, shownPath } from '../../check-public.mjs';
import { EXIT, ScriptError } from '../exitCodes.mjs';

/**
 * The word list as the scan reads it: { entries, scanned }, or null when it is missing and that is allowed. A list
 * that cannot be read is a refusal, before anything is printed.
 */
export function loadWords(words) {
  try {
    const entries = loadWordEntries(words);
    return entries === null ? null : { entries, scanned: bundleWordEntries(entries) };
  } catch (error) {
    if (error instanceof Refusal) throw new ScriptError(`The word check cannot run: ${error.message} Nothing was printed.`, EXIT.REFUSED);
    throw error;
  }
}

/** What a reader of a PDF read with words can see or follow: each sheet, the outline, the title, the links. */
export function pdfText(read) {
  return [
    ...read.pages.map((sheet) => sheet.text),
    ...read.outline.map((item) => item.title),
    read.title ?? '',
    ...read.pages.flatMap((sheet) => sheet.links),
  ].join('\n');
}

/** The lines of the word list a text holds, as check-public names them ("word list line 3"), each once. */
export function wordHits(words, where, text) {
  if (words === null) return [];
  const findings = [];
  noteBundleWords(where, text, words.scanned, findings);
  return [...new Set(findings.map((finding) => finding.check))];
}

/** A path as it may be printed: hidden when it holds a listed word. */
export function shown(words, where) {
  return words === null ? where : shownPath(where, words.entries);
}

/**
 * An error's message as it may be printed: replaced when it holds a listed word. Chrome's messages can name the
 * address, so the page's path.
 */
export function shownMessage(words, message) {
  return shown(words, message) === message ? message : 'the message holds a listed word, so it is not printed';
}

/** How often a read PDF names the local server: { links, sheets }, both 0 when it never does. */
export function localTraces(read, origin) {
  const { host } = new URL(origin);
  return {
    links: read.pages.flatMap((sheet) => sheet.links).filter((url) => url.includes(host)).length,
    sheets: read.pages.filter((sheet) => sheet.text.includes(host)).length,
  };
}
