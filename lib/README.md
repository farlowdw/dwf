<!--
lib/README.md: what the lib/ folder is for, and how a site reaches a library in it.
How to change it: a library that moves in gets a line under "What is here", in the commit that brings it.
A library a site must wire by hand gets its own section after that list, as pageReload has.
-->

# lib

Plain JavaScript that runs in the browser and is no component: code a site's client module imports. It has
no stub. A client module under the site's `src/clientModules` imports the library by its path under
`shared/`, and stays the site's own file.

## What is here

- `pageReload/`: reloads an open tab after a deploy, at a safe moment. `decide.js` holds the rules and
  timings, `reloader.js` the browser side. It reads the id `plugins/build-id` writes.
- `print/`: the print engine. It lays an article page out for paper, counts the sheets and puts the page
  back as it was. Plain ES modules, no React; the print plugin's client module starts it. The section
  "print" below is its maintainer's guide.

## pageReload: reload an open tab after a deploy

A tab left open keeps running the build it loaded. Every production build gets a fresh id, in each page
(`<meta name="site-build-id">`) and in `/build-id.json`. When the tab becomes visible or gets focus, at
most every ten minutes, or at once when a chunk of its old build fails to load, it asks for
`/build-id.json`. A different id reloads the page, but never while a text field has focus, a dialog is
open, a request to the site's own `/api/` or to one of its functions runs (a save, a code run), the
page is hidden, or the site says text is unsaved. Nor while the print edition is on (`html[data-pe]`, which
`shared/lib/print` sets from the options step's enter to its close, and around a bare Ctrl/Cmd+P).

A site takes it in three places:

1. `docusaurus.config.js`: `buildIdPlugin()` from `shared/wiring/index.cjs` in `plugins`, and the client
   module's path in `clientModules`.
2. A client module of the site, which stays the site's own file:

   ```js
   // src/clientModules/buildIdReload.js
   import ExecutionEnvironment from '@docusaurus/ExecutionEnvironment';
   import { startReloader } from '../../shared/lib/pageReload/reloader.js';
   import { hasUnsavedWork } from '../components/CodeEditor/unsavedWork.js';

   if (ExecutionEnvironment.canUseDOM) startReloader({ win: window, doc: document, hasUnsavedWork });
   ```

3. The host serves `/build-id.json` with `Cache-Control: no-cache`, or a cached copy hides a deploy. On
   Netlify that is a `[[headers]]` block for `/build-id.json` in `netlify.toml`.

`hasUnsavedWork` is the site's own check: a function that answers true while an editor holds text that is
not saved. A site with the code editor passes that editor's registry, through its stub, as above. A site
with editors of its own passes their registry. A site with nothing to lose leaves the option out.

Without the option nothing is ever held for unsaved text, and no error says so: a dropped argument, or a
second copy of the registry, builds and passes this folder's tests, and a reload then takes typed text
with it. So a site with an editor keeps a test of its own that runs its client module, registers unsaved
text the way its editor does and sees the reload wait.

Under `npm start` the plugin writes no id, so nothing reloads there. A page behind a login wall that
answers `/build-id.json` with its login page reads as "unknown" and never reloads.

The meta's name and the session key (`site:chunkReloadAt`, the time of the last reload after a failed
chunk) are the same on every site. A tab loaded before a change to either still reloads: it reads the old
meta in its own page and asks the same `/build-id.json`. What it stored under an old key is not read
again and goes when the tab closes.

## print: the engine behind the print icon

`lib/print/` changes an article page for paper (`enter`), counts the sheets (`count`), has the browser
print, and puts the page back to the letter (`exit`). It is plain ES modules with relative imports only: no
React, no package. The texts a reader sees are in `defaultWords.js` alone, the same on every site; a site replaces
one in its own `src/print/words.js`. A name that belongs to Docusaurus or to a library is in `selectors.js` alone.
Every file's header says what the file is for and how to change it.

### How it is put together

| File | What it holds |
|---|---|
| `index.js` | what a site's code calls (`boot`, `setPage`, `getEdition`, `installPrintListeners`) and the console handle `window.__pe` |
| `lifecycle.js` | one page's edition: `ready`, `prepared`, `enter`, `apply`, `faces`, `count`, `changed`, `print`, `exit`, and the browser's own print events |
| `frame.js` | the marks on `<html>` and around the article that the stylesheet hangs on |
| `ledger.js` | the change log: every change to the page is made through it, and `exit` is the log undone |
| `context.js` | `ctx`, what every piece is handed, with `ctx.safe()` |
| `registry.js` | the lists of pieces and the two runs over them: `ready()` at idle, `apply()` inside `enter`; and the waits for what `ready()` makes: before the edition is put on, for what a choice asks for, for what comes later still |
| `faces.js`, `pictures.js` | what is on its way when the sheets are counted: the faces of the print type, and the pictures whose shape is not known yet. The waits for them, and what has come since |
| `tone.js` | the edition's tone, light or dark, whatever the reader's colour mode is: the switch through the site's shell, and the wait until the page is quiet after it |
| `hold.js` | the page's own window-size listeners, kept from hearing a print (see "Add or switch off a paper form"); no part of the engine's chunk |
| `paused.js` | a walk over the page's nodes and a pass over its font faces that ask the browser for nothing it refuses while it holds the page for a print that a script began (`window.print()`): there a tree walker's filter and a `forEach` of the browser's own are not called |
| `options.js` | every option, the presets, `normalize()` |
| `words.js` | every word key (`KEYS`), `mergeWords()`, which lays a site's own texts over the defaults, and `makeT()` |
| `defaultWords.js` | the default text of every key. The print plugin reads it at build time; no browser file does |
| `pdfs.js` | the ready-made PDFs: the rules of the plugin's `pdfs` option (the plugin and `shared:print-pdfs` both apply them) and the options step's lookup of a page's PDF in their manifest |
| `selectors.js` | every class, attribute and role that is someone else's |
| `page.js` | the article and its text root, an element's stable name, the fingerprint `exit` compares |
| `session.js`, `caps.js`, `log.js`, `version.js` | the reader's choices for the tab; what this browser's print can do; what one page view did; the engine's version |
| `forms/`, `fit/`, `furniture/` | the pieces: paper forms, fitting rules, and what the edition adds around the text |
| `qr/` | the edition's QR codes: how large each one is and whether the site's logo sits in its middle (`address.js`), the logo read for it (`mark.js`), the modules (`encode.js`), the picture (`draw.js`) |
| `measure/` | the count: `settle(ctx)` |
| `preview/`, `diagnostics/` | the options step's pager; the report |
| `dev-entry.js` | starts the engine on a built page that knows nothing of it |

Four rules hold in every file:

- A piece changes the page only through `ctx.ledger` (`attr`, `style`, `cls`, `prop`, `text`, `insert`,
  `remove`, `move`, `undo`), never with a `setAttribute`, `style.x =` or `appendChild` of its own.
- `enter`, `apply`, `count` and `exit` do not wait: a browser's own print gives no time for it. What must
  be fetched or drawn is made in a piece's `ready()`, at idle, and kept in `ctx.cache`. The options step can
  wait: before it puts the edition on it awaits `prepared()`, what `ready()` is still making in the first
  instant of a visit, and before each count `faces()` (`lifecycle.js`), as does any tool that enters with
  options of its own. A count does not wait for what is slower than that: `faces({ patient: true })` tells the
  step when it has come and `changed()` when the page itself has changed, and the step counts once more.
- A piece that throws is undone to where it began and logged as `failed:<id>`, and the edition goes on
  without it. If the frame itself fails, the whole edition is taken off again: a print is the complete
  edition or the untouched page.
- From `enter` until the frame after `exit`, a scroll of the window does not reach listeners on `document`
  or `window`: the edition moves the scroll and `exit` puts it back, and a navbar that hides on the way
  down would act on that. Code of the edition that follows the window's scroll listens with `capture`.

### Add or switch off a paper form

A paper form is a file in `forms/` whose default export is `{ id, order, find(ctx), ready(el, ctx),
apply(el, ctx), facts(el, ctx) }`; `ready` and `facts` may be left out. To add one: write the file (any
file there states the shape), import it in `registry.js` and name it in `FORMS`, put the selectors it
needs in `selectors.js`, its word keys in `words.js` and their texts in `defaultWords.js`. What `ready()`
makes is made for every reader who opens the page: where it is heavy and only one choice wants it (the pages
of an embedded document), the form has `asked(ctx)` too, and it is made once that choice is. A fitting rule
(`fit/`, `FIT`) and a piece of furniture (`furniture/`, `FURNITURE`) go the same way, with `apply(ctx)` for
the whole page. A piece of furniture that puts a block in above the text's has `boxes(ctx)` as well, which puts
the block's element in empty before anything else runs (`registry.js` says why, `putIn()` in
`furniture/title.js` fills it). An id is unique across the three lists.

A piece whose id is `false` in the site's `forms` setting is left out, and the page keeps that part as the
screen shows it: `printPlugin({ forms: { video: false } })`.

While the browser prints, the page's own listeners of a window-size query (width, height, aspect ratio or
orientation, never one that names print) hear nothing: `hold.js`, which the plugin's client module
`plugins/print/holdClient.js` installs on every page before React draws it, holds each change until the frames
after afterprint, then gives a listener whose answer changed one fresh event. `printPlugin({ holdWidthListeners:
false })` leaves that module out of the bundle.

### Add an option

One entry in `OPTIONS` (`options.js`; its header lists the fields), the word keys the entry names in
`words.js`, their texts in `defaultWords.js`, and the option's effect. A choice or a number that is not per
page is written on `<html>` as `data-pe-<key in lower case>` while the edition is on, so a rule in the
stylesheet can be the whole effect; code reads `ctx.options.<key>`. `normalize()` drops what the entry
does not allow, and the tab remembers the choice unless the entry says `perPage`.

### Where the selectors live

In `selectors.js` and nowhere else: `SELECTORS` by owner, `HOOKS` for attribute names, patterns and
feature tests. After an upgrade of Docusaurus or of a library, change the strings there. `EXPECTED` lists
what a page must match: the engine checks each page once and logs `selector-drift`, with the name that
matches nothing, at every `enter`.

### Try a change without a build

`dev-entry.js` runs the engine from source on a page of a built site. `shared/` holds no server for that. Any
static server will do that serves the site's `build/` and this folder, and adds three things to the page: the
print stylesheet, `window.__PE_ENV = { site, config, words, page }`, and then this folder's `dev-entry.js` as a
module. `words` holds only the texts to try, because the defaults stand under them. The server also serves the
site's `node_modules` at `/__pe/modules/` (pdf.js is read from there). Edit a file, reload, and drive the page
from the console:

```js
__pe.enter(__pe.PRESETS.complete); // lays the page out for paper and returns what it found
__pe.count();                      // { sheets, exact, rounds, converged, holes, ms, measured, error }
__pe.exit();                       // the page as it was
```

### Read a diagnostic report

`__pe.report()` gives the report of the current page as text. Its first line is
`# print-edition-report 1`; the header of `diagnostics/format.js` gives the shape of the lines after it.
Read the issues first. An issue names an element by its stable name: the nearest id (`#window-frame`), or
the heading above it with the kind and the place under that heading (`#window-frame/table[2]`).
`findByName(name, text)` in `page.js` gives the element back: within the stay the name was taken in for any
element, and after a reload for the pieces a reader can turn, whose names are taken with the edition on (the
edition puts spans and boxes of its own between the page's, so another element can count otherwise at rest). The codes the core
logs:

| Code | What happened |
|---|---|
| `failed:<piece>` | The piece threw (`message`). Its changes were undone and the edition went on. `failed:enter`: the frame failed and the whole edition was taken off again. |
| `not-ready` | A piece's `ready()` had not finished when the page was laid out (`state`: never, pending, failed or late), so the piece used its plain fallback. What comes later is put on inside the next count, which runs the pieces again. |
| `restore-mismatch` | After `exit` the page was not as before: `fields` names what differs, `failed` the changes that could not be undone, `leftovers` counts the engine's own nodes and marks that had to be swept. |
| `selector-drift` | The page has what `needs` names, and nothing matches `selector` any more. |
| `words-missing` | There is no text for `key`, and the key was printed in brackets. A build gives every key of `KEYS` a text, so look for a call that names a key `KEYS` does not have. |
| `count-changed` | Two counts of the same state gave different numbers of sheets (`was`, `now`). |
| `gap` | Sheet `sheet` is more than a quarter empty (`free` px, `share`) and is not the last. `why` says why the next sheet's first block went there; `chain` names the blocks that moved with it. `info` when a break rule forced it. |
| `empty-sheet` | Nothing stands on sheet `sheet`, which is neither the last nor a landscape one: a box of no height stood alone between the block that ends the sheet before (`after`) and the one that opens the next (`el`, `why`). |
| `stranded-heading` | A heading, or a run of headings (`blocks`), ends sheet `sheet` while the text under it starts the next. |
| `orphan-label` | A label, or a short line that leads into a box (`el`), ends sheet `sheet` while the box (`next`) starts the next. |
| `shrunk` | Code (`kind: code`) or a drawing's text (`kind: drawing`) under 6.5 pt (`pt`), or a table or picture drawn under 70% (`scale`). |
| `wrapped-code` | A listing's lines wrap (`wrapped` of `lines`, at `pt`). `info` when the reader chose wrapped code. |
| `overflow` | Ink right of the text area, `by` px. An `error` with `shrink`: every sheet was shrunk for something wider than the sheet (`docWidth`). |
| `clipped` | A box that hides its overflow cuts ink inside it (`by`: px across and down; `overflow`: the box's two values). |
| `broken-picture` | A picture of the text did not load (`src`). |
| `unsized` | A picture had not loaded when the sheets were counted and has no size of its own (`src`). |
| `settle-not-converged` | The settle stopped at its last round (`rounds`) with two counts still apart (`sheets`). |
| `column-width` | While the page was set up the text was `width` px wide, not the sheet's column (`column` px), so every height read then is off and the sheets may differ from a direct print. |
| `slow` | A step (`step`) took `ms`, over its limit (`limit`). |
| `fonts-late` | Faces were still loading when the sheets were counted (`faces`; the first few in `loading`). |
| `zoomed` | The browser's zoom is not 100% (`zoom`, `dpr`), so the screen's lines may break where the paper's do not. |
| `paper-unpinned` | The paper is not pinned, so the print dialog's own paper decides the sheet (`paper`). |
| `approximate` | The browser is not Chromium: the count of sheets is approximate (`engine`). |

A `step` line says what was done in this stay and how long it took. Three of them speak of work done before:

- Where `again` says `made: true`, the page was made from the notes of an earlier settle (a state the reader had
  before, or the same paper in another tone or ink), and nothing was found out anew. A `last-sheet` or `spaces` step
  with `toldAgain: true` is that settle's, told once more; one without it was found out in this count.
- An `enter` step with `again` is the pieces' second run of one stay: something had come that the first had measured the
  page without (`piecesAgain()` in `lifecycle.js`). `again` names the faces, `pictures` counts the pictures;
  `made: true` says that more of what `ready()` makes was there, `changed: true` that the page itself had changed.
- `on-top`: the change log had grown since the last count, so this count started from the page as it stood and not, as
  every other, from the page as `enter` left it (`startFresh()` in `measure/settle.js`).

And three of a wait, whose time is the wait's:

- `early`: before the edition was put on, for `awaited` pieces whose `ready()` was on its way; `left` of them still
  were when the time was up.
- `asked`: for what a choice asks for by name (the pages of an embedded document).
- `faces`: before a count, for the faces it names and for `pictures` (`picturesCame`: how many came). `late: true`: the
  time was up first. One with `came` waited after a count, for the next thing to come.

### Tests

`lib/print/__tests__/` holds one `<area>.test.mjs` per part of the engine; `npm run test:shared` runs
them, and `node --test` runs one file by name. They run on `fakeDom.mjs`, a small stand-in for a page that
keeps a browser's habits where the engine depends on them (Chrome writes a changed style attribute out
late). Compare nodes, documents and windows with its `assertSame()`: a failing `assert.equal` on one walks
the whole page to print its message and takes over a minute.

What the stylesheet says (`css/print/`) is read from its partials, without a browser (`printCss.mjs`,
`cascade.mjs`). `print-css-built` and `print-css-order` hold it as a site's build makes it, by the site's own
CSS tools; where those are not found they say so and are skipped.

## Add a library

1. Add its folder here with its tests, and a row of kind `library` in `requirements.cjs`: `clientImport` is
   text the site's client module holds, such as the path it imports, and `suites` names the tests. The
   commit holds nothing outside `shared/`.
2. In a separate commit of the site, point the client module at the new path and delete the old folder
   under `src/lib/`. `npm run test:shared` names every file left there that `shared/` now holds.
3. Every file opens with a comment saying what it is for and how to change it.
