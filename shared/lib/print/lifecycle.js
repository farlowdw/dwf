/**
 * lifecycle.js: the life of the print edition. One engine per window, one page view at a time,
 * and for a printable page one edition whose phases always run in the same order. Nothing here
 * knows what a paper form or a sheet is: it calls the frame, the registry and the measure, and
 * makes sure the page is given back. The window is passed in; __tests__/lifecycle.test.mjs
 * drives all of it with a small fake page.
 *
 * THE PHASES OF AN EDITION
 *   ready()            async, at idle after a page view: waits until React has the page, then
 *                      lets every piece fetch, decode and draw what it will need (registry.js,
 *                      runReady), and has the faces decoded that came inside the stylesheets
 *                      (faces.js askAhead). It changes nothing on the page. Safe to call many times.
 *   prepared()         what ready() makes and is not there yet, for whoever can wait BEFORE the edition
 *                      is put on (the options step as it opens, in the first instant of a visit): null
 *                      where everything is there, as it is at nearly every other opening, and while the edition
 *                      is on; else a promise that is kept once it is there, or EARLY_LIMIT_MS on
 *                      (registry.js, PUT ON EARLY, says why the wait is before the dressing). Logged
 *                      as `early` by the enter that follows. What it gave up on is seen to by count().
 *   enter(opts, how)   SYNC. The frame (frame.js), then the paper forms, the fitting rules and
 *                      the furniture (registry.js, runApply), then the detectors. Returns the
 *                      facts. With no options it uses the session's. how = { studio } says the
 *                      options step holds the edition (true, or 'tall'); how = { focus } names the
 *                      element exit gives the focus back to (the options step is drawn before the
 *                      edition goes on, and has the focus by then; null: nothing had it); without
 *                      it, the element that has the focus now. how = { only: [ids] } runs only the
 *                      named pieces (a comparison tool's switch; the facts say so).
 *   apply(patch)       SYNC. Changes options while entered: takes the edition off and puts it
 *                      on again with the new options, and stores them for the session. What the
 *                      new choices ask for and is not there (faces() below) is started here.
 *   count()            SYNC. Settles (measure/settle.js) and returns { sheets, exact, rounds,
 *                      converged, holes, ms }. A second call returns the same result without
 *                      settling again; count({ fresh: true }) settles again, and so does any call
 *                      once a face has come whose stand-in the count that stands was made in (A
 *                      COUNT IN A STAND-IN below). While the options
 *                      step's preview is there to show the sheets (taking() below), the settle
 *                      leaves its last layout up and the preview shows the sheets from it, in the
 *                      same go: the page is not laid out a second time for them. Never for a
 *                      print event: count({ show: false }) puts the page back as always.
 *                      Sheets the preview shows already come down before a count is made (THE
 *                      SHEETS DOWN FIRST below).
 *                      Where the pieces measured the page while a face of its type was on its way and
 *                      that face has come since, they run once more before the settle (piecesAgain);
 *                      and where more of what ready() makes is there than they had (WHAT CAME AFTER THE
 *                      PIECES).
 *   changed()          a promise for a page that changes under the edition while its sheets are shown: kept
 *                      true once it has and stands still again, for whoever shows the count to count once
 *                      more; false where a count or a print came first (asked again once the sheets are
 *                      shown again); null where nothing can be told. See THE PAGE CHANGED UNDER THE EDITION.
 *   faces()            what a count should wait for: null where there is nothing, else a promise
 *                      that is kept once it is there. Whoever can wait asks before each count (the
 *                      options step, a tool). What the choices ask for first, then the rest together:
 *                      - what the choices in force ask for by name (registry.js, runAsked: the pages
 *                        of an embedded document, drawn only once a reader asks for them). When it is
 *                        there, or its time is up, the edition is taken off and put on again with the
 *                        same options object and what came: a new ctx, new facts. One wait for a
 *                        stay, whoever asks; a newer choice ends the older wait, and what that was
 *                        for changes nothing when it comes. Logged as `asked`.
 *                      - the faces the edition calls for (faces.js: the edition's type can need a
 *                        face the screen never used, asked for only by the first layout after
 *                        enter): a count made while a face is on its way is a count of its
 *                        stand-in's widths. Logged as `faces`. What the pieces measured in the
 *                        stand-in meanwhile is count()'s to see to. The wait has an end (faces.js >
 *                        FACES_LIMIT_MS: a reader is not kept from the sheets by a slow file);
 *                        faces({ patient: true }) has none until a file has come, and ends
 *                        FACES_LIMIT_MS after the first that does (faces.js, `arrival`): for whoever
 *                        counted with what was there and counts once more when a face is. Its answer
 *                        names what came (`came`): nothing, and no count is due.
 *                      - with the faces, the pictures of the article that are on their way (pictures.js:
 *                        a picture without a written size has no shape until its file comes). The same
 *                        wait and the same limit; the answer says how many were waited for and how many
 *                        came (`pictures`: { awaited, came }, where any were). A patient wait ends with
 *                        whichever of the two has something first. See A COUNT WITHOUT A PICTURE.
 *                      - for a patient wait only: what ready() makes and is on its way still
 *                        (registry.js, runLate), within its own time or past it. The wait ends once
 *                        one of them has come to an end and the others have had the limit's time to
 *                        do the same, and the answer says whether more is there than the pieces had
 *                        (`pieces`: 1, else 0); whoever reads 1 counts afresh, as for a face that
 *                        came, and the count runs the pieces again. Nothing on the page changes by
 *                        the wait itself.
 *                      A face or a picture whose limit has run out once is not waited for again on
 *                      this page view by a wait that has a limit (NOT WAITED FOR TWICE).
 *   print()            counts, then window.print(). What the choices ask for is waited for first, then
 *                      the faces that are on their way (with their limit: a print asked for while a
 *                      file was on its way was counted in the stand-in and, the file there a moment
 *                      later, laid out by the browser in the face, 22 of 46 entries of a contents
 *                      list naming the wrong sheet), and after the site's shell switched the colour
 *                      mode (tone.js) the page is let become quiet and counted afresh. The wait is
 *                      for the choices in force: once a choice is taken back that asked for
 *                      something, the print goes on. A second call while one waits prints once;
 *                      leaving the edition calls the print off; a wait that breaks prints the page
 *                      as it stands. Where the count ended with a face or a picture still on its way,
 *                      the browser is let hear what came meanwhile, and the page is counted again where
 *                      something did, PRINT_ROUNDS times at most (WHAT CAME UNDER A PRINT'S COUNT).
 *   exit()             SYNC. Undoes every change, newest first, and puts back the scroll
 *                      position, the focus and the title.
 *   From enter until the frame after exit, scrolls of the window are kept from the page's own
 *   listeners (muteWindowScroll below says why). A piece that needs them listens on the window
 *   with capture; scrolls inside an element reach their listeners as ever.
 *
 * COMPLETE OR UNTOUCHED
 *   The frame is the core. If it, or anything outside a piece, throws during enter, every
 *   change is taken back and enter returns facts with entered: false: the browser prints the
 *   page as it is. A piece that throws is contained by ctx.safe (context.js) and the edition
 *   goes on without it. exit() cannot throw, and after it a cheap fingerprint of the page is
 *   compared with the one taken before enter: a difference is logged as `restore-mismatch`.
 *   Nodes of the engine's and data-pe attributes on <html> that are still there after the undo
 *   are removed, and logged the same way. The page's own parts draw themselves again once it is
 *   back, some only after exit has returned: a collapsing box caught half-way through its
 *   animation, which is told the end it waits for (endCutShort); a part that sizes itself by script for the resize
 *   exit sends (the PDF viewer, a code editor), a Mermaid diagram for the colour mode the
 *   shell put back. So the page's text and element count are compared again once the page is
 *   quiet (REDRAWN, checkWhenQuiet), and only what still differs is logged, with `quiet: true`.
 *
 * PRINT EVENTS
 *   beforeprint on a printable page enters with the session's options and counts, all in one
 *   go (a browser prints what the page is when the listener returns); afterprint leaves again.
 *   With the options step open the edition is already on: beforeprint only counts, afterprint
 *   leaves it alone. The step's preview is told of the print BEFORE that count (taker.before():
 *   preview/pager.js > A PRINT says why it cannot hear of it in time by itself). A second
 *   listener on each side, added after these, lets the site's shell
 *   commit the page once more (tone.js > settleTone). Print events that arrive while enter,
 *   apply, count or exit is running are ignored: they are a piece's own (the code editor's
 *   form sends them to make an editor refresh its print copy). A browser that never sends
 *   afterprint: the reader's next press on the page, PRINT_WAIT_MS or more after the print began
 *   (faces.js: until then the browser may still wait for a face, its dialog not up, and the page
 *   printed without the edition if it were taken off), leaves the edition (a print dialog lets no
 *   press through to the page). A stay that the options step has entered meanwhile is the
 *   step's own from then on: neither sign of that print's end takes it off (endTransient).
 *   A print can also begin while the options step is open and its edition not on yet: the step waits for
 *   the page's files before it dresses the page, and the browser waits for a face or a lazy picture
 *   before it lays the page out, with the page's tasks running. There is no preview to tell then. The
 *   engine notes when a print began (engine.printSince, until afterprint), and the first count that
 *   finds a preview tells it, where the print is younger than PRINT_WAIT_MS (count()). (Before, that
 *   count's sheets were laid out under the print: the paper was one sheet with a picture of the step.)
 *   The step asks the same as it opens (edition.printing): its dialog, drawn under a print on its way,
 *   leaves its modal state at once, or that PDF had no tags.
 *   And the page the step then dresses is counted in the same go, as is every page dressed while a print is
 *   on its way (underPrint: enter, apply, and the engine's own dressing again). The step counts a moment
 *   after it has dressed, once the files are in, and the browser laid the page out in between: dressed and
 *   not counted, no sheet planned and no number in the contents list, 19 sheets for 17 (by test, five times
 *   in six: a press on the icon in the first instant of a visit to a page of six diagrams, and the browser's
 *   own print 60 ms after it).
 *
 * A COUNT IN A STAND-IN
 *   A count is synchronous, so one that is asked for while a face is on its way goes by the widths of the
 *   family that stands in for it: a print the browser starts by itself, a tool that does not wait, the options
 *   step once its wait is up. Which faces those were is kept with the stay: the ones on their way when the
 *   pieces had run (`standIns`: the pieces measured them) and when the settle had ended (`countedIn`: the
 *   settle did). Once one of them has come, the count that stands is no count of the page as it
 *   prints, and the next call of count() makes it anew, with the pieces run once more where it was theirs
 *   (piecesAgain), whether or not it asks for a fresh one. (It gave the standing count back: with the options
 *   step open and a font file that came after its waits, the browser's own print command printed the stand-in's
 *   page, 22 of 46 entries of a contents list naming the wrong sheet; and a print command that came before the
 *   faces left a count that the step then took for its own.) A settle that ends with a face on its way keeps
 *   no notes either (measure/settle.js > settle).
 *   COME, not merely no longer on its way (cameOf): the face's own promise has said so since it was noted
 *   (faces.js > A FACE THAT HAS COME: why that cannot be read off the document's list of faces, which a browser
 *   makes anew under a count, and which lets a face go that no layout calls for any more). The faces are heeded
 *   where they can be seen: as the pieces end, at every measure of a settle while its layout stands (the measure
 *   says so through ctx.onWay), and as the settle ends. A face whose file failed never comes: its stand-in is
 *   what prints, and what was measured in it stands.
 *
 * ONE LIMIT FOR AN OPENING
 *   The options step, as it opens, waits twice for what is slow: before the dressing for what ready() makes
 *   (prepared(): EARLY_LIMIT_MS at the most), and before its first count for the faces and the pictures that are
 *   on their way (faces(): FACES_LIMIT_MS at the most). Each has its reason, and where each ran out its time for a
 *   file of its own the reader had the first sheets after the sum of the two: 3.3 s on a public page pressed while
 *   the hosts of its videos' posters and of one picture did not answer, 1.8 s with the second wait alone. So the
 *   stay keeps what the wait before its dressing took (`spent`), and the first wait with a limit that is asked for
 *   in the stay has that much less, FILES_LEAST_MS at the least (limitLeft). What the limit runs out on is counted
 *   without, and counted once more when it comes, as ever. A wait after a later choice has the whole limit.
 *
 * WHAT CAME AFTER THE PIECES
 *   What a piece's ready() makes (the mark of the codes, a poster, an animation's frames, the diagrams) can come
 *   after the pieces ran: the edition was put on by a print the browser began in the first instant of a visit,
 *   or the wait before the dressing ran out its time (prepared()). The pieces then stood with their plain
 *   fallbacks until the reader's next choice, and a print without one put those on paper although everything
 *   was there by then. So the stay keeps how many ready()s had come to their end when the pieces ran
 *   (`readyAt`), and once there are more, the count that stands is no count of the page as it can print: the
 *   next call of count() runs the pieces once more and counts anew, as for a face (stale(), piecesAgain). Only
 *   inside a count: the frame stays, the facts stay the same object, and nothing is dressed behind the back of
 *   whoever holds the edition. (The first cure put the whole edition on again from the wait itself: a second
 *   dressing with new facts that the options step never saw, which lost it its row of wide pieces; and it waited
 *   for all that was late together, so that a mark that had come stayed off the codes, and off a print, for as
 *   long as a poster's host did not answer.)
 *
 * A COUNT WITHOUT A PICTURE
 *   The same holds of a picture of the article whose file is on its way (pictures.js): it has no shape yet,
 *   the pieces fitted a picture they had not seen, and the count is one of another page. Which pictures those
 *   were is kept with the stay as the faces are: the ones on their way when the pieces had run (`away`) and
 *   when the settle had ended (`countedAway`). Once one of them has come, or its file has failed, the next
 *   call of count() runs the pieces once more and counts anew: for a picture of either note, since one that
 *   set out only after the pieces had run was fitted by none of them. (In the options step of a built site,
 *   the pictures 0.9 s late: 72 sheets were shown and stayed; Print counted and printed 78, the pictures
 *   unfitted; the page has 73.)
 *   A patient wait is the wait of the faces and the wait of the pictures, and its answer is that of whichever
 *   ends first. One that ends with nothing come (a font file failed) says so while the other may have had an
 *   arrival and still waits out its time for the rest; whoever asks again then hears only of what is on its
 *   way still, and what had come was told by nobody. (A public page in the options step, one picture never
 *   answering, a font file failing just after the others came: 32 sheets shown for good, 40 printed.) So an
 *   answer with nothing come is completed with what has come since the stay's notes were taken.
 *
 * NOT WAITED FOR TWICE
 *   A file that never answers ran every wait to its limit: each choice in the options step, and each Print,
 *   stood still for FACES_LIMIT_MS, with the same stand-in to count in at the end. So what a wait with a limit
 *   gave up on is remembered for the page view (`givenUp`: faces by their names, since a browser makes the
 *   objects anew; pictures by their elements), and no such wait waits for it again. A patient wait still does:
 *   when the file comes after all, the count is made anew.
 *
 * WHAT CAME UNDER A PRINT'S COUNT
 *   A count holds the thread, and a file that comes meanwhile is known to the browser only once the thread is
 *   free. print() then called window.print() in the same go: the count stood on the stand-in, and the browser,
 *   which waits a moment for what is on its way before it lays a print out, set the sheets in the face. (The
 *   options step's own Print, a font file 1.5 to 4.5 s after the press: 73 sheets counted, 72 printed, 22 of
 *   46 entries of the contents list naming another sheet.) So where the settle ended with something on its
 *   way, print() lets the thread go and asks whether any of it has come, HEAR_ASKS times, HEAR_EVERY_MS apart
 *   (a fifth of a second: two turns of the event loop were too few for font files in 6 of 66 prints on a busy
 *   machine, which took up to 11 turns and 204 ms to be told); as soon as something has, the page is counted
 *   again, and asked again, PRINT_ROUNDS counts at most. Only such a print pays for the listening, and a print
 *   that had nothing to wait for first listens as well (it went out in the same go before, whatever its count
 *   ended with). What comes later than that, in the browser's own wait, still prints in the face over a count
 *   in the stand-in: nothing can be done from the page then.
 *
 * A PRINT BEFORE THE PAGE HAS LOADED
 *   Before a page's load event a browser only notes a call of window.print() and makes the print after that
 *   event, which waits for the page's last picture. A Print pressed in the first seconds of a visit on a slow
 *   line was counted, handed over and looked done, and nothing happened for as long as the pictures took (a
 *   public page at 25 Mbit/s: called 0.14 s after the press, printed 5 s after it). So print() waits for that
 *   event itself, where whoever called it can show that it waits, and counts then, with every file of the page
 *   there. It costs the reader no time: the browser would not print sooner. An edition taken off meanwhile
 *   calls the print off, which the browser's own note of it never was.
 *
 * THE PAGE CHANGED UNDER THE EDITION
 *   A part of the page that the site draws late (a component loaded on demand, an editor, a widget that waits for
 *   a script) can come while the edition is on, where the print icon was pressed in the first second of a visit:
 *   the pieces ran without it, the sheets were counted without it, and the step went on showing them (a public
 *   page with 14 code editors: 40 sheets shown, 42 printed). The engine does not know what a site draws late, but
 *   it can see that it came: while the sheets of a count are shown nothing of the engine's changes the height of
 *   the text, by measure on every kind of page, so a height that changes there is the page's own doing. changed()
 *   gives whoever shows the count a promise for that: kept true once the text's box is CHANGED_LEAST_PX taller or
 *   shorter than when it was asked and has stood still for CHANGED_STILL_MS (CHANGED_LIMIT_MS after the first
 *   change at the latest: parts that come one after the other are one change). The count that follows runs the
 *   pieces again, as for a face that came (piecesAgain: what came is found by the forms like the rest), and is of
 *   the page as it is.
 *   - The height is the box's own, as laid out (offsetHeight). The preview shows the page through a transform
 *     on <body>, and the box as drawn (getBoundingClientRect) is scaled by it: where the preview's pane got a
 *     scroll bar of its own the scale changed between the asking and the browser's first word, and every
 *     opening was counted twice for nothing (by test, with scroll bars that are always shown).
 *   - A file that came is not the page's doing. A picture or a face that arrives moves the text too, and whoever
 *     waits for the files counts for it (faces({ patient: true })): told here as well, every late picture was
 *     counted twice and used up what a stay tells. So where the stay's notes say that a face or a picture has
 *     come since the count, the change is left to that wait for CHANGED_LIMIT_MS; only if nobody has counted by
 *     then (a picture's shape can come with its file's first bytes, which no listener hears) is it told after
 *     all, and it is not one of the stay's CHANGED_MOST.
 *   - The watch stands while the sheets of a count are shown, and ends (false) with them: where a count is
 *     made, which takes them down and is of the page as it is, and where a print begins, for which the preview
 *     takes them down (a count that nobody is shown: PRINT EVENTS). A change it had seen and not told of makes
 *     the next count due and is that count's to take in. A count that gives the standing number back leaves
 *     the watch alone. Whoever shows the count asks again once the sheets are shown again: after a print the
 *     page is watched on, and a part that comes then is counted before the next print.
 *   - WHAT CAME WHILE NOBODY WATCHED. No watch stands between the dressing and the first count (the wait for
 *     the files, a second and a half), under a print's dialog, or where the sheets were put up again without a
 *     count. Two heights are kept for those moments, and each is read where it is needed, so no observer's
 *     turn has to come first. The height the text had when the engine last left the page without sheets
 *     (`leftDown`: when the pieces had run, and after every count that left none up, a print's or one whose
 *     layout the preview did not take): nothing of the engine's is done to the page from then until the next
 *     count or until the preview puts sheets up by a layout of its own (puttingUp()), so another height at
 *     either is the page's doing. The count runs the pieces again first; the sheets go up and the watch under
 *     them tells (before: a part that came in the wait before the first count was counted and never dressed;
 *     one that came after a print's count, made while the options step still waited for its first, was in
 *     no count at all). And the height the text had under the sheets the reader was last
 *     shown (`leftUp`: noted as a count hands its layout to the preview, or by the first watch under sheets
 *     that came up another way; a print whose count stood leaves it as it is): a watch that begins later
 *     goes by that height, not by the one it finds, so what came in between, under a print's dialog too, is
 *     told like any other change (before: the new watch took the changed page for its start, and the step
 *     showed 3 sheets for 6 for good). From such a print's count until the sheets are up again nobody has a
 *     height of the page as it stands (read as the print began, it cost every Print a layout of the page: 30
 *     to 65 ms on a long one, by measure). A count asked in that time, a second print's before the reader is
 *     back at the page, is made anew with the pieces run again (`unwatched`): rare, and then the whole price
 *     of a count, for a print that is of the page as it is. And a print that begins under the sheets asks
 *     for the height under them once more before they go down (printBegins()): a part that came in the very
 *     task the print began in has had no observer's word yet, and was printed undressed with the old number
 *     (by test: 3 told, 6 printed). Heights, not the number of the text's elements: that
 *     number moves with what a live part of the page does inside itself (an editor's lines, a viewer's
 *     pages), and told of that, pages with such parts were dressed two and three times at an opening (by
 *     measure). So a part that leaves both heights as they were is seen by nobody: one that fits the empty
 *     foot of its sheet.
 *   - A stay tells CHANGED_MOST times as the changes come. After that it tells only of a page that has come
 *     to rest: still for CHANGED_REST_MS, twice as long after each further telling, CHANGED_REST_MOST_MS at
 *     the most. So a page whose height never rests (a widget that grows by a clock) is not counted without
 *     end, and one that does rest, after however many late parts, shows the number it prints (before, the
 *     watch said nothing more after CHANGED_MOST: nine parts two seconds apart left 8 sheets shown for 11).
 *     What the watch sees and has not told makes the next count due all the same, so a print is of the page
 *     as it is, and counted as it prints. Where the browser has no ResizeObserver nothing is told, as before.
 *     A print the browser begins has no such wait: it prints the page as it is in that instant.
 *   - WHAT CAME BESIDE THE TEXT. The frame marks what stands beside the path from the text up to <body> as no
 *     part of the edition, once, when it is dressed. A box the site puts there later (below <body>: a row of
 *     links under the article, loaded on demand) carried no mark and printed after the text, on sheets nobody
 *     had counted. Every count() marks what has come there since (frame.js > markLate), through the frame's
 *     ledger. Not what comes into <body> itself: a script's own work place stands there (the place a diagram
 *     is drawn in, an editor's measures), and it has to stay laid out.
 *
 * THE PREVIEW'S ENTRY FIRST
 *   The preview takes its sheets down through the stay's ledger: one entry, made once for each ledger. A settle
 *   notes how long the ledger was when it ended, and the next count starts from the page as enter left it only
 *   while the ledger is still that long (measure/settle.js > startFresh). So that entry has to stand before the
 *   FIRST settle on a ledger, whoever that settle is for: count() asks the preview before every settle
 *   (taker.wants(ctx)), a print's too, and the preview makes its entry as it is asked, while a print is on as
 *   well. (A print's count on a ledger that was new, after a choice, an opening or the pieces run once more, did
 *   not ask; the entry was made when the sheets came back after the print, behind the settle's own; and the next
 *   count settled on top of that one: its first measure read 75 sheets for 79, the last-sheet rule drew the
 *   spaces together for sheets that were not there, and a public page that the options step showed with 75
 *   sheets went to the printer with 73. With the browser's own print command given in the moment after a
 *   choice, the page that was printed next from the step was another than the one it showed on three public
 *   pages of 34, one of them with 174 sheets for 180.)
 *
 * THE SHEETS DOWN FIRST
 *   A count that is made while the options step's preview shows the sheets of the count before it takes them
 *   down first (taker.down(), as the step itself does before a change of the choices), and hands the preview
 *   its own layout when it is done. The preview's rules on <body> are right only on top of a count's layout;
 *   with that layout taken away under them (as every count begins) the browser laid the whole page out as one
 *   fixed box of rows, and again at the count's first reading: the press of Print in the options step, which
 *   counts afresh, stood still for 49 to 63 s on one public page of 40 sheets, where its first count takes
 *   0.8 s; taken down first, the same press takes 0.12 s and prints the same page to the byte (preview/pager.js
 *   > unrule has the profile).
 *
 * HOW TO CHANGE IT
 *   A new phase or a new step of enter is a line in enter() below, in the place its order asks
 *   for; keep each step inside ctx.safe unless the edition is worthless without it. What is put
 *   back on exit beyond the ledger is in leave(). What a page view keeps is in openView().
 */

import { detectCaps } from './caps.js';
import { createContext } from './context.js';
import { afterCount, afterEnter, beforeCount } from './diagnostics/detectors.js';
import { REPORT_FIRST_LINE } from './diagnostics/format.js';
import { buildReport, watchConsole } from './diagnostics/report.js';
import { FACES_LIMIT_MS, PRINT_WAIT_MS, askAhead, createArrivals, whenFaces } from './faces.js';
import { picturesAway, picturesCame, whenPictures } from './pictures.js';
import { OWN_ATTRIBUTE, dressFrame, markLate, markStudio, plainHeadingSpace } from './frame.js';
import { createLedger } from './ledger.js';
import { holdPaperScale } from './measure/scale.js';
import { createLog, messageOf } from './log.js';
import { measure, unshowWhole } from './measure/paginate.js';
import { settle, toldBefore } from './measure/settle.js';
import { chosen, normalize, presetOf, withPatch } from './options.js';
import { MADE, createNamer, describePage, findRoots, fingerprint, fingerprintDifference, fingerprintSkipping, isHydrated, samePage, whenHydrated } from './page.js';
import { readyNow, runApply, runAsked, runEarly, runLate, runReady } from './registry.js';
import { SELECTORS, HOOKS, checkSelectors } from './selectors.js';
import { createSession } from './session.js';
import { settleTone, watchQuiet } from './tone.js';
import { VERSION } from './version.js';
import { makeT } from './words.js';

/** What count() answers when nothing was settled. */
const NO_COUNT = Object.freeze({ sheets: 0, exact: false, rounds: 0, converged: false, holes: Object.freeze({ before: 0, closed: Object.freeze([]), left: Object.freeze([]) }), ms: 0 });

/** What ready() answers when nothing was prepared. */
const NO_READY = Object.freeze({ started: 0, ready: 0, failed: 0, late: 0 });

/**
 * A press on the page: it cannot happen while a print dialog is open. (It can before the dialog is up, while the
 * browser waits for a face: a press counts PRINT_WAIT_MS after the print began. faces.js > PRINT_WAIT_MS)
 */
const BACK_AT_THE_PAGE = 'pointerdown';

/** The event a scroll sends. */
const SCROLL = 'scroll';

/** On <html> while the options step shows the sheets (preview/pager.js PAGER_MARK; the pager is not in the engine's chunk). */
const SHEETS_SHOWN = 'data-pe-pager';

/** The colour mode's two attributes on <html>, left out of the restore check where the site's shell switched the mode. */
const THEME_ATTRIBUTES = Object.freeze([HOOKS.docusaurus.themeAttribute, HOOKS.docusaurus.themeChoiceAttribute]);

/** The fingerprint's fields that the page's own parts change while they draw themselves again after exit. */
const REDRAWN = Object.freeze(['elements', 'text']);

/** At most this many of the faces a count waited for are named in the log. */
const FACES_NAMED = 5;

/** How many times a print counts the page, at most, while files keep coming under its counts (WHAT CAME UNDER A PRINT'S COUNT). */
const PRINT_ROUNDS = 3;

/** How often, and how far apart (ms), a print asks whether something came under its count before it goes out: a fifth of a second in all. */
export const HEAR_ASKS = 25;
export const HEAR_EVERY_MS = 8;

/**
 * ONE LIMIT FOR AN OPENING: the least a wait for files with a limit is given (ms) where the wait before the dressing
 * has used the limit up: a moment for a face that the dressing itself asked for and that is in the browser's store.
 */
export const FILES_LEAST_MS = 250;

/**
 * How long the note of a wait before a dressing stands for the enter that follows it (ms). That enter comes in
 * the very go in which the wait ended (the options step enters as soon as prepared() is kept), so the time only
 * has to tell that go from a later one: an opening called off during the wait enters nothing, and its note,
 * left standing, was taken by whatever entered next, minutes later (a second opening, the browser's own print),
 * which logged a wait it never had and took that time off its first wait for files.
 */
export const EARLY_NOTE_MS = 100;

/**
 * THE PAGE CHANGED UNDER THE EDITION: how many times a stay tells of it as the changes come, by how many px the
 * text's height must differ to count as changed (under that, a box's rounding), how long the text must have
 * stood still after a change before it is told (ms), and the longest that is waited for after the first change
 * (ms; also how long a change that a file explains is left to the wait for the files). Past CHANGED_MOST only a
 * page at rest is told of: still for CHANGED_REST_MS, doubled with each further telling, CHANGED_REST_MOST_MS
 * at the most (ms).
 */
export const CHANGED_MOST = 6;
export const CHANGED_LEAST_PX = 2;
export const CHANGED_STILL_MS = 250;
export const CHANGED_LIMIT_MS = 1500;
export const CHANGED_REST_MS = 2000;
export const CHANGED_REST_MOST_MS = 30000;

/** A number of milliseconds with one decimal. */
function tenths(ms) {
	return Math.round(ms * 10) / 10;
}

/** The value `read()` gives, or `fallback` when it throws. */
function attempt(read, fallback) {
	try {
		return read();
	} catch {
		return fallback;
	}
}

/**
 * Tells a collapsing box the end of an animation the edition cut short, and says how many were told. Docusaurus's
 * collapsing boxes (a dropdown's content, a category of the sidebar, the contents on a phone) animate their
 * height by script and finish on the transition's end: the final styles, and a dropdown's `open` attribute.
 * The edition gives such a box its paper height or hides it, which ends a transition that runs with no event, so
 * one caught in its third of a second would stay as the animation left it once the page is given back: a fixed
 * height that clips what grows in it, or shut and still `open`. A box half-way is known by what Collapsible
 * writes inline: will-change: height, shown as a block, a height that is not `auto`. A finished one never
 * reads so, and telling one that still runs only brings it to its end. `late` = told a second time, after a
 * pause (leave()): a box whose animation runs by then began once the pause was over, ends by itself, and is
 * left alone.
 */
function endCutShort(doc, win, late = false) {
	let told = 0;
	for (const box of doc.querySelectorAll('[style*="will-change"]')) {
		if (late && typeof box.getAnimations === 'function' && box.getAnimations().length > 0) continue;
		const { style } = box;
		const height = style.getPropertyValue('height');
		if (style.getPropertyValue('will-change') !== 'height' || style.getPropertyValue('display') !== 'block' || height === '' || height === 'auto') continue;
		box.dispatchEvent(new win.TransitionEvent('transitionend', { propertyName: 'height', bubbles: true }));
		told += 1;
	}
	return told;
}

/**
 * Keeps scrolls of the window from the page's own listeners (those on document and window that
 * do not capture) and returns the function that lets them through again. A scroll inside an
 * element is let be. Why: the edition changes the page's height, the browser moves the scroll
 * with it, and exit puts it back. To a navbar that hides on the way down or a back-to-top
 * button that is a scroll that ends where it began, and they would act on it.
 */
function muteWindowScroll(win, doc) {
	const mute = (event) => {
		if (event.target === doc) event.stopPropagation();
	};
	win.addEventListener(SCROLL, mute, true);
	return () => win.removeEventListener(SCROLL, mute, true);
}

/**
 * Runs `run` after the next frame's scroll events were delivered (a browser sends them just
 * before a frame's animation callbacks; the second frame covers an exit made inside one). At
 * once where frames cannot be asked for.
 */
function afterNextFrame(win, run) {
	if (typeof win.requestAnimationFrame !== 'function') run();
	else win.requestAnimationFrame(() => win.requestAnimationFrame(run));
}

/** The environment with every part present, so no module has to ask whether one is there. */
function completeEnv(given) {
	const env = given || {};
	const config = env.config || {};
	return Object.freeze({
		site: Object.freeze({ title: '', url: '', baseUrl: '/', logo: null, buildId: null, lang: 'en', ...(env.site || {}) }),
		words: env.words || {},
		config: Object.freeze({ forms: {}, defaults: {}, diagnostics: 'owner', pdfs: false, ...config }),
		bridge: env.bridge || {},
	});
}

/**
 * The edition of one page view. `engine` is what lasts as long as the window; `view` is the
 * page view: { page, cache, log, roots }.
 */
function createEdition(engine, view) {
	const { win, doc, env, session, parts } = engine;
	const html = doc.documentElement;
	const now = () => win.performance.now();
	const siteDefaults = env.config.defaults;

	/**
	 * The stay in the edition, from enter to exit; null outside it. (`asked`: the wait for what its choices ask for;
	 * null where there is none, or none any more; undefined until somebody asks: askedFor(). `over`: a promise that is
	 * kept by end(), when the choices change or the edition is left: nothing need be waited for in this stay then.
	 * `was`: the choices of the stay it came in place of; null for the first since the edition was off.)
	 */
	let stay = null;

	/** How many times the edition was entered: a check left for later is dropped once it changes. */
	let stays = 0;

	/** What the page was like before the stay; kept while apply() takes the edition off and on: one object from enter to exit. */
	let before = null;

	/** The print that waits for something, until the browser is asked for it or the edition is left: a second call does not ask twice. */
	let printing = null;
	/** A print that waits for the page's load event: { from, print }, the stay it was asked for and its promise (A PRINT BEFORE THE PAGE HAS LOADED). */
	let untilLoaded = null;

	/** The expected selectors this page lacks, looked for once per page view. */
	let drift = null;

	/** What the last prepared() waited for ({ ms, awaited, left }), until the enter that follows has logged it. */
	let early = null;

	/** The options a bare enter uses: the session's, complete. */
	const sessionOptions = () => normalize(session.load(), siteDefaults);

	/**
	 * The sheet each element is on now, for the report (null where not known): as the options step
	 * shows the sheets while it does (`view.where`, its pager's answer: a measure would take that
	 * layout away), else as one measure lays the page out now. Only while the edition is on, in a
	 * browser that counts sheets exactly. Never throws.
	 */
	function sheetsOf(elements) {
		const none = elements.map(() => null);
		if (!stay || elements.length === 0) return none;
		const whole = (n) => (Number.isInteger(n) && n >= 1 ? n : null);
		if (html.hasAttribute(SHEETS_SHOWN)) return view.where ? elements.map((element) => attempt(() => whole(view.where(element)), null)) : none;
		if (!engine.caps.exactCount) return none;
		return attempt(() => parts.measure(stay.ctx, { read: (api) => elements.map((element) => whole(api.textSheetOf(element))) }).answer, none);
	}

	/** What is known of the page while the edition is off. */
	function restingFacts(reason, error) {
		const roots = attempt(() => findRoots(doc), null);
		return {
			entered: false,
			reason: reason || null,
			error: error ? messageOf(error) : null,
			kind: roots ? roots.kind : null,
			has: roots ? attempt(() => describePage(roots, win), null) : null,
		};
	}

	/**
	 * The page before the stay: what exit puts back beyond the ledger, and what it compares. `focus` is the
	 * element that had the focus where the caller knows it better than the document does now (how.focus).
	 */
	function snapshot(roots, focus) {
		const print = fingerprint(doc, roots);
		const had = focus === undefined ? doc.activeElement : focus;
		return {
			scroll: [win.scrollX, win.scrollY],
			focus: had && had !== doc.body ? had : null,
			title: doc.title,
			theme: html.getAttribute(HOOKS.docusaurus.themeAttribute),
			ownMarks: html.getAttributeNames().filter((name) => name.startsWith(OWN_ATTRIBUTE)),
			print,
			// The same without the colour mode's attributes, compared instead where the site's shell switched the mode.
			printLoose: fingerprintSkipping(print, doc, THEME_ATTRIBUTES),
			bridged: false,
			// Set by enter() once the stay is under its guard: what lets the window's scrolls through again.
			unmute: null,
		};
	}

	/** Removes what the undo left behind: the engine's nodes, and its marks on <html>. Returns how many. */
	function sweep() {
		let leftovers = 0;
		for (const node of doc.querySelectorAll(`[${MADE}]`)) {
			if (!node.isConnected) continue;
			node.parentNode.removeChild(node);
			leftovers += 1;
		}
		for (const name of html.getAttributeNames()) {
			if (!name.startsWith(OWN_ATTRIBUTE) || before.ownMarks.includes(name)) continue;
			html.removeAttribute(name);
			leftovers += 1;
		}
		return leftovers;
	}

	/** Takes back what the stay changed, the newest first: what the pieces and the settle did, then the frame. */
	function takeBack() {
		const own = stay.ledger.restore();
		const frame = stay.frame.restore();
		return { undone: own.undone + frame.undone, failed: [...own.failed, ...frame.failed] };
	}

	/** Takes the edition off the page and keeps the stay's place for the next one (apply). */
	function undress() {
		const undone = takeBack();
		if (undone.failed.length > 0) view.log.issue('restore-mismatch', 'error', { failed: undone.failed, during: 'apply' });
		stay.end();
		stay = null;
		view.roots = null;
	}

	/**
	 * Compares the fields the page's own parts change as they draw again (REDRAWN) once the page is
	 * quiet (tone.js watchQuiet), and logs what still differs. Nothing is compared if the edition was
	 * entered again meanwhile or the page is gone: that stay or page view has a check of its own.
	 */
	function checkWhenQuiet(roots, expected) {
		const left = stays;
		watchQuiet(win, roots.article, html).promise.then(() => {
			if (stay || stays !== left || !roots.text.isConnected) return;
			const differ = attempt(() => fingerprintDifference(expected, fingerprint(doc, roots, THEME_ATTRIBUTES)), ['unreadable']);
			const still = differ.filter((field) => REDRAWN.includes(field) || field === 'unreadable');
			if (still.length > 0) view.log.issue('restore-mismatch', 'error', { fields: still, failed: [], leftovers: 0, quiet: true });
		}).catch(() => {});
	}

	/** Leaves the edition: the page is given back. Never throws. */
	function leave() {
		const started = now();
		const { roots, titleLeft } = stay;
		// What the stay measured stays readable for a report while the edition is off, until the next enter (diagnostics/report.js env.measure).
		view.left = { measured: stay.measured, options: stay.options };
		const undone = takeBack();
		stay.end();
		stay = null;
		printing = null;
		view.roots = null;
		const leftovers = attempt(sweep, 0);
		// Whatever sized itself by script while the page was laid out for paper measures itself again.
		attempt(() => win.dispatchEvent(new win.Event('resize')), null);
		// The title goes back with the ledger. If it still reads as the edition left it, the piece
		// that set it did not undo it; a title that is neither is a newer one, and stays.
		if (titleLeft !== null && doc.title === titleLeft && titleLeft !== before.title) doc.title = before.title;
		attempt(() => {
			if (win.scrollX !== before.scroll[0] || win.scrollY !== before.scroll[1]) win.scrollTo(before.scroll[0], before.scroll[1]);
		}, null);
		// The scroll just put back is sent to listeners with the next frame: the page is spared that one too.
		if (before.unmute) afterNextFrame(win, before.unmute);
		attempt(() => {
			if (before.focus && before.focus.isConnected && doc.activeElement !== before.focus) before.focus.focus({ preventScroll: true });
		}, null);
		const fields = attempt(
			() => (before.bridged
				? fingerprintDifference(before.printLoose, fingerprint(doc, roots, THEME_ATTRIBUTES))
				: fingerprintDifference(before.print, fingerprint(doc, roots))),
			['unreadable'],
		);
		// What the page's own parts change as they draw themselves again (the resize above, a colour mode put back): compared once quiet.
		const later = fields.filter((field) => REDRAWN.includes(field));
		const atOnce = fields.filter((field) => !later.includes(field));
		if (atOnce.length > 0 || undone.failed.length > 0 || leftovers > 0) {
			view.log.issue('restore-mismatch', 'error', { fields: atOnce, failed: undone.failed, leftovers });
		}
		if (later.length > 0) attempt(() => checkWhenQuiet(roots, before.printLoose), null);
		// Last, once the page given back was compared: what a box does on being told is the page's own doing.
		const told = attempt(() => endCutShort(doc, win), 0);
		// (A page that the browser has paused for a print a script began hears no event the page sends itself
		// (paused.js), and the box stayed half-way on the reader's page: by test. The boxes are told once more
		// when the pause is over: two frames on, not at once. The frames the pause held back come first, and a
		// box whose opening had only been asked for is given its height in one of them; told before that, it
		// kept that height for good, and no longer followed its text (by test). One that did hear no longer
		// reads half-way, one whose animation runs by then is left to it, and where an edition is on again by
		// then, its own leaving tells them. Left as it is: the same box pressed again by the reader within those
		// two frames, some 20 ms after the print's dialog has gone, takes this telling for the end of its new
		// opening and keeps a fixed height until it is shut and opened once more. A key that a tool aimed at that
		// instant hit it in 3 of 20 presses. A third telling two frames later cured it on a copy and took the
		// opening's animation with it: not built in.)
		if (told > 0) {
			const again = () => {
				if (!stay) attempt(() => endCutShort(doc, win, true), 0);
			};
			attempt(() => (typeof win.requestAnimationFrame === 'function' ? win.requestAnimationFrame(() => win.requestAnimationFrame(again)) : win.setTimeout(again, 0)), null);
		}
		view.log.step('restore', now() - started, { undone: undone.undone, failed: undone.failed.length, leftovers, ...(later.length > 0 ? { later } : {}), ...(told > 0 ? { told } : {}) });
		before = null;
	}

	/** Logs the selectors this page should match and does not (selector-drift), once per enter. */
	function logDrift() {
		if (drift === null) drift = checkSelectors(doc);
		for (const { name, selector, needs } of drift) view.log.issue('selector-drift', 'warn', { name, selector, needs });
	}

	/** What has come of the faces that were on their way while something was measured (faces.js > createArrivals). */
	const arrivals = createArrivals();

	/** The faces that are awaited now, noted for cameOf(); null where the browser cannot list its faces. */
	const noted = () => attempt(() => arrivals.note(doc), null);

	/**
	 * The names of those of a note's faces, awaited while something was measured, that have COME since (A COUNT
	 * IN A STAND-IN says how that is known).
	 */
	const cameOf = (note) => (note ? attempt(() => arrivals.since(note), []) : []);
	const cameSince = (note) => cameOf(note).length > 0;

	/** The pictures of the article that are on their way now, noted for cameOfPictures() (A COUNT WITHOUT A PICTURE). */
	const awayNow = () => (stay ? attempt(() => picturesAway(stay.roots), []) : []);
	/** How many of a note's pictures have come since it was taken. */
	const cameOfPictures = (note) => (note && note.length > 0 ? attempt(() => picturesCame(note), 0) : 0);
	/** The pictures of both of the stay's notes, each once: on their way when the pieces had run, or when the settle had ended. */
	const awayNoted = () => [...new Set([...(stay.away || []), ...(stay.countedAway || [])])];
	/** True where more of what ready() makes is there than the stay's pieces had when they ran (WHAT CAME AFTER THE PIECES). */
	const moreReady = () => Boolean(stay) && attempt(() => readyNow(stay.ctx), 0) > stay.readyAt;
	/** The height of the text's box as laid out (a document that cannot say gives the box as drawn); 0 where it cannot be read. */
	const textHeight = (of = stay) => attempt(() => { const { text } = of.roots; const laid = text.offsetHeight; return typeof laid === 'number' ? laid : text.getBoundingClientRect().height; }, 0);
	/**
	 * True where the page stands without sheets and its text has another height than the engine left it with
	 * (`leftDown`: noted when the pieces had run, and after every count that left no sheets up; null while sheets
	 * are up or the engine does not know). Nothing of the engine's is done to the page in between, so that is
	 * the page's doing (a part that came, or one that grew, whose form had judged it by the size it had). Under
	 * sheets the watch goes by the height the text has there (changedUnder). WHAT CAME WHILE NOBODY WATCHED.
	 */
	const cameUnseen = (of = stay) => Boolean(of) && typeof of.leftDown === 'number' && Math.abs(textHeight(of) - of.leftDown) >= CHANGED_LEAST_PX;
	/** True where a face or a picture has come that the stay's pieces or its count were made without, or more of what ready() makes, or the page changed under the edition. */
	const stale = () => cameSince(stay.standIns) || cameSince(stay.countedIn) || cameOfPictures(stay.away) > 0 || cameOfPictures(stay.countedAway) > 0 || moreReady() || stay.outside;
	/** True where the count that stands ended with a face or a picture on its way. */
	const countedShort = () => Boolean(stay && ((stay.countedIn && Array.isArray(stay.countedIn.names) && stay.countedIn.names.length > 0) || (stay.countedAway && stay.countedAway.length > 0)));

	/** What a wait with a limit has given up on, for this page view (NOT WAITED FOR TWICE). */
	const givenUp = { faces: new Set(), pictures: new WeakSet() };

	/** What the log says of the stay as it was dressed. */
	const dressing = () => ({ studio: stay.mode.studio, changes: stay.frame.size + stay.ledger.size });

	/**
	 * The pieces' work on the page whose frame is dressed, with a context and a ledger of their own: so what they
	 * wrote can be taken back and written again while the frame stays (piecesAgain).
	 */
	function dress() {
		const { roots, options, mode, facts } = stay;
		const ledger = createLedger();
		const ctx = createContext({ engine, view, roots, options, ledger, facts });
		ctx.only = mode.only;
		// (the faces a measure sees on their way while its layout stands: measure/settle.js > measurer)
		ctx.onWay = (faces) => arrivals.heed(faces);
		stay.ledger = ledger;
		stay.ctx = ctx;
		// (what the pieces tell of the page is told by this run of them alone: the codes as well, which a second run counted twice)
		Object.assign(facts, { forms: {}, steps: {}, strips: [], docs: [], fixedLeftOut: [], codes: undefined });
		facts.has = ctx.safe('page-facts', () => describePage(roots, win), null);
		ctx.safe('heading-space', () => plainHeadingSpace(ctx));
		// (what ready() had made when the pieces ran: once more of it is there, the page can show more: moreReady)
		stay.readyAt = attempt(() => readyNow(ctx), 0);
		runApply(ctx, parts.lists);
		logDrift();
		ctx.safe('detectors', () => parts.afterEnter(ctx));
		markStudio(ctx, mode);
		stay.titleLeft = doc.title;
		// (A face on its way now was called for by a layout the pieces asked for: they measured its stand-in.)
		stay.standIns = noted();
		// (and a picture on its way now is one the pieces fitted without its shape)
		stay.away = awayNow();
		// (how tall the text is now that the pieces have run: another height at the stay's first count is the
		// page's doing: WHAT CAME WHILE NOBODY WATCHED)
		stay.leftDown = textHeight();
	}

	/**
	 * The pieces once more, where they measured the page while a face of its type was on its way and that face has
	 * come since. A browser asks for a face only when a layout needs it, and sets the text in the next family of the
	 * stack until it is there: the first stay that calls for one (the ink saver's semibold for a listing's keywords,
	 * say) has every length the pieces go by from that family. A listing of 22 rows was 311px tall so and 304 in its
	 * own face, with the limit for a listing kept whole between the two: the first count in the ink saver let it
	 * break, and every later one kept it whole. (A face whose file failed, or that the browser let go, has not come:
	 * the pieces do not run for it.) Only what the pieces wrote is taken back. The frame stays, and with it the colour
	 * mode, which the site's shell would otherwise switch to and fro once more. Never throws: where the page cannot be
	 * dressed again the edition is taken off, as where it could not be put on.
	 * The same where more of what ready() makes is there than the pieces had (WHAT CAME AFTER THE PIECES): `made`.
	 * And where the page's own parts came after the pieces (THE PAGE CHANGED UNDER THE EDITION): `changed`.
	 */
	function piecesAgain() {
		const came = cameOf(stay.standIns);
		const pictures = cameOfPictures(awayNoted());
		const made = moreReady();
		const changed = stay.outside;
		stay.outside = false;
		if (came.length === 0 && pictures === 0 && !made && !changed) return;
		const started = now();
		const undone = stay.ledger.restore();
		// (what was waited for before the pieces ran again stays told: the faces, and what the choices asked for by name)
		view.log.newRun(['enter', 'faces', 'asked', 'early']);
		if (undone.failed.length > 0) view.log.issue('restore-mismatch', 'error', { failed: undone.failed, during: 'count' });
		try {
			dress();
			view.log.step('enter', now() - started, { ...dressing(), again: came.slice(0, FACES_NAMED), ...(pictures > 0 ? { pictures } : {}), ...(made ? { made: true } : {}), ...(changed ? { changed: true } : {}) });
		} catch (error) {
			leave();
			view.log.issue('failed:enter', 'error', { message: messageOf(error) });
		}
	}

	function enter(opts, how) {
		const started = now();
		if (!isHydrated(doc)) return restingFacts('not-hydrated');
		// While the edition is on (every choice in the options step enters again), the roots are the ones this stay found
		// while the page rested. Read again now, a post's title header would be missed: the title block stands between it
		// and the text (page.js findRoots), and the sheet would lose its title block.
		const roots = stay ? stay.roots : findRoots(doc);
		if (!roots) return restingFacts('no-article');
		const mode = { studio: how && how.studio === 'tall' ? 'tall' : Boolean(how && how.studio), only: how && Array.isArray(how.only) ? how.only.map(String) : null };
		// (The options in force, given back as they are, stay the same object: whoever waits for a count of them
		// tells by it that nothing was chosen since: dressAgain().)
		const options = stay && opts === stay.options ? opts : normalize(opts === undefined || opts === null ? session.load() : opts, siteDefaults);
		const was = stay ? stay.options : null;
		// (what the stay that goes had not yet taken off its first wait for files, where the engine itself puts the
		// edition on again with the same choices: ONE LIMIT FOR AN OPENING)
		const carried = stay && opts === stay.options ? stay.spent : 0;
		if (stay) undress();
		else before = snapshot(roots, how && 'focus' in how ? how.focus : undefined);
		view.log.newRun();
		// (a note that no enter took in the go it was written in is of an opening that was called off: nobody's)
		if (early && now() - early.at > EARLY_NOTE_MS) early = null;
		// (the wait before this dressing, told with the run it was for: prepared())
		if (early) view.log.step('early', early.ms, { awaited: early.awaited, left: early.left });
		// (and taken off the first wait for files of the stay that begins: ONE LIMIT FOR AN OPENING. A stay the
		// engine itself begins in the place of one that had not made that wait yet, with what its choices asked for
		// by name, takes it over: it is the same opening.)
		const waitedEarly = early ? early.ms : carried;
		early = null;
		stays += 1;
		const frame = createLedger();
		const facts = {
			entered: false,
			reason: null,
			error: null,
			kind: roots.kind,
			options,
			preset: presetOf(options, siteDefaults),
			studio: mode.studio,
			tone: null,
			has: null,
			forms: {},
			steps: {},
			strips: [],
			docs: [],
			fixedLeftOut: [],
			count: null,
			ms: 0,
		};
		if (mode.only) facts.only = mode.only;
		// (The frame has a ledger of its own, under the pieces': dress() puts theirs, and their context, in its place here.)
		const ctx = createContext({ engine, view, roots, options, ledger: frame, facts });
		let end = null;
		const over = new Promise((resolve) => { end = resolve; });
		stay = { frame, ledger: frame, ctx, roots, options, was, mode, facts, counted: null, measured: null, titleLeft: null, quiet: null, standIns: null, countedIn: null, away: null, countedAway: null, readyAt: 0, asked: undefined, over, end, watch: null, outside: false, changes: 0, spent: waitedEarly, leftDown: null, leftUp: null, unwatched: false };
		view.roots = roots;
		let failure = null;
		try {
			if (!before.unmute) before.unmute = muteWindowScroll(win, doc);
			const dressed = dressFrame(ctx, mode, before.theme);
			facts.tone = dressed.tone;
			if (before) before.bridged = dressed.tone === 'bridge';
			stay.quiet = dressed.quiet;
			// (the page at paper's scale from here on, for what the pieces read as they run: measure/scale.js > FROM WHEN)
			ctx.safe('paper-scale', () => holdPaperScale(ctx));
			dress();
			facts.entered = true;
		} catch (error) {
			failure = error;
		} finally {
			// Complete or untouched: an edition that did not come to its end is taken off again.
			if (!facts.entered) leave();
		}
		if (!facts.entered) {
			view.log.issue('failed:enter', 'error', { message: messageOf(failure) });
			return restingFacts('failed', failure);
		}
		facts.ms = tenths(now() - started);
		view.log.note('tone', facts.tone);
		view.log.step('enter', now() - started, dressing());
		return facts;
	}

	/**
	 * THE PAGE CHANGED UNDER THE EDITION: a promise for it, for whoever shows the count; null where nothing can be
	 * told (the edition off, a browser without ResizeObserver). One watch for a stay at a time: asked again while it
	 * stands, the same promise. It goes by the height the text had under the sheets the reader was last shown
	 * (`leftUp`): what came before it was asked is a change too. A stay that has told CHANGED_MOST times is told
	 * only of a page at rest (the header).
	 */
	function changedUnder() {
		const from = stay;
		const Observer = win.ResizeObserver;
		if (!from || typeof Observer !== 'function') return null;
		if (from.watch) return from.watch.told;
		// (past what a stay tells as it comes: only a page at rest, and each telling doubles the rest asked for)
		const patient = from.changes >= CHANGED_MOST;
		const stillFor = patient ? Math.min(CHANGED_REST_MOST_MS, CHANGED_REST_MS * 2 ** (from.changes - CHANGED_MOST)) : CHANGED_STILL_MS;
		const { text } = from.roots;
		const heightOf = () => textHeight(from);
		// (the height under the sheets the reader was last shown: noted as that count ended, or by the first watch
		// under sheets that came up another way, and the same for every watch until the next count that is
		// shown: WHAT CAME WHILE NOBODY WATCHED)
		if (typeof from.leftUp !== 'number') from.leftUp = heightOf();
		const first = from.leftUp;
		// (or the page was found changed before these sheets went up, puttingUp(): no count has taken that in)
		const movedNow = () => from.outside === true || Math.abs(heightOf() - first) >= CHANGED_LEAST_PX;
		const watch = { told: null, end: null, moved: false };
		watch.told = new Promise((resolve) => {
			let still = null;
			let limit = null;
			let observer = null;
			let over = false;
			// (the change was left to the wait for the files, once: tell() looks again when that wait has had its time)
			let lent = false;
			const rest = () => {
				win.clearTimeout(still);
				win.clearTimeout(limit);
				still = null;
				limit = null;
			};
			watch.end = (value) => {
				if (over) return;
				over = true;
				attempt(() => observer.disconnect(), null);
				rest();
				if (from.watch === watch) from.watch = null;
				resolve(value);
			};
			const tell = () => {
				if (stay !== from) {
					watch.end(false);
					return;
				}
				// (back at the height it had while it was left to the files: nothing to tell of, and the watch hears on)
				if (!watch.moved) {
					lent = false;
					rest();
					return;
				}
				// (A FILE THAT CAME IS NOT THE PAGE'S DOING: see the header)
				if (!lent && (cameSince(from.standIns) || cameSince(from.countedIn) || cameOfPictures(awayNoted()) > 0)) {
					lent = true;
					rest();
					still = win.setTimeout(tell, CHANGED_LIMIT_MS);
					return;
				}
				if (!lent) from.changes += 1;
				from.outside = true;
				watch.end(true);
			};
			observer = new Observer(() => {
				if (over) return;
				if (stay !== from) {
					watch.end(false);
					return;
				}
				// (the browser tells of the box as it is when the watch begins, too: that is no change, unless
				// the page is another one than the count left)
				watch.moved = movedNow();
				if (lent) return;
				win.clearTimeout(still);
				still = null;
				if (!watch.moved) {
					// (back at the height it had: nothing to tell of)
					win.clearTimeout(limit);
					limit = null;
					return;
				}
				still = win.setTimeout(tell, stillFor);
				// (parts that come one after the other are one change, told CHANGED_LIMIT_MS after the first
				// at the latest; not past CHANGED_MOST, where only a page at rest is told of)
				if (!patient && limit === null) limit = win.setTimeout(tell, CHANGED_LIMIT_MS);
			});
			observer.observe(text);
		});
		from.watch = watch;
		from.over.then(() => watch.end(false));
		return watch.told;
	}

	/** The watch of the page ends with the sheets it was asked under: a change it saw and did not tell of is the next count's. */
	function watchOver() {
		if (!stay || !stay.watch) return;
		if (stay.watch.moved) stay.outside = true;
		stay.watch.end(false);
	}

	function count({ fresh = false, show = true } = {}) {
		if (!stay) return { ...NO_COUNT, error: 'not-entered' };
		// (A PRINT THE PREVIEW HAS NOT HEARD OF: one that began before the options step's edition was on, when the
		// preview had nothing on the page, and that the browser may not have laid out yet. Told now, once, by
		// whichever count first finds a preview, the standing one given back included: it lays nothing out until
		// that print is over, and shows the sheets then. See PRINT EVENTS.)
		const since = engine.printSince;
		if (typeof since === 'number' && view.printTold !== since && now() - since < PRINT_WAIT_MS && view.taker && typeof view.taker.before === 'function') {
			view.printTold = since;
			attempt(() => view.taker.before(), null);
		}
		// (THE PAGE CHANGED UNDER THE EDITION: a change the watch has seen and not told of yet makes a count due,
		// and so does what came while the page stood without sheets, after the dressing or after a count that
		// nobody was shown; and where nobody can say what came, the sheets down for a print since the count
		// before this one, the count is made as if something had: WHAT CAME WHILE NOBODY WATCHED)
		if ((stay.watch && stay.watch.moved) || cameUnseen() || stay.unwatched) stay.outside = true;
		// (WHAT CAME BESIDE THE TEXT is marked as no part of the edition before anything is counted or printed)
		const beside = attempt(() => markLate({ doc, ledger: stay.frame, root: stay.ctx.root, text: stay.ctx.text, header: stay.ctx.header }), 0);
		if (beside > 0) view.log.step('beside', 0, { off: beside });
		// (A COUNT IN A STAND-IN, A COUNT WITHOUT A PICTURE: the count that stands is given as it is, unless a face
		// or a picture has come since that it was made without. The watch stands on with the sheets, but for a
		// print's count, which nobody is shown: the preview has taken them down for the print.)
		if (stay.counted && !fresh && !stale()) {
			if (!show) {
				watchOver();
				// (the page stands without sheets from here, and nobody has noted how tall: `unwatched`, until
				// the preview puts the sheets up again or a count is made)
				if (typeof stay.leftDown !== 'number') stay.unwatched = true;
			}
			return stay.counted;
		}
		// (a count is made: the sheets come down, and it is of the page as it is now)
		watchOver();
		// (What the reader is shown next is this count's. The height under its sheets is noted below where it puts
		// them up; where it leaves none up, a print's count, the height the page has without: WHAT CAME WHILE
		// NOBODY WATCHED.)
		stay.leftUp = null;
		stay.leftDown = null;
		stay.unwatched = false;
		const earlier = stay.counted;
		// (THE SHEETS DOWN FIRST, where the preview shows those of the count before: see the header.)
		if (earlier && view.taker && typeof view.taker.down === 'function') attempt(() => view.taker.down(), null);
		// (What the detectors ask of the page as it is laid out is read first, with the page as on screen: the
		// settle may leave its layout up, under the print rules. A layout an earlier count left up is taken
		// away before that reading, as the settle would take it away a moment later: read under it, a picture
		// in a part that screen and paper show differently was judged by its paper box.)
		if (earlier && typeof parts.unshow === 'function') attempt(() => parts.unshow(stay.ctx), null);
		piecesAgain();
		if (!stay) return { ...NO_COUNT, error: 'not-entered' };
		const { ctx } = stay;
		const seen = typeof parts.beforeCount === 'function' ? ctx.safe('detectors', () => parts.beforeCount(ctx), null) : null;
		// The preview, when it would show the sheets of this count: asked before the settle, given its layout after.
		// (Asked before a count that nobody is shown as well, a print's: the preview makes its one entry in the stay's
		// ledger as it is asked, and it has to stand there before the settle begins. See THE PREVIEW'S ENTRY FIRST.)
		const wanted = Boolean(view.taker && attempt(() => view.taker.wants(ctx), false));
		const taker = show && wanted ? view.taker : null;
		const started = now();
		const result = ctx.safe('settle', () => parts.settle(ctx, taker ? { show: true } : {}), null);
		const ms = tenths(now() - started);
		// (the faces on their way as the settle ends: it went by their stand-ins; and the pictures: it went without them)
		stay.countedIn = noted();
		stay.countedAway = awayNow();
		const kept = result && result.shown ? result.shown : null;
		if (result) {
			if (kept) delete result.shown;
			// (A page made again from the notes of an earlier settle was not asked about anew. What that settle told of
			// its last sheet and its spaces is true of this count too, and is told again, marked as such: the report of
			// such a count said nothing of them, and of a list in two columns nobody could read why.)
			if (result.again) for (const { name, data } of attempt(() => parts.told(ctx), [])) view.log.step(name, 0, { ...data, toldAgain: true });
			stay.measured = result;
			stay.counted = Object.freeze({ sheets: result.sheets, exact: result.exact, rounds: result.rounds, converged: result.converged, holes: result.holes, ms });
			if (earlier && !earlier.error && earlier.sheets !== result.sheets) {
				view.log.issue('count-changed', 'warn', { was: earlier.sheets, now: result.sheets });
			}
			ctx.safe('detectors', () => parts.afterCount(ctx, result, seen));
		} else {
			stay.measured = null;
			stay.counted = Object.freeze({ ...NO_COUNT, ms, error: 'failed:settle' });
		}
		stay.facts.count = stay.counted;
		view.log.step('settle', ms, { sheets: stay.counted.sheets, rounds: stay.counted.rounds, converged: stay.counted.converged });
		// Last, the count's own layout to the preview (it reads the count just written). A layout nobody
		// shows after all is taken away as a measure that ends takes its own away.
		if (kept) {
			const counted = stay.counted;
			const taken = attempt(() => Boolean(taker.take(ctx, { ...result, ...kept })), false);
			if (!taken) {
				attempt(() => (typeof parts.unshow === 'function' ? parts.unshow(ctx) : null), null);
				// (no sheets are up after all: a watch that began as they were handed over has nothing to stand under)
				if (stay && stay.counted === counted) {
					watchOver();
					stay.leftUp = null;
					stay.leftDown = textHeight();
				}
			}
			// (the height the text has under this count's sheets, for a watch that begins later: taken here,
			// with the sheets up and nothing of the engine's left to do)
			else if (stay && stay.counted === counted) stay.leftUp = textHeight();
			return counted;
		}
		// (No sheets are up: the height the page is left with, for whoever counts or puts sheets up next. The
		// page is laid out as the count ends, so the reading costs nothing, by measure.)
		stay.leftDown = textHeight();
		return stay.counted;
	}

	/**
	 * The preview is about to put the sheets up by a layout of its own, for the count that stands (after a print,
	 * or where a count's layout was not taken). Where the page stands without sheets as the engine left it, another
	 * height is the page's doing: the watch that begins under these sheets tells of it at once. The height under
	 * the sheets that were shown before a print whose count stood is kept, and that watch goes by it as well.
	 * WHAT CAME WHILE NOBODY WATCHED.
	 */
	function puttingUp() {
		if (!stay) return;
		// (under sheets again: what came since those before the print is the watch's to tell, by `leftUp`)
		stay.unwatched = false;
		if (typeof stay.leftDown !== 'number') return;
		if (cameUnseen()) stay.outside = true;
		stay.leftDown = null;
	}

	/**
	 * A print begins while the preview's sheets are up: asked by the engine before the preview takes them down for
	 * it. A part that came in this very task has moved the text, and no observer has had its turn (they speak as
	 * the browser draws its next frame, and a print does not wait for one): another height under the sheets than
	 * they went up with (`leftUp`) makes the print's count due, with the pieces run again. On a page that is as
	 * it was the reading costs nothing, its layout stands. Asked only where the preview says that its sheets are
	 * up. WHAT CAME WHILE NOBODY WATCHED.
	 */
	function printBegins() {
		if (!stay || typeof stay.leftUp !== 'number') return;
		const { taker } = view;
		if (!taker || !taker.state || taker.state.open !== true) return;
		if (Math.abs(textHeight() - stay.leftUp) >= CHANGED_LEAST_PX) stay.outside = true;
	}

	/** Runs one synchronous phase; print events that arrive meanwhile are a piece's own. */
	const phase = (run) => (...args) => {
		engine.busy += 1;
		try {
			return run(...args);
		} finally {
			engine.busy -= 1;
		}
	};

	/**
	 * DRESSED UNDER A PRINT ON ITS WAY (see PRINT EVENTS): the browser has sent beforeprint and not afterprint
	 * yet, and lays the page out for the print whenever its own wait is over, between two of the page's tasks.
	 * A page that is dressed in that time is counted in the same go, before the task ends. `facts`: what enter()
	 * gave, given back as it is.
	 */
	const underPrint = (facts) => {
		const since = engine.printSince;
		if (facts && facts.entered && stay && typeof since === 'number' && now() - since < PRINT_WAIT_MS) attempt(() => count({ show: false }), null);
		return facts;
	};

	/** The context of what is prepared beside the page: with no ledger, nothing on it can change. */
	const preparing = (roots, options) => createContext({ engine, view, roots, options, ledger: null, facts: restingFacts() });

	/** The edition off and on again with the choices in force, now that something was made for them. */
	const dressAgain = phase(() => {
		// (What the preview shows was laid out from the edition that goes: down first, as before every change of options.)
		if (view.taker && typeof view.taker.down === 'function') attempt(() => view.taker.down(), null);
		return underPrint(enter(stay.options, stay.mode));
	});

	/**
	 * What the choices in force ask for and is not there yet, as a promise that is kept once the edition stands
	 * with it (or without it, its time being up), or null where nothing is waited for: see faces() at the top.
	 */
	function askedFor() {
		if (!stay) return null;
		if (stay.asked === undefined) {
			const waiting = stay;
			const started = now();
			const ctx = preparing(stay.roots, stay.options);
			ctx.only = stay.mode.only;
			const was = stay.was && preparing(stay.roots, stay.was);
			const work = attempt(() => runAsked(ctx, parts.lists, was), null);
			stay.asked = work && work.then(() => {
				waiting.asked = null;
				if (stay !== waiting) return;
				const { entered } = dressAgain();
				view.log.step('asked', now() - started, { entered });
			});
		}
		return stay.asked;
	}

	/**
	 * The same until nothing is waited for any more: a choice made meanwhile ends the wait for what the one before it
	 * asked for, and may ask for something itself. It ends with the edition it was begun in (`stayedFrom`), whatever is
	 * asked for once the reader opened it again.
	 */
	function whenAsked(stayedFrom = before) {
		const wait = before === stayedFrom ? askedFor() : null;
		return wait && Promise.race([wait, stay.over]).then(() => whenAsked(stayedFrom));
	}

	/**
	 * What ready() makes and is on its way still, for a patient wait: a promise that is kept once one of them has
	 * come to an end and the others have had the registry's limit to do the same (runLate), with whether more is
	 * there than the pieces had (`pieces`: 1, else 0: it failed, ran out of its own time, or the edition is off or
	 * another one by then); null where none is on its way. One that ran out of its own time is on its way still:
	 * whoever is told 0 and asks again waits for its work. Nothing on the page changes here: whoever is told 1
	 * counts afresh, and the count runs the pieces again (WHAT CAME AFTER THE PIECES). It reads the page view's
	 * records and nothing of the page.
	 */
	function lateThere() {
		const late = attempt(() => runLate(stay.ctx), null);
		if (!late) return null;
		const from = before;
		const started = now();
		return late.then(() => ({ faces: [], waited: now() - started, late: false, came: [], pieces: stay && before === from && moreReady() ? 1 : 0 }));
	}

	/**
	 * The limit of a wait for files that has one (ONE LIMIT FOR AN OPENING): the faces' own, less what the wait
	 * before this stay's dressing took, for the first such wait of the stay, whether it finds something to wait
	 * for or not (the count of the opening asks first); the whole limit for every wait after it.
	 */
	function limitLeft() {
		const spent = stay.spent;
		stay.spent = 0;
		return Math.max(FILES_LEAST_MS, FACES_LIMIT_MS - spent);
	}

	/**
	 * The faces and the pictures that are on their way, waited for and logged, or null: { faces, waited, late,
	 * came, pictures }. A patient wait is also ended by a ready() that has come to its end (lateThere above:
	 * `pieces`). `patient`: however long the first file takes, and then no longer than the limit for the
	 * rest (faces.js, `arrival`); the answer names what came, and it is the answer of whichever of the two had
	 * something first (a face that never answers must not keep a picture's count back, nor the other way
	 * round): the caller asks again for the rest. With a limit, both are waited for together, and what the
	 * limit ran out on is not waited for again by such a wait (NOT WAITED FOR TWICE).
	 */
	function facesThere(patient = false) {
		if (!stay) return null;
		const from = before;
		const limit = patient ? null : limitLeft();
		const faces = attempt(() => whenFaces(win, doc, patient ? { limit: null, arrival: true } : { limit, skip: (name) => givenUp.faces.has(name) }), null);
		const pictures = attempt(() => whenPictures(win, stay.roots, patient ? { limit: null, arrival: true } : { limit, skip: (picture) => givenUp.pictures.has(picture) }), null);
		const pieces = patient ? lateThere() : null;
		if (!faces && !pictures && !pieces) return null;
		// (the faces' own answer as it is: `pictures` is on it only where pictures were waited for)
		const ofFaces = (result) => result;
		const ofPictures = (result) => ({ faces: [], waited: result.waited, late: result.late, came: [], pictures: { awaited: result.pictures, came: result.came } });
		const told = (result) => {
			view.log.step('faces', result.waited, {
				faces: result.faces.slice(0, FACES_NAMED),
				late: result.late,
				...(patient ? { came: (result.came || []).length } : {}),
				...(result.pictures ? { pictures: result.pictures.awaited, picturesCame: result.pictures.came } : {}),
				...(result.pieces !== undefined ? { pieces: result.pieces } : {}),
			});
			return result;
		};
		// (A COUNT WITHOUT A PICTURE: an answer with nothing come is completed with what has come since the stay's notes.
		// And with what ready() has made since the pieces ran: the wait for that goes on for the others once the
		// first has come (runLate), so where a face's or a picture's wait ended first with nothing, the answer said
		// nothing of it, the next wait found it no longer on its way, and the step never counted for it.)
		const heard = (result) => {
			if (!stay || result.came.length > 0 || (result.pictures && result.pictures.came > 0) || result.pieces > 0) return result;
			const names = [...new Set([...cameOf(stay.standIns), ...cameOf(stay.countedIn)])];
			const shapes = cameOfPictures(awayNoted());
			const made = patient && before === from && moreReady() ? 1 : 0;
			return names.length === 0 && shapes === 0 && made === 0 ? result : { ...result, came: names, ...(shapes > 0 ? { pictures: { awaited: shapes, came: shapes } } : {}), ...(made > 0 ? { pieces: made } : {}) };
		};
		if (patient) return Promise.race([faces && faces.then(ofFaces), pictures && pictures.then(ofPictures), pieces].filter(Boolean)).then(heard).then(told);
		return Promise.all([faces, pictures]).then(([face, picture]) => {
			if (face && face.late) for (const name of face.faces) if (!face.came.includes(name)) givenUp.faces.add(name);
			if (picture && picture.late) for (const one of picture.left || []) givenUp.pictures.add(one);
			const both = face ? ofFaces(face) : ofPictures(picture);
			if (face && picture) Object.assign(both, { waited: Math.max(face.waited, picture.waited), late: face.late || picture.late, pictures: { awaited: picture.pictures, came: picture.came } });
			return told(both);
		});
	}

	/**
	 * Whether something has come that the count that stands was made without, as a promise: asked once the thread
	 * was let go, then every HEAR_EVERY_MS, HEAR_ASKS times in all (the browser tells meanwhile what came while the
	 * thread was held), and kept as soon as the answer is yes. False where the edition went meanwhile.
	 */
	const heardSince = (stayedFrom) => new Promise((resolve) => {
		const ask = (left) => {
			if (!stay || before !== stayedFrom) resolve(false);
			else if (stale()) resolve(true);
			else if (left < 1) resolve(false);
			else win.setTimeout(() => ask(left - 1), HEAR_EVERY_MS);
		};
		win.setTimeout(() => ask(HEAR_ASKS - 1), 0);
	});

	/**
	 * After a print's count that ended with a face or a picture on its way: lets the browser hear what came under
	 * the count, and counts again where something did, `rounds` more counts at most (WHAT CAME UNDER A PRINT'S
	 * COUNT). Kept in the same go where the count ended with nothing on its way.
	 */
	function heardThenCounted(stayedFrom, rounds) {
		if (!countedShort() || rounds < 1) return undefined;
		return heardSince(stayedFrom).then((came) => {
			if (!came || !stay || before !== stayedFrom) return undefined;
			edition.count();
			return heardThenCounted(stayedFrom, rounds - 1);
		});
	}

	/** The page's load event, as a promise, while the page is still loading; null once it has loaded (A PRINT BEFORE THE PAGE HAS LOADED). */
	const whenLoaded = () => (doc.readyState === 'loading' || doc.readyState === 'interactive' ? new Promise((resolve) => { win.addEventListener('load', () => resolve(), { once: true }); }) : null);

	const edition = {
		ready() {
			return whenHydrated(doc, win)
				.then(() => {
					const roots = findRoots(doc);
					if (!roots) return NO_READY;
					const started = now();
					// (At every page view: a stylesheet that comes late with a face of its own, a code editor's, can have
					// the browser make every face of the document anew, and those no screen uses are gone then.)
					attempt(() => askAhead(doc), 0);
					const options = stay ? stay.options : sessionOptions();
					return runReady(preparing(roots, options), parts.lists).then((result) => {
						view.log.step('ready', now() - started, result);
						return result;
					});
				})
				.catch((error) => {
					view.log.issue('failed:ready', 'error', { message: messageOf(error) });
					return NO_READY;
				});
		},

		/**
		 * What ready() makes and is not there yet, begun now where it was not: for whoever can wait before the
		 * edition is put on (see THE PHASES at the top). Null where nothing is waited for, and while the edition is
		 * on; else a promise that is kept, never broken, once it is there or EARLY_LIMIT_MS are over.
		 */
		prepared() {
			if (stay || !isHydrated(doc)) return null;
			const roots = attempt(() => findRoots(doc), null);
			if (!roots) return null;
			const started = now();
			const wait = attempt(() => runEarly(preparing(roots, sessionOptions()), parts.lists), null);
			return wait && wait.then(
				(told) => {
					// (`at`: the note is for the enter that follows in this very go: EARLY_NOTE_MS)
					early = { ms: now() - started, awaited: told.awaited, left: told.left, at: now() };
				},
				() => undefined,
			);
		},

		enter: phase((opts, how) => underPrint(enter(opts, how))),

		apply: phase((patch) => {
			if (!stay) return restingFacts('not-entered');
			const options = withPatch(stay.options, patch, siteDefaults);
			// (what the reader chose, not the whole set: a default stays the build's to say, session.js)
			session.save(chosen(options, siteDefaults));
			const facts = enter(options, stay.mode);
			// (started now, not at the count that follows the reader's last choice: that is time to draw in)
			askedFor();
			return underPrint(facts);
		}),

		count: phase(count),

		/** THE PAGE CHANGED UNDER THE EDITION: a promise that is kept true once it has, false where a count or the stay's end came first; or null. */
		changed() {
			return attempt(changedUnder, null);
		},

		faces({ patient = false } = {}) {
			const asked = whenAsked();
			return asked ? asked.then(() => facesThere(patient)) : facesThere(patient);
		},

		print() {
			if (printing) return printing;
			// (A PRINT BEFORE THE PAGE HAS LOADED: the browser would only note it. Asked again once the page has loaded,
			// unless the edition went or came meanwhile.)
			const loaded = attempt(whenLoaded, null);
			if (loaded) {
				// (pressed again while it waits: the same wait. Pressed for another stay, the step closed and opened
				// meanwhile: that stay's print, and the one before it is called off.)
				if (untilLoaded && untilLoaded.from === before) return untilLoaded.print;
				const mine = { from: before, print: null };
				mine.print = loaded.then(() => {
					if (untilLoaded !== mine) return undefined;
					untilLoaded = null;
					return before === mine.from ? edition.print() : undefined;
				});
				untilLoaded = mine;
				return mine.print;
			}
			const asked = whenAsked();
			// (the faces on their way now, where nothing else is waited for first: with none, and no page to let
			// become quiet, the print goes out in this very go, unless its count ends with something on its way)
			const faces = asked ? null : facesThere();
			if (!asked && !faces && !(stay && stay.quiet)) {
				if (stay) edition.count();
				if (!countedShort()) {
					win.print();
					return undefined;
				}
			}
			const stayedFrom = before;
			const print = Promise.resolve(asked)
				// The faces the edition calls for, with what was asked for there: a count made while one is on its way is a
				// count of its stand-in, and the browser lays the print out in the face once its file is there.
				.then(() => faces || (asked && stay && before === stayedFrom ? facesThere() : null))
				// The site's shell switched the colour mode (tone.js): the page settles, then is counted afresh.
				.then(() => (stay && stay.quiet ? stay.quiet.promise.then(() => true) : false))
				// (A wait that breaks is no reason to print nothing: the page is printed as it stands.)
				.catch(() => false)
				.then((fresh) => {
					// (Left meanwhile, perhaps entered afresh since: this print was called off.)
					if (!stay || before !== stayedFrom) return undefined;
					edition.count({ fresh });
					return heardThenCounted(stayedFrom, PRINT_ROUNDS - 1);
				})
				// (A wait that breaks here is no reason to print nothing either.)
				.catch(() => undefined)
				.then(() => {
					if (!stay || before !== stayedFrom) return;
					win.print();
				})
				.finally(() => { if (printing === print) printing = null; });
			printing = print;
			return print;
		},

		exit: phase(() => {
			if (!stay) return false;
			leave();
			return true;
		}),

		/**
		 * The options step's pager says which sheet an element is on while it shows the sheets
		 * (pager.where); null when it stops. The report asks it (sheetsOf above).
		 */
		showing(where) {
			view.where = typeof where === 'function' ? where : null;
		},

		/**
		 * The options step's pager shows the sheets from a count's own layout: `taker` is { wants(ctx),
		 * take(ctx, layout), down(), before() } (preview/pager.js), or null when it stops. count() asks wants()
		 * before it settles; when the settle left its last layout up, take() is given the settle's result with
		 * what `show` adds (measure/paginate.js) and answers whether the sheets are shown. down() takes them
		 * away before the edition is put on again with what a choice asked for (dressAgain above), and before
		 * a count made while they are shown (THE SHEETS DOWN FIRST); before() is told of a print the browser
		 * begins, ahead of the count for it (PRINT EVENTS). The last two may be left out.
		 */
		taking(taker) {
			// (A preview that begins has heard of no print: the next count tells it of one that is on its way. With
			// what the preview before it was told kept, a step closed and opened again in the browser's wait for a
			// face put its sheets up under that print, and the paper was one sheet with a picture of the step: by test.
			// Where a browser tells no end of a print, a step opened again within that wait has its sheets at the
			// reader's next move or key, not sooner: a timer would put them up under a print dialog that is still open.)
			view.printTold = null;
			view.taker = taker && typeof taker.wants === 'function' && typeof taker.take === 'function' ? taker : null;
		},

		/** Told by the preview before it puts the sheets up by a layout of its own (see puttingUp above). Never throws. */
		puttingUp() {
			attempt(puttingUp, null);
		},

		/** Told by the engine as a print begins, before the preview takes its sheets down (see printBegins above). Never throws. */
		printBegins() {
			attempt(printBegins, null);
		},

		/** The options step's taller panel on a phone, on or off: only the mark on <html> changes. */
		tall(on) {
			if (!stay || !stay.mode.studio) return;
			stay.mode = { ...stay.mode, studio: on ? 'tall' : true };
			stay.facts.studio = stay.mode.studio;
			markStudio(stay.ctx, stay.mode);
		},

		/** The diagnostic report as text (diagnostics/report.js gathers it). */
		report(extra) {
			try {
				const roots = stay ? stay.roots : findRoots(doc);
				const left = stay ? null : view.left || null;
				const options = stay ? stay.options : left ? left.options : sessionOptions();
				return buildReport({
					version: VERSION,
					win,
					doc,
					site: env.site,
					config: env.config,
					caps: engine.caps,
					page: view.page,
					roots,
					options,
					preset: presetOf(options, siteDefaults),
					facts: edition.facts,
					log: view.log,
					measured: stay ? stay.measured : left ? left.measured : null,
					nameOf: (element) => view.log.el(element),
					console: engine.seen.read(),
					sheetsOf,
				}, extra);
			} catch (error) {
				view.log.issue('failed:report', 'error', { message: messageOf(error) });
				return `${REPORT_FIRST_LINE}\nissue\t${JSON.stringify({ code: 'failed:report', severity: 'error', data: { message: messageOf(error) } })}\n`;
			}
		},

		/** True between enter and exit. */
		get entered() {
			return stay !== null;
		},

		/**
		 * True while a synchronous phase of an edition runs (enter, apply, count, exit). A print event that arrives
		 * then is a piece's own (the code editor's form sends them), not a print: the preview asks here, as the
		 * engine's own listeners ask engine.busy.
		 */
		get busy() {
			return engine.busy > 0;
		},

		/**
		 * True while a print that the browser began is on its way, as far as its events tell: its beforeprint has
		 * come, its afterprint has not, and it began less than PRINT_WAIT_MS ago (engine.printSince, by its age: by
		 * then the browser's dialog is up, and a browser that never tells the end leaves the time standing). The
		 * options step asks as it opens: its dialog, drawn under such a print, leaves its modal state at once
		 * (components/PrintEdition/Studio/dom.js > printLift).
		 */
		get printing() {
			const since = engine.printSince;
			return typeof since === 'number' && now() - since < PRINT_WAIT_MS;
		},

		/** What the edition found and did; while it is off, what is known of the page. */
		get facts() {
			return stay ? stay.facts : restingFacts();
		},

		/** The options in use; while the edition is off, the ones a bare print would use. */
		get options() {
			return stay ? stay.options : sessionOptions();
		},

		/** The last settle's full result (measure/settle.js), or null. */
		get measured() {
			return stay ? stay.measured : null;
		},

		/** The context of the stay, for the preview and the diagnostics; null while the edition is off. */
		get ctx() {
			return stay ? stay.ctx : null;
		},

		/** The page view's log (log.js). */
		log: view.log,
	};
	return edition;
}

/**
 * The engine of one window. `given` is the environment: { site, words, config, bridge }.
 * Creating it reads the browser's abilities and touches nothing on the page. `replaced` is for
 * tests only: { lists, settle, afterEnter, afterCount } put their own pieces, measure and
 * detectors in the place of the real ones, so the life cycle is tested without a layout.
 */
export function createEngine(win, given, replaced) {
	const doc = win.document;
	const env = completeEnv(given);
	const engine = {
		version: VERSION,
		win,
		doc,
		env,
		parts: { lists: undefined, settle, afterEnter, beforeCount, afterCount, measure, unshow: unshowWhole, told: toldBefore, ...replaced },
		caps: detectCaps(win),
		session: createSession(() => win.sessionStorage),
		/** The page's errors from the engine's start on, for the report (diagnostics/report.js). */
		seen: watchConsole(win),
		t: null,
		/** Above 0 while a synchronous phase of an edition is running. */
		busy: 0,
		/**
		 * When the print the browser has on began, by the window's clock (ms); null when none is on, as far as its
		 * events tell. (A browser that never tells the end leaves the time standing: whoever reads it goes by its
		 * age. PRINT EVENTS.)
		 */
		printSince: null,
	};

	/**
	 * The page view: { page, cache, log, roots, edition }, or null on a page that does not print. (Also `taker`, the
	 * options step's preview while it stands, and `printTold`: the beginning of the print it was last told of.)
	 */
	let view = null;

	/** The edition a bare print entered, until the print is over; and when that print began, by the window's clock (ms). */
	let transient = null;
	let transientAt = 0;

	let listening = false;

	engine.t = makeT(env.words, {
		lang: env.site.lang,
		onMissing: (key) => {
			if (view) view.log.issue('words-missing', 'warn', { key });
		},
	});

	function openView(page) {
		const fresh = { page: Object.freeze({ ...page }), cache: new Map(), roots: null, log: null, edition: null };
		// (Names are kept while the edition's ledger says the page's shape stands, and never past the script that runs.)
		const name = createNamer({
			still: () => (fresh.edition && fresh.edition.ctx ? fresh.edition.ctx.ledger : null),
			later: (fn) => {
				if (typeof win.queueMicrotask === 'function') win.queueMicrotask(fn);
				else Promise.resolve().then(fn);
			},
		});
		fresh.log = createLog({
			nameOf: (element) => name(element, (fresh.roots || attempt(() => findRoots(doc), null) || {}).text),
			now: () => win.performance.now(),
		});
		fresh.edition = createEdition(engine, fresh);
		return fresh;
	}

	function closeView() {
		view.edition.exit();
		if (transient === view.edition) endTransient();
		view.cache.clear();
		view = null;
	}

	/** Ends a bare print's stay in the edition, once, whichever sign of its end comes first. */
	function endTransient() {
		win.removeEventListener(BACK_AT_THE_PAGE, onBackAtThePage, true);
		if (!transient) return;
		const edition = transient;
		transient = null;
		// (A stay that the options step has entered since is the step's own and ends when the step does. The step
		// is drawn a frame before its edition goes on, and a print the browser starts in that frame, or an earlier
		// one whose end no browser told, would else take the page from under the open step.)
		if (edition.entered && edition.facts.studio) return;
		edition.exit();
	}

	function onBackAtThePage(event) {
		if (!event.isTrusted) return;
		// (too early to tell: the browser may still be waiting for a face before it lays the page out for the print)
		if (win.performance.now() - transientAt < PRINT_WAIT_MS) return;
		endTransient();
	}

	function onBeforePrint() {
		if (engine.busy > 0) return;
		engine.printSince = win.performance.now();
		if (!view) return;
		const { edition } = view;
		// The options step is open, or an earlier print is not over: the edition prints as it stands. (A count
		// made here leaves no layout up for the preview: the browser prints the page when this returns. The
		// preview hears of the print first: its sheets come down, and none are laid out until it is over.)
		if (edition.entered) {
			// (a print of a stay that an earlier print entered, its end not told: this one is waited for from its
			// own beginning. Held against the first one's, a press in its first moments took the edition off the
			// page while the browser could still wait for a face.)
			if (transient === edition) transientAt = win.performance.now();
			// (what came under the sheets in this very task is asked for while they are still up)
			edition.printBegins();
			if (view.taker && typeof view.taker.before === 'function') {
				view.printTold = engine.printSince;
				attempt(() => view.taker.before(), null);
			}
			edition.count({ show: false });
			return;
		}
		// The PDF viewer's own Print button prints the document itself: the edition stands aside.
		if (doc.querySelector(SELECTORS.pdfViewer.ownPrint)) return;
		try {
			if (!edition.enter(null, { studio: false }).entered) return;
			transient = edition;
			transientAt = win.performance.now();
			win.addEventListener(BACK_AT_THE_PAGE, onBackAtThePage, true);
			edition.count({ show: false });
		} catch {
			// Complete or untouched: whatever went wrong, the browser prints the page as it is.
			transient = null;
			edition.exit();
		}
	}

	function onAfterPrint() {
		if (engine.busy > 0) return;
		engine.printSince = null;
		endTransient();
	}

	/** The tone's second listener on each side of a print: one more synchronous commit of the page (tone.js). */
	function settleAfterPrintEvent() {
		if (engine.busy === 0) settleTone(env.bridge);
	}

	return Object.assign(engine, {
		/**
		 * Tells the engine which page is shown: { kind, permalink, title, pluginId, unlisted,
		 * frontMatter }, or null for a page that does not print. A new page ends the old page's
		 * edition and drops everything kept for it; the same page again (the same permalink and
		 * kind, as after a click on an anchor) keeps its page view. Returns the edition or null.
		 */
		setPage(page) {
			const next = page && typeof page === 'object' ? page : null;
			if (view && samePage(view.page, next)) return view.edition;
			if (view) closeView();
			view = next ? openView(next) : null;
			return view ? view.edition : null;
		},

		/** The current page's edition, or null. */
		getEdition() {
			return view ? view.edition : null;
		},

		/**
		 * Answers the browser's print events (see PRINT EVENTS above). Calling it again does nothing. `since`: when a
		 * print began that the browser still has on its way as the engine starts (the window's clock, ms), where
		 * the shell has noted one; else null. (The engine was not there to hear of it. The options step, opened
		 * under it, asks edition.printing: unknown, that print's paper was one sheet with a picture of the step.)
		 */
		installPrintListeners(since = null) {
			if (listening) return;
			listening = true;
			if (typeof since === 'number') engine.printSince = since;
			win.addEventListener('beforeprint', onBeforePrint);
			win.addEventListener('afterprint', onAfterPrint);
			// After the two above, so the browser has run the waiting microtasks in between (tone.js). (In a print that
			// a script began the page is paused, and none runs between two listeners: paused.js.)
			win.addEventListener('beforeprint', settleAfterPrintEvent);
			win.addEventListener('afterprint', settleAfterPrintEvent);
		},
	});
}
