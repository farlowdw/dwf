/**
 * measure/lastsheet.js: a last sheet that holds little. A page that ends a few lines into a new sheet
 * prints a sheet of paper for those lines. Where the page's spaces, a little smaller, bring them back onto
 * the sheet before, they are made smaller: the spaces between and inside the blocks by a factor between
 * FACTOR_LEAST and 1, and the type and the leading of the running text and of tables by a fifth of that
 * (97% at the least). A listing keeps its type and its leading, a picture its size. __tests__/lastsheet.test.mjs
 * covers it.
 *
 * THE LIST OF ADDRESSES BEFORE EITHER. A page with links ends with their list (furniture/links.js), which is
 * the edition's own and no part of the author's page. Where it stands in one column and says that it may stand
 * in more (LIST_MAY: where enough of its addresses still stand on one line each), and so many columns could make
 * the room, it is set so and nothing else changes: no change is smaller. It is tried as a picture is, with the
 * colophon tight, and taken back where it saves no sheet or costs a hole; a picture and the spaces are then asked
 * as of any page. (/docs/dp ended with two of its 22 addresses and the closing lines on a 37th sheet, with its
 * spaces at their least already: nothing was left to give for them.)
 *
 * THE LIST AND THE SPACES TOGETHER. Where neither the list, nor a picture, nor the spaces save the sheet by
 * themselves, the spaces are asked once more with the list in columns, whether or not the list could have made
 * the room alone: what the columns give, the spaces need not, and a sheet comes back that neither brings back
 * alone (a page of seven sheets ended with two addresses and the closing lines on the seventh: the list in two
 * columns left some 60 px over, the spaces at their least 40, both together none). The list is written again
 * wherever the page is taken back (the tries, the settle afresh), and it is in the answer and in the step
 * (`list` beside `factor`). It comes last because it changes the most: a page that its spaces alone save keeps
 * its list in one column, as it did before there was such a list to ask. (Asked first, a post that the spaces
 * save at 88% was saved at 88% all the same, a listing deciding where its sheets end, and had its list in two
 * columns for nothing.) Each way is asked for what it does and none is reckoned from the other: a list in
 * columns should end no lower than in one, but how a browser lays columns out over a sheet's edge is not this
 * file's to know. Not after a measure that failed while the list or a picture was tried, and not for a part's
 * end, which stands before the list. And where the page has holes left, not before the tries against them
 * (WHERE HOLES ARE LEFT).
 *
 * A SHEET SAVED IS THE ANSWER, NOT THE FEWEST SHEETS. The list, a picture, the spaces and the spaces with the
 * list are asked in that order and the first that brings the sheet back ends the asking for it: the mildest
 * change, not the shortest page. On a long page smaller spaces save more than the one sheet as they go (a page
 * of 53 sheets came to 50 at 89%), and the list brings back just the one, with every space and the type as they
 * were: 52. That is the page that is wanted. The spaces are there to bring a few lines back, not to make a page
 * shorter; a reader who wants fewer sheets has Compact. And of the pages a settle afresh gives, the one that is
 * wanted is the mildest that is better and has the sheet that was asked about back, not the shortest (WHICH PAGE
 * IS BETTER). What the list or a picture cannot do for the page is an earlier part's end (THE END OF A PART),
 * which only the spaces bring back: the answer says where there is one that holds little (`parts`), settle.js
 * then asks once more, and the list stands in columns through that asking as well (listSet). The same is said
 * where the page that the list or a picture saved ends on a sheet that holds little once more: a list of 90
 * addresses gives nearly a sheet when it goes into columns, and the page then ended ten addresses into the sheet
 * before (4 of 32 such pages drawn by lot; asked once more, each lost that sheet as well).
 *
 * A PICTURE FIRST. Where the sheet before the last holds a picture that, drawn a little smaller, makes the
 * room (never under the share a hole's repair may draw it at, or what its frame allows: holes.js > tailPicture), the picture
 * gives and nothing else changes: a figure a tenth smaller is the smaller change than a whole page's spaces.
 * (A page that ends with a document's first page drawn large left the line under it and the colophon on a
 * sheet of their own.) It is asked for what is wanted less what a tight colophon gives, and drawn with the
 * colophon tight, as the spaces are tried: the closing lines may stand loose on a last sheet that holds little
 * else (a round of the settle gives them their space back where their sheet has the room: breaks.js >
 * spareTight), and asked for their 15 px as well, a picture that 0.73 of its size would have done had to go
 * under the least share it may be drawn at: 5 sheets where 4 do (1 of 16000 pages drawn by lot).
 *
 * WHAT IS WANTED. What the last sheet holds, less the room at the foot of the sheet before (under its lowest
 * ink and under the floor of the box that ends there), plus the space that what opens the last sheet stands
 * under once it is back: at a sheet's head that space takes no room, behind another block it does (12 px above
 * a paragraph, 27 above a section; a picture asked for the rest without it missed by exactly those). And less
 * what a box that goes on over the edge draws a second time on both sides of it (a note's padding and rule):
 * back in one piece it draws them once (readEnd).
 *
 * THE END OF A PART. A page whose sections each begin a new sheet, or with a break of its author's, ends more
 * than once: every part's last sheet can hold a few lines. The page's last sheet cannot come back over such a
 * break (holes.js > edgeHolds), and nothing is tried for it; an earlier part's can, where it came over its own
 * edge by itself (holes.js > thinEnds), and the same smaller spaces bring it back. So where the last sheet is
 * full enough, or stands behind a break, the part's end that wants the least is what the page is asked to give
 * for. It has no picture drawn smaller and no colophon to tighten: the spaces alone. (With every try refused
 * behind a break, a section that ran two lines over its sheet kept a sheet of paper for them: 21 sheets where
 * the spaces at 89% make 20.)
 *
 * WHICH PAGE IS BETTER. A page settled afresh from smaller spaces can lose a sheet anywhere, and can come to
 * end on a few lines anywhere: what it is worth is not its number of sheets. So every such page is held to one
 * price, in sheets (priceOf): the sheets it has, and for each of its ends that holds little up to SHORT_WEIGHS
 * sheets more. The ends are the earlier parts' (holes.js > thinEnds) and the page's own, unless a break opens
 * its last sheet; an end counts in full where it fills SHORT_FULL of its sheet or less (a line or two), not at
 * all from SHORT_FROM on, and by the square in between (shortness). A page is BETTER than the one that stands
 * where it has fewer sheets and is held to cost less by WORTH of a sheet or more, at no price in holes
 * (HOLES_SLACK), with nothing turned and with no new bare end (below). Of the sheets it saves ONE counts in
 * that (cheaper): the spaces are there to bring a few lines back, and what more they save in paper is no
 * reason for an end that holds less. (One price for every page that is settled afresh FOR A SHEET. The tries
 * against holes keep a page for its holes, and one without a borrowed picture for its sheets, before its
 * price: fewerHoles. And the list in columns or a picture drawn smaller is taken for the sheet it saves and
 * the holes it leaves.)
 *   NO NEW BARE END (bareNew). The price alone buys a saved sheet with a line or two alone on another: an end
 * of SHORT_FULL or less weighs SHORT_WEIGHS sheets and no more, and a sheet saved beside two ends that held a
 * seventh each pays for it. On paper that is the worse page. So a page that has more ends of SHORT_FULL or
 * less (`bare`) than the page it is held against has ends of BARE_NEAR or less (`near`: three lines, as good
 * as bare already) is never the better one for a sheet, nor in the tries against holes for a picture back at
 * its size. Only a hole CLOSED is kept with such an end, and only where the end is the page's own last sheet
 * (fewerHoles: that sheet is asked about next, and a picture or the list may bring the lines back). A line or
 * two alone at the end of an EARLIER PART is asked about by nobody after the tries, so a hole closed for that
 * is no better page.
 *   A bare end in the place of one that was as good as bare is the same page with a sheet fewer, and is taken.
 *   IN RESERVE (spite). Held without exception, the rule cost more than it saved where sections begin new
 * sheets: every section's end is an end that can hold little, and a page with four of them was kept for the
 * sake of one. So a page that is refused for its new bare end ALONE, that would else be the better one by the
 * price, and that has at least RESERVE_ENDS ends fewer that hold LAST_FILL or less than the page that stands,
 * is kept in reserve (the first such page that is settled), and it is the answer where nothing else is
 * better: no other way, the spaces with the list in columns among them (which do not wait for the tries
 * against holes past it), gave a page that is kept. Where holes are left it is taken BEFORE those tries are
 * made: held back until they had kept nothing it was no better on the whole, for a tenth more measures. The
 * looks say which factors could give such a page, and where no look keeps a page the mildest of those factors
 * and the least one are settled at, and none between the two but what is settled afresh all the same where the
 * time buys it (SETTLED AFRESH ALL THE SAME): a third and a fourth settle of the looks' own are more than such
 * a page is worth. The price is RESERVE_ENDS ends in all, however many new bare ends the page has. One short
 * end fewer is no reason: the line alone is the worse end of the two.
 * (A public page of formulas in large type, Compact, on A4 with
 * its sections on new sheets has 22 sheets and two sections that end a seventh into a sheet. With 21 it had
 * one line alone on its twentieth and was held to cost half a sheet less: it has 22. A long public page with
 * everything open had three sheets fewer at 85% and two lines alone on its fourth sheet, where a tenth of a
 * sheet had stood: it keeps the three sheets. And a page of 11 sheets with two ends of three lines each has
 * 10 with one end of two: counted against the bare ends alone it kept the 11. In reserve: the longest public
 * page in small type, Compact, on A4 with everything open and its sections on new sheets kept 124 sheets with
 * four section ends of a fifth of a sheet and less, where 119 sheets have two such ends, one of them two lines:
 * it has the 119. The page of formulas above keeps its 22: one short end fewer for its line alone.)
 * Of the better pages
 *   the answer is one on which the sheet that was asked about is back: it ends the asking, unless a look has
 *      shown ends that weigh less at a factor that is still to come (WHAT A SETTLED PAGE IS HELD AGAINST);
 *   a page to keep is one on which that sheet still holds little. The asking goes on (the next factor, then
 *      the spaces with the list in columns), and where nothing brings that sheet back the page that was kept
 *      is made again from its notes and stands (`gone` in its step: 'another' end that held little is back,
 *      or 'none'). Of two such pages the first stays, which is the milder, unless the later one is held to
 *      cost less by WORTH or more.
 * A page with a sheet fewer that is not better is no page at all: 'it saves a sheet and leaves another that
 * holds little'. (A long public page in large type with its sections on new sheets came to 57 sheets from 58
 * at 95.5%, and three of its sections then ended on a sheet that held a fifteenth: held to cost 62.6 sheets
 * against 59.4, it stands at 58. At 85% the same page has 53 sheets, and ends that hold 16%, 14% and a
 * fifteenth of a sheet where they held 29%, 15% and 15%: 56.2 with every sheet counted, 60.2 with one, and
 * it stands at 58. Another came to 20 from 21, one section then ending on a line where it had
 * filled a fifth of a sheet: it stands at 21. Told apart by a line at a quarter of a sheet, as the ends were
 * before, a sheet that held 2% was no worse than one that held 24%, and one that went from 27% to 24% was a
 * new short sheet.) And where a milder factor has the better page, that is the page: a public page of 79
 * sheets in Compact with the site's face and its sections on new sheets has 75 at 85%, two of them holding a
 * line or two, and 76 at 91.5% with no end under a seventh of a sheet. It has 76.
 *   A page that is kept does not end the asking: it goes on as if nothing had been saved. Past a page that a
 * settle gave which a look had vouched for (`would`), what is tried is a try in the dark and is bought as those
 * are (LAST_TIME). But for what a look vouches for of the very sheet that was asked about: where the page as it
 * stands, laid out at the least factor, is a better page with that sheet back (`back`), the way's settles are
 * made whatever is kept and whatever waits. (A page drawn by lot of 13 sheets lost one at 91% and kept an
 * earlier section's two lines, which the look had back at 85% and the settle there brings back: with a hole
 * left the time bought no settle, and the page stayed at 12 sheets for 11. Another of 10 sheets was kept at 9,
 * and the list with the spaces at 85%, which the look had the last sheet back with, was never settled: 8.)
 * What the time buys past such a page is worth its while now and then, against the look's word: left untried,
 * three page states of 10 480 drawn by lot keep a seventh of a last sheet that the least factor brings back.
 * A page kept from a settle in the dark ends nothing, and what a look vouches for is tried after it as it
 * always was. (A page drawn by lot that the list and the spaces save two sheets of at 85% was kept one sheet
 * shorter, on a seventh of a last sheet, by a settle in the dark that came first and spent the time.)
 *
 * WHAT A LOOK VOUCHES FOR. Before anything is settled the page as it stands is laid out with its spaces at a
 * factor, once, and read as a settled page is: its sheets, where the sheet that was asked about ended up, and
 * what the page so is held to cost. A look that shows a better page vouches for a settle at its factor; one that
 * shows that sheet back on it as well, at the least factor (`back`), vouches for all the way's settles. What a
 * look cannot say is which end a settle brings back: the page it looks at keeps the breaks of the settle that
 * stands, and a settle afresh sets them anew. (Of 67 settles of real page states at a factor whose look had that
 * sheet not back, 25 had it back and 36 more left a better page.) So the looks are after the mildest factor that
 * leaves a better page: the one that is reckoned from what the least factor gave, then middles, as many as the
 * time buys (LOOKS_TIME at what one measure of the page is reckoned to cost: TRIES at most and one at least,
 * looksFor). They are fewer than the time buys where the reckoned factor holds: a look that shows a better page
 * while no factor is known to save no sheet ends them, and no milder factor is looked for past it. (Looks that
 * went on past it, counted on 308 page states: the same sheets at a milder factor in 95, a better page in 10,
 * a worse one in 3 and a tighter one in 17, for a fifth more layouts: the reckoned factor is mild enough.) What
 * every look that showed a better page showed is kept by its factor (`shown`: what the ends of that page weigh,
 * and whether the sheet is back on it).
 *   MILDER, NOT TIGHTER. A look that saves a sheet for a page that is no better (its ends hold less, or one
 * of them is bare) says that this factor is too tight for the page, not too mild: the next look is made at a
 * milder factor, between it and the tightest one known to save no sheet. Only while no better page is known,
 * though (`short`): with one known at a tighter factor the mildest better page lies between the two, and the
 * looks stay there. (Sent tighter, as every look that showed no better page once was, a public post of 20
 * sheets in small type with the site's face, its sections on new sheets and no link addresses stayed at 20
 * with a last sheet a sixth full: it has 19 at 95%. By itself the rule changes little: of 185 page states that
 * an earlier check had named, five, two of them for a sheet fewer and three for the same sheets at a milder
 * factor. Most of what that check asked for is A HOLE AT THE FIRST FACTOR's, below.)
 *   The page is settled afresh at the mildest factor whose look showed a better page, and where that settle is
 * not the answer, once more: at the mildest factor whose look had the sheet back as well, or at the least one
 * where no look had or that is the same factor. Where the mildest better page has not the sheet back in its
 * look and a tighter one has, the looks that are left go to that second factor, between the two. (A public page
 * in Compact with the site's face and each section on a new sheet stood at 79 sheets: a better page without
 * that sheet at 98%, one with it at 85%. Settled at 85% it had 75 sheets and two sections that ended on two
 * lines each; at 91.5%, which the looks between the two found, it has 76 and no end that holds under 16%. And
 * a page of 122 sheets that ended a quarter into its last one stands at 92% with 115 where it stood at 85% with
 * 112: the spaces are no tighter than the end asks for.) (Looks that went on asking for the sheet itself, past
 * a better page, drew a public page of 37 sheets at 91.5% with 38 sheets at 88%.)
 *   WHAT A SETTLED PAGE IS HELD AGAINST. A page that a settle gives is held against the page that stands, and
 * against what the looks showed as well. The other looks that showed a better page at a tighter factor are
 * settled at too (`spare`), but only where the look there shows ends that weigh less, by WORTH or more, than
 * those of the page that is kept; and once a page with the sheet back is kept, every factor still to come is
 * asked only for that (`seek`). So the answer with the sheet back ends the asking where no look has shown a
 * lighter page, and is kept while one has; of the pages kept the later one stands only where its ends weigh
 * less by WORTH or more, and the one that stands at the end is the answer. (A long public page in small type,
 * Compact, with everything open and its sections on new sheets: at 92% it has 63 sheets, the sheet that was
 * asked about back, and two sheets that hold a line or two; the look at 85% had shown a page whose ends weigh
 * nothing, and settled there it has 60 sheets and no end that holds little. The first page that would do had
 * been the answer.)
 *   A HOLE AT THE FIRST FACTOR. Where the first settle of a way saves the sheet for a better page and leaves a
 * hole that the page had not, one settle is made half way from its factor to 1 (`up`): smaller spaces had moved
 * a block to a foot it does not fit, and a little less of them often leaves it where it was. It is a guess: no
 * look is made for it, and it is the one settle here that no look vouches for and no time is asked about (one
 * a way; of 173 counted on real page states, 46 gave the page that stands, 90 saved no sheet and 20 left a
 * hole again).
 *   On a page without a hole it is the next settle, before the tighter one. (A public page of 44 sheets in
 * small type with the site's face and its sections on new sheets stayed at 44 with a last sheet a fifth full:
 * it has 43 at 94%. A page of 11 sheets that ended 13% into the last has 10 at 96% and no end that holds
 * little, in 16 of its states. Of 193 page states that an earlier check had named, 20 have a sheet fewer so
 * and none a worse page; of 939 more, 12, and three stand at a milder factor on more sheets, one of them for a
 * hole fewer, which is what A SHEET SAVED IS THE ANSWER asks for.)
 *   On a page that has holes left, asked before the tries against them (`wait`), it is the LAST settle of its
 * way (`behind`), made only where no settle that a look vouches for gave a page that would do, and made then
 * even where the time buys no settle in the dark. The tries settle such a page at the tight factors whatever
 * is found here, so a mild page found first is mostly a settle paid for a page that does not stand. (Asked
 * after those tries, `late`, nothing comes that could take the page's place, and the settle is the next one
 * again.) (A public page with four holes was settled at
 * 93.5%, which left a fifth, then half way at 96.5%, which was the answer, and then twice more by the tries,
 * which kept 85%: the page it has without the guess, for 169 measures where 108 do. With its sections on new
 * sheets it stood at 92% with 48 sheets where the settle at 85% that the look vouched for has 46 and as many
 * holes. Counted on 153 page states in which such a settle is made: with it last where a hole is left, 151
 * print the very page they did, 18 of them for fewer measures and none for more.) And made last it is still
 * what finds a page for which no tight factor does: a public page on A4 in large type stood at 44 sheets with a
 * hole, has 43 and two holes at 95% and 43 and none at 97.5%, and that is the page (without the milder settle
 * it stood at 92% with 42 sheets and a hole, from the tries); the longest public page with everything open, in
 * small type with the site's face and its sections on new sheets, has 150 sheets at 96% where the tighter
 * settles both leave more empty and the page would stand at 154.
 *   Where no look leaves a better page (the least factor saves no sheet, or saves one and leaves ends that hold
 * less), nothing vouches for a settle, and what is settled all the same is settled in the dark (below).
 *
 * WHY THE WHOLE PAGE AND NOT ITS END. The colophon's own space (breaks.js > tightenEnd) gives 11pt, which
 * saves a sheet that is missed by a line. A sheet missed by ten lines can only be saved by the page as a
 * whole, and a page whose every space is 6% smaller reads as the same page: no one place is tight.
 * (Measured on the four sites: 36 of 248 pages ended on a sheet under a quarter full; 29 of them are
 * saved with the spaces at 85% or more.)
 *
 * SETTLED AFRESH ALL THE SAME. Whether the least factor saves the sheet is looked up on the page as it stands,
 * in one layout, and that look knows nothing of what a settle does with smaller spaces: a foot that was short
 * by a block that would not fit is repaired where the block now nearly fits, and everything behind it moves up.
 * (A public page ended with two addresses and the closing lines on a third sheet. At 85% as it stood its first
 * two sheets were 83% full each and nothing came back; settled afresh at 85% the first sheet is full to its
 * foot and the page has two.) So where no look leaves a better page the page is settled afresh all the same, at
 * AFRESH_FACTORS, the mildest first, and each settle is taken for what it gives (WHICH PAGE IS BETTER): the
 * answer ends the asking, a page to keep is kept. (Of the 14 476 states of the five sites that were counted, 577
 * were told "the least factor saves no sheet"; 213 of them have a sheet fewer so, none a sheet or a hole more.)
 * About five in six of these settles are made in vain (830 of 1,006 on real pages), so they are bought as the
 * tries against holes are: with
 * LAST_TIME at what a settle of the page is reckoned to cost (afreshFor: both factors, the least one alone, or
 * none on a page too heavy), for all the ways of an asking together. None is made while the page has holes
 * left: the tries against the holes settle the page at these very factors (WHERE HOLES ARE LEFT).
 *
 * WHERE HOLES ARE LEFT. A page that ends on a few lines and has a hole that nothing closed is asked about both,
 * the last sheet first. What a look vouches for is done at once: the list, a picture, the spaces at the factors
 * the looks name. What takes the spaces down on no more than a guess is left to the tries against the holes
 * (fewerHoles), which settle the page at those very factors and keep a page with fewer holes, or the better
 * page of two with as many (WITH AS MANY HOLES): no settle is made in the dark while a hole is left. (But for
 * the one settle half way to 1 of A HOLE AT THE FIRST FACTOR, whose factor is none of the tries': it is made
 * here, last of its way.) And the spaces with the list in columns wait for those tries. (Asked
 * first, the list and the spaces saved a sheet at 85% and left no factor under it for the tries against the
 * hole, which at 92% had closed the hole and saved the sheet in one: two pages drawn by lot kept a third of a
 * sheet empty.) settle.js gives `wait` where the run that stands has holes left, a function that is called
 * where an asking gives up with that way waiting; where the tries then keep nothing and the spaces stand as
 * they were, it asks once more with `late`, and only that way is asked then: the list and a picture were
 * tried, the spaces by themselves were looked at, and what no look vouched for of them the tries have settled.
 *
 * THE LIST IN THE TRIES AGAINST HOLES, AND BACK IN ONE COLUMN. The list of addresses that an asking set in
 * columns stands so in the tries against holes, and the factors whose page so is no better are settled once
 * more with the list in one column, after every factor was tried with the columns: the columns can be what
 * makes the hole (fewerHoles: THE LIST IN THE TRIES). And wherever the spaces were made smaller after an asking had set the list in columns (an earlier
 * part's end brought back, a page kept against its holes), they may have made its room by themselves. The list
 * is then taken back to one column once, the holes and the numbers are asked again as after any change near
 * the page's end, and it stays so where the page has no more sheets for it, does not end on a few lines that
 * it did not end on before, and has no more holes (listBack). (A public page stood at 85% for its holes with its list in two columns, three
 * of its eleven addresses broken over two lines, on the 17 sheets it has with every address on a line of its
 * own.) Not where one asking found the list and the factor together: there the spaces by themselves were asked
 * first, and did not save the sheet.
 *
 * HOLES THAT NOTHING CLOSED (fewerHoles). A tall picture that does not fit what is left of its sheet, and may
 * not be drawn small enough to, leaves a quarter of the sheet or more empty: no repair of that sheet closes it.
 * Where it falls is chance, though: with the page's spaces a little smaller everything before it stands a
 * little higher, and it meets the sheets otherwise. So a page that ends with such holes is settled afresh with
 * its spaces at HOLE_FACTORS, the mildest first, and the first page that leaves fewer holes on no more sheets
 * is kept; a milder one stands unless a stronger one leaves fewer still. (Tried on every state of the five
 * sites that ended with a hole, 41 of 616: with the spaces at 0.92 or 0.85, 22 leave fewer, most of them none,
 * on up to three sheets fewer.) A page that is no better is put
 * back change for change, as lastSheet() puts its own back. It costs a settle a factor, so it is asked of
 * pages light enough only, and at as many factors as HOLE_TIME buys at what a settle of the page is reckoned
 * to cost (settleCost), one at least. Reckoned from the page's weight and never read off a clock: the same
 * page must be the same page on a quick machine and a slow one, and in one stay as in the next.
 * The page that is kept ends elsewhere than the one that stood, so it is asked about its last sheet as every
 * page is, with one difference: a picture may give for it, the spaces have given (lastSheet, `spaces: false`).
 * (Of 1794 pages kept, drawn by lot, 171 ended on a sheet a quarter full or less where the page before had
 * not; a picture drawn smaller brings 76 of them back.) A try is compared as its steps leave it, though:
 * where a picture had saved the last sheet of the page that stood, a try can be refused for a sheet that its
 * own picture would have saved (3 of 14 000 tries by lot).
 *   NOTHING SETTLED TWICE. The asking about the last sheet tells what every page it settled afresh came to
 * (`known`: the factor, the list's columns, the sheets, the holes and what they leave empty, what was turned,
 * the price, the bare ends): a settle from the settle's start with a factor and the list's columns written is
 * the same page whoever makes it. A try at such a factor whose page is no better than the one it is held
 * against is not made again; it is told as `known: true`, and what it would have cost is left for the next
 * factor: the time buys SETTLES, not factors. (A long public page with everything open was settled at 92%
 * twice, a second apart, and the time then bought no settle at 85%, where the page loses the sheet of a few
 * lines.) A page that would be kept is settled once more, for its run and its notes.
 *   NO NEW BARE END holds for every try that closes no hole (WHICH PAGE IS BETTER): the try tells how many it
 * has (`bare`) and is no better page, for a sheet or for a picture back at its size. A try that leaves a hole
 * fewer is kept with such an end on the page's OWN last sheet: that sheet is asked about next (a made-up page
 * of the tests: the hole closed at 85%, a line alone on its last sheet, and a picture then gives for that
 * line). It is not kept with a new bare end of an EARLIER PART: only the spaces bring such an end back, they
 * have given, and nothing asks about it again. (Of 4,411 made-up pages with sections, 21 closed a hole so and
 * left a section ending on a line or two where it had held 9 to 65% of a sheet: five sheets with a foot a
 * quarter empty became five sheets with one that held 0.7%, two sheets dearer by the page's own price. No
 * real page state of 1,211 did.)
 *   WITH AS MANY HOLES. A page that has holes left and ends on a few lines as well is settled at these factors
 * whatever comes of the holes, so a try that leaves as many of them is kept where it is the better page (WHICH
 * PAGE IS BETTER, held against the page the try is compared with: fewer sheets, cheaper by WORTH or more, and no
 * more left empty by its holes). The sheet of a few lines goes with it. (A long public page with its link
 * addresses off has one hole that no factor closes, and at 92% ended a fifth into its 71st sheet: at 85% it has
 * 68 sheets, the same hole, and no end that holds little. Held to its holes alone, that try was no better page.)
 * And past a page without a hole that still ends on a few lines, the factors under that page's are tried as
 * well, with the list as that page has it. (Such a try gave the better page in 26 of 44 page states of the
 * sites. What it cannot know is whether a picture drawn smaller would have brought those lines back at the
 * milder factor: the list and a picture are asked of the page that is kept, after the tries. One page state of
 * 3,338 counted both ways has the tighter page for it.)
 *
 * THE CONTRACT
 *   lastSheet(ctx, measureOnce, { mark, turned, settle, more, first, spaces, measures, wait, late, stood, restore, known }) is called by
 *   settle.js when its steps have ended firm. `mark` is the ledger mark the settle started from, `turned` what
 *   landscape.js turned (its list), `settle()` runs the settle's steps again and returns what they return (the
 *   run), `more()` asks the holes and numbers the sheets once more on the page as it stands and returns the run
 *   brought up to date, `first` is the run that stands (a sheet is saved only where no hole is the price:
 *   HOLES_SLACK), `measures` the measures the settle's steps took (what a settle afresh is reckoned to cost:
 *   SETTLED AFRESH ALL THE SAME; without it both factors are tried), `wait` and `late` as WHERE HOLES ARE LEFT
 *   says, `stood()` and `restore(kept)` as fewerHoles() has them (a page kept while the asking went on is made
 *   again from its notes, and what the caller keeps of a settle beside the page with it), `known` an array the
 *   caller owns: what every page settled afresh came to is pushed to it, for fewerHoles() (NOTHING SETTLED
 *   TWICE). It answers null where it did nothing, the page as it was; or { run, factor, from, to }: on `to`
 *   sheets instead of `from`, either with the list of addresses in columns (factor 1, `list`: how many), with a
 *   picture drawn smaller (factor 1, `picture`: its scale; either with `parts: true` where an earlier part of the
 *   page ends on a sheet that holds little, or the page itself does once more: it is then asked about in a call
 *   of its own) or with
 *   the page settled AFRESH with the factor written first (so every break mark, every hole closed and every
 *   number is the scaled page's own, none left over from the page before), and with `list` beside the factor where
 *   the list of addresses stands in columns in that settle (THE LIST AND THE SPACES TOGETHER).
 *   - Asked only: an exact count, at least two sheets, the last one at most LAST_FILL full and not behind a
 *     break the page asks for (or an earlier part's last sheet that full: THE END OF A PART), nothing turned
 *     to landscape (a turned sheet's room is reckoned from the spaces as they are), a page light enough
 *     (weighs()), and where what the last sheet holds could go at all (SAVE_MOST a sheet, for what is wanted
 *     less what a tight colophon gives: that is given whatever the spaces do).
 *   - The factor is tried on the page as it stands (one layout), with the colophon tight (breaks.js >
 *     readTight: the settle that follows tightens it wherever that saves the sheet, and its 11pt are worth
 *     four or five percent of the spaces on a page of two sheets; tried without, such a page was made 15%
 *     tighter where 9% and a tight colophon do). No better page at FACTOR_LEAST (WHICH PAGE IS BETTER) and the
 *     page is settled afresh all the same where the time buys that (SETTLED AFRESH ALL THE SAME); where it
 *     buys none the page is put back, at the cost of two layouts where the least factor saves no sheet (the
 *     try, and the page laid out again as it was for the measure that describes it) and of up to five where
 *     it saves one and leaves ends that hold less (the looks at milder factors come between). Else the largest factor that still leaves a better page is
 *     reckoned from what FACTOR_LEAST gave and looked at (the middle between the least and the mildest where
 *     the reckoning says no more than the least and the time buys two looks); where it does not hold, the
 *     middle between it and the mildest factor known to hold is, as many looks as looksFor() buys, TRIES at
 *     most (WHAT A LOOK VOUCHES FOR: milder, not tighter, past a look that saves a sheet for a page that is
 *     no better, while no better page is known). (The gain is linear in the factor only on the whole: a sheet
 *     gives what its spaces give only where that brings a line back, and a table's rows are drawn in whole
 *     px, 28 of them down to a factor of 0.94 and 27 from there. With one try, a page of 28 sheets that 0.985
 *     saves and a page of tables that 0.935 saves were both made 15% tighter.)
 *   - The page is then taken back to `mark`, the factor written, and the steps run again. Should the
 *     page settled afresh not be the answer (no sheet fewer after all, its holes falling otherwise; a page
 *     that is not better; or a better one on which the sheet that was asked about still holds little, which
 *     is kept), it is settled once more, at the mildest factor whose look had that sheet back or at
 *     FACTOR_LEAST (WHAT A LOOK VOUCHES FOR), then at the other factors whose looks showed ends that weigh
 *     less (WHAT A SETTLED PAGE IS HELD AGAINST), and half way to 1 after a first settle that left a hole (A
 *     HOLE AT THE FIRST FACTOR); and where nothing is the answer and no page was kept, the first
 *     settle is made again from the ledger's logbook (ledger.js), change for change, and null is answered.
 *     Without a logbook nothing is tried, the list and a picture neither.
 *   - The factor is written on the root as the tokens' own values times it (calc), through the ledger: the
 *     next settle starts from the page without it, like every change a settle makes.
 *   - `spaces: false` (settle.js, of a page fewerHoles() kept): the spaces have given, so the page's own last
 *     sheet is asked about and the list or a picture alone may give for it; nothing is settled afresh, `settle` is not
 *     called and no logbook is needed. A part's end, which only the spaces bring back, is not asked about.
 *     The sheet is saved only where the page then has no more holes left than it had, by their number as by
 *     what they leave empty: what fewerHoles() kept the page for stays true of it.
 *   It logs the step 'last-sheet' with what it did and why not (`tried`: the list's columns, a picture that was
 *   drawn smaller, each tried by itself and taken back; 'a layout failed' where a measure did, which is not the page saving nothing; `factor`
 *   beside a `why` is the factor of the settle the reason is said of, the last one made; `still` beside 'the least
 *   factor saves no sheet' is what the sheet that is asked about holds at that factor, px: by how much the page
 *   misses; beside it `afresh: { at, why }` tells the factors the page was settled afresh at all the same and what
 *   came of the last of them, or `untried` and `cost` say that the time bought none: the factors left out and
 *   what one settle of the page is reckoned to cost, ms). The `why` is what came of the spaces by themselves;
 *   `both: { why, factor, still }` beside it is what came of the spaces with the list in columns, where that was
 *   asked. Beside 'the least factor leaves no better page' (a sheet fewer at that factor, and ends that hold
 *   less) `afresh` says the same of the settles made all the same. `afresh: true` beside `saved` is a sheet
 *   saved by a settle that no look had vouched for; `gone` a page that stands though the sheet that was asked
 *   about still holds little ('another' end that held little is back, or 'none' of them: WHICH PAGE IS BETTER;
 *   PASSED_OVER is the reason of a way of which no factor was settled at, each of them passed over for the
 *   page that is kept, told only where that page could not be made again;
 *   'a page that would do is kept, and the time buys no more' is the reason of a way that was not settled past
 *   such a page, told only where that page could not be made again); `waits: true` says that the spaces with
 *   the list in columns wait for the tries against holes (never beside `saved`), `late: true` that the asking
 *   came after them; and { list: 1, back: true } is the list of addresses taken back to one column (listBack).
 *
 *   fewerHoles(ctx, measureOnce, { mark, turned, settle, run, factor, measures, stood, restore, known }) is called by
 *   settle.js after it, with the run that stands (`run`), the factor its spaces are drawn at (`factor`: 1, or
 *   what lastSheet() answered), the measures the settle's steps took (`measures`: what a try is reckoned to
 *   cost; without it every factor is tried) and what lastSheet() told of the pages it settled (`known`, or
 *   nothing: NOTHING SETTLED TWICE). It answers null where the page stays as it stood (nothing to try, nothing better;
 *   the page is then as it was, change for change), or { run, factor, from, to, holes } for the page settled
 *   afresh with that factor, which now stands. `stood()` gives what the caller keeps of a settle beside the
 *   page (landscape.js > turnedOf) and `restore(kept)` puts it back: a page that is kept after a later one was
 *   tried is made again from its notes, and what was kept of it with it.
 *   - Asked only: an exact count, nothing turned to landscape, a ledger with a logbook, a page light enough,
 *     a run with holes left, and a factor in HOLE_FACTORS under the one that stands by FACTOR_STEP or more.
 *   - Better is: fewer holes left, on no more sheets, ended firm, and no piece turned to a landscape sheet
 *     (the page that stood had none, or it would not be asked: with smaller type a formula broken into lines
 *     may come to have a landscape sheet's worth of its own size, and the foot before such a sheet is no
 *     hole); or as many holes on the better page, where the page the try is held against ends on a few lines
 *     (WITH AS MANY HOLES). With as many holes, never a page with a new bare end (NO NEW BARE END). Equal
 *     is not better: the milder page stands.
 *   - How many factors: as many as factorsFor(settleCost(measures, elements, sheets)) buys settles of, the
 *     factors that `known` has settled already not counted. A try that does not end firm is
 *     a try like any other: it is not kept, and the next factor is tried where there is one. The tries end
 *     with a page that has no hole left, none closed by a picture of another block, and no end that holds
 *     little; past a page without a hole that has such an end, only a factor under that page's is tried,
 *     with the list as that page has it.
 *   It logs the step 'spaces': { holes, sheets, tried: [{ factor, list, sheets, holes, turned, bare, known }], kept } (`turned`:
 *   how many pieces the try turned, where it turned any; `bare`: how many bare ends it has, where they are new
 *   ones; `known: true`: a try that was not made, with what lastSheet() told of that page; `list`: how many columns the list of addresses stood
 *   in, where an asking had set it in columns, in a try and beside `kept`, and so in the answer; `kept`: the
 *   factor, or false with `why`; `untried` and `cost` where the page was too heavy for every factor: the factors
 *   left out and what one settle of it is reckoned to cost, ms).
 *
 *   listBack(ctx, measureOnce, { more, first }) is called by settle.js last, where an asking set the list of
 *   addresses in columns and the spaces were made smaller after that (THE LIST IN THE TRIES AGAINST HOLES, AND
 *   BACK IN ONE COLUMN). It answers { run, to } for the page with the list back in one column, or null with the
 *   page as it stood.
 *
 * HOW TO CHANGE IT
 *   Which spaces give: SPACES; what gives with the type: TYPE and LEADING (tokens of
 *   css/print/_tokens.scss; a token that is not one length, or for a leading not one number, is left
 *   alone). How far: FACTOR_LEAST; the type's share: TYPE_SHARE. When it is asked: LAST_FILL. Which list may
 *   stand in columns is the list's own to say (furniture/links.js > mayFor); when it is worth a try: LIST_SPARE. How heavy a
 *   page may be: WEIGHT (each try is a layout of the whole text, and a page that is saved is settled twice).
 *   What a page is held to cost: from how short an end counts (SHORT_FROM) to where it counts in full
 *   (SHORT_FULL), for how many sheets (SHORT_WEIGHS), and by how much a page must be cheaper to be the better
 *   one (WORTH). Which end is bare is SHORT_FULL as well, and which is as good as bare BARE_NEAR. Change one
 *   and run the states of the sites that end on a few lines by both rules, side by side: a page that is
 *   better by the number is not always the better page on paper. LAST_FILL must not be above SHORT_FROM: the
 *   ends are read up to SHORT_FROM, and an end the asking calls little that is not among them is never
 *   brought back and never counted. What a saved sheet may cost in holes: HOLES_SLACK, in whole hundredths
 *   of a sheet.
 *   How many looks are made at milder factors (TRIES) and how long they may take as they are reckoned
 *   (LOOKS_TIME). Where no look leaves a better page: which factors the page is settled afresh at
 *   (AFRESH_FACTORS) and how long that may take as it is reckoned (LAST_TIME).
 *   Against holes: which factors, in which order (HOLE_FACTORS); how long the tries may take in all as they
 *   are reckoned (HOLE_TIME), and what a measure is reckoned to cost (MEASURE_BASE, MEASURE_SHEET,
 *   MEASURE_ELEMENTS: measure a settle's time by its measures on the heaviest pages before changing them).
 */

import { readTight, roomBefore, writeTight } from './breaks.js';
import { drawSmaller, edgeHolds, footBefore, tailPicture, thinEnds } from './holes.js';

/** Asked when the last sheet is at most this full. */
export const LAST_FILL = 0.25;

/** The least factor: the spaces at 85% of their size, the type at 97% of its. */
export const FACTOR_LEAST = 0.85;

/** A factor above this changes too little to be worth a settle: the sheet is then as good as saved by FACTOR_MOST. */
const FACTOR_MOST = 0.99;

/** A reckoned factor this near to FACTOR_LEAST is not tried: FACTOR_LEAST stays. */
const FACTOR_STEP = 0.02;

/** How many factors milder than FACTOR_LEAST are tried on the page as it stands, a layout each: the reckoned one, then middles. */
const TRIES = 3;

/**
 * The time those looks may take for one way, ms as a measure of the page is reckoned to cost (settleCost): as
 * many as it buys are made, TRIES at most. (A look is a layout of the whole page, and on the longest pages a
 * third of a second: a page of 157 sheets spent a fifth of its count on looks that found nothing milder than
 * the least factor. All three are made where a measure is reckoned at 30 ms or less, which is every page of
 * the sites but the heaviest with everything open and one more that is as heavy with nothing open; two up
 * to 45 ms.)
 */
export const LOOKS_TIME = 90;

/**
 * How many looks at milder factors LOOKS_TIME buys at what one measure costs: one at least, the factor that is
 * reckoned, and TRIES at most (all of them where the cost is not known).
 */
export function looksFor(one) {
	if (!(one > 0)) return TRIES;
	return Math.max(1, Math.min(TRIES, Math.floor(LOOKS_TIME / one)));
}

/** The type gives this share of what the spaces give: 1 - (1 - factor) * TYPE_SHARE. */
const TYPE_SHARE = 0.2;

/**
 * What FACTOR_LEAST can give on each sheet before the last, at most (px): pages gave 30 to 70 with the
 * spaces alone and up to as much again with the type, by test. A last sheet that holds more than the
 * sheets before could give is not tried. (Held against what the spaces have to give: what is wanted less what
 * a tight colophon gives. Held against all that is wanted, a page was refused that its spaces at 0.875 saved.)
 */
const SAVE_MOST = 130;

/** The reckoned factor leaves this much room (px) at the foot of the sheet that becomes the last. */
const SLACK = 10;

/** A picture drawn smaller gives exactly what it is asked for: this much more (px), for the rounding. */
const PICTURE_SLACK = 4;

/** On the list of addresses that may stand in more columns to save a sheet: how many (furniture/links.js). */
const LIST_MAY = 'data-pe-end-may';

/** How many columns a list at the page's end stands in (css/print/_furniture.scss). */
const LIST_COLUMNS = 'data-pe-end-cols';

/**
 * In n columns a list is lower by (1 - 1/n) of its height at the most, and by this much more: its rows stand
 * closer there (of the space under every entry, 4.67 px of 20.95, columns keep 1.6: 1.18 times half its height
 * for a long list of addresses of one line each, 1.19 for eight of them). A list that could not make the room
 * so is not tried by itself; the spaces are still asked with it in columns. (1.15 left eight addresses untried
 * where less than 2 px were free under the sixth, and the last sheet stayed. Too large a number costs a try in
 * vain, too small a one a sheet.)
 */
const LIST_SPARE = 1.2;

/**
 * A sheet saved is not worth a hole: the page that saves it may leave no more of its sheets' feet empty
 * than the page before did (the holes its settle left, their shares of a sheet summed), but for this much,
 * in hundredths of a sheet. (A page of 15 sheets came to 14 with half of its twelfth sheet empty before a
 * figure.) In WHOLE hundredths, as the holes tell their shares (emptiness): as sums of fractions 0.35 + 0.05
 * is 0.39999999999999997, and a hole of 0.40 where one of 0.35 stood was turned down while 0.45 for 0.40 was
 * let through.
 */
const HOLES_SLACK = 5;

/**
 * The spaces a page with holes left is settled afresh at, the mildest first (see HOLES THAT NOTHING CLOSED).
 * Two, by test: on the 41 states that ended with a hole, these two left fewer on 22 and none on 15 (65 holes
 * came to 35) for 73 settles; with 0.96 and 0.88 tried beside them not one state more was better, for up to 135.
 */
export const HOLE_FACTORS = Object.freeze([0.92, FACTOR_LEAST]);

/** The time the tries against holes may take in all, ms as settleCost() reckons them: what it buys is tried, and one try at least. */
export const HOLE_TIME = 2400;

/**
 * What one measure of a page costs, ms: about MEASURE_BASE, and MEASURE_SHEET for every sheet, and 1 for every
 * MEASURE_ELEMENTS elements of the text. Measured on the sites' pages, a settle's time by its measures: 17 ms
 * a measure on 62 sheets with 13 000 elements, 21 on 14 sheets with 30 000, 12 on 21 sheets with 9 600, 6 on
 * 22 sheets with 4 000, 3 on 2 sheets with 230.
 */
const MEASURE_BASE = 3;
const MEASURE_SHEET = 0.1;
const MEASURE_ELEMENTS = 1500;

/**
 * What a settle of a page is reckoned to cost, ms: as many measures as the settle that stands took, each at
 * what a measure of a page of this weight costs. (The same sum on every machine: with the tries stopped by a
 * clock, one page was counted with a hole where its first try had been slow and without one where it had not.)
 */
export function settleCost(measures, elements, sheets) {
	const one = MEASURE_BASE + MEASURE_SHEET * Math.max(0, sheets || 0) + Math.max(0, elements || 0) / MEASURE_ELEMENTS;
	return Math.max(0, measures || 0) * one;
}

/** How many settles HOLE_TIME buys at the cost of one, one at least: as many as are asked for where the cost is not known. */
function settlesFor(cost) {
	if (!(cost > 0)) return Infinity;
	return Math.max(1, Math.floor(HOLE_TIME / cost));
}

/** How many of HOLE_FACTORS a page is tried at: what HOLE_TIME buys at the cost of a settle, one at least. */
export function factorsFor(cost) {
	return Math.min(HOLE_FACTORS.length, settlesFor(cost));
}

/**
 * The spaces a page is settled afresh at where the look at the least factor saves nothing, the mildest first
 * (see SETTLED AFRESH ALL THE SAME). The two of HOLE_FACTORS, by test: of 577 states of the five sites that the
 * look gave up on, 213 came back so, 84 of them at the milder one already.
 */
export const AFRESH_FACTORS = HOLE_FACTORS;

/**
 * The time those settles may take in all, ms as settleCost() reckons them. What it buys is tried, the least
 * factor where it buys one settle, and nothing where it buys none: a last sheet that holds little is a sheet
 * of paper, not a fault of the page, and a heavy page does not wait for a try in the dark.
 */
export const LAST_TIME = 800;

/** How many of AFRESH_FACTORS a page is settled afresh at: what LAST_TIME buys at the cost of a settle (all of them where the cost is not known). */
export function afreshFor(cost) {
	if (!(cost > 0)) return AFRESH_FACTORS.length;
	return Math.max(0, Math.min(AFRESH_FACTORS.length, Math.floor(LAST_TIME / cost)));
}

/** An end that fills this share of its sheet or more counts nothing in what a page is held to cost (priceOf). */
const SHORT_FROM = 0.3;

/** One that fills this share or less counts in full: a line or two. */
const SHORT_FULL = 0.05;

/** What an end that counts in full adds to what its page is held to cost, in sheets. */
const SHORT_WEIGHS = 2;

/** A page settled afresh is better where it is held to cost less by this much of a sheet, or by more. */
const WORTH = 0.25;

/**
 * An end that holds this much of a sheet or less is as good as bare already (three lines): a page may have a
 * bare end (SHORT_FULL or less: a line or two) in the place of such a one, and of no other (cheaper > NO NEW
 * BARE END).
 */
const BARE_NEAR = 0.08;

/**
 * How many ends that hold LAST_FILL or less a page must have fewer than the page that stands for its new bare
 * end to be taken (IN RESERVE): a line or two alone on a sheet is paid for by two short ends gone. In all:
 * a page with two new bare ends is asked for no more.
 */
const RESERVE_ENDS = 2;

/** The reason of a way of which no factor was settled at: a page was kept by then, and no look showed what was still asked for. */
const PASSED_OVER = 'a page is kept, and no look shows what is still asked for';

/**
 * How short an end is that fills `share` of its sheet: 1 at SHORT_FULL or less, 0 from SHORT_FROM, and by the
 * square between them (0.64 for a tenth of a sheet, 0.16 for a fifth, 0.04 for a quarter).
 */
export function shortness(share) {
	if (!(share < SHORT_FROM)) return 0;
	if (share <= SHORT_FULL) return 1;
	const part = (SHORT_FROM - share) / (SHORT_FROM - SHORT_FULL);
	return part * part;
}

/**
 * NO NEW BARE END. True where a page has more ends that hold SHORT_FULL of a sheet or less (`bare`: a line or
 * two alone on a sheet) than `than` has ends that hold BARE_NEAR or less (`near`: as good as bare already).
 * Such a page is never the better one for what it saves: the price alone buys a saved sheet with one. (Asked
 * wherever a page would be kept for a sheet, a price or a picture's size; and of a try against holes that
 * closes one for the ends of its earlier parts alone, `parts`: fewerHoles.)
 * (A public page of formulas in large type, Compact, on A4 with its sections on new sheets, had
 * 22 sheets and two sections that ended a seventh into a sheet: held to cost 23.6. With 21 sheets and one line
 * alone on the twentieth it was held to cost 23.1 and was the page, and the one line was what the reader saw.
 * Counted against the bare ends alone, a page of 11 sheets with two ends of three lines each kept both, where
 * 10 sheets with one end of two lines are the better page: so an end that is as good as bare may be one.)
 */
function bareNew(page, than) {
	return (page.bare || 0) > (than.near || 0);
}

/**
 * IN RESERVE. True where a page is refused for its new bare end ALONE (it has fewer sheets and would be the
 * cheaper one, one saved sheet counted as ever) and has at least RESERVE_ENDS ends fewer that hold LAST_FILL or
 * less than the page that stands (`count`: how many it has itself, the bare one among them). Such a page is the
 * answer where nothing else is better: see the header.
 */
function spite(page, than) {
	if (!(page.sheets < than.sheets) || !bareNew(page, than) || !(page.count <= than.little.size - RESERVE_ENDS)) return false;
	return page.price + Math.max(than.sheets - page.sheets - 1, 0) <= than.price - WORTH;
}

/**
 * True where a page ({ sheets, price, bare }) is held to cost less than `than` ({ sheets, price, near }) by
 * WORTH or more (WHICH PAGE IS BETTER). Of the sheets it saves ONE counts: a sheet fewer may pay for an end that
 * holds a little less, a second and a third are no reason for one. And never with a new bare end (bareNew).
 */
function cheaper(page, than) {
	if (bareNew(page, than)) return false;
	return page.price + Math.max(than.sheets - page.sheets - 1, 0) <= than.price - WORTH;
}

/** What a settle's run left empty: the shares of a sheet of the holes nothing closed, summed, in whole hundredths (HOLES_SLACK). */
function emptiness(run) {
	const left = run && run.holes && Array.isArray(run.holes.left) ? run.holes.left : [];
	return Math.round(100 * left.reduce((sum, hole) => sum + (hole.empty > 0 ? hole.empty : 0), 0));
}

/** A page of more elements than this is left alone (see weighs()). */
const WEIGHT = 40000;

/**
 * The spaces that give, as tokens of css/print/_tokens.scss: between blocks, and inside a table's cells, a
 * box, a listing's frame and the entries of the contents list and of the references.
 */
export const SPACES = Object.freeze(
	[
		'gap', 'item-gap', 'item-p-gap', 'sublist-gap', 'item-table-gap', 'col-item-gap', 'rule-gap',
		'h2-above', 'h2-pad', 'h2-below', 'h3-above', 'h3-below', 'h4-above', 'h4-below', 'h5-above', 'h5-below',
		'table-gap', 'summary-gap', 'panel-gap', 'panel-label-gap',
		'math-above', 'math-below', 'diagram-above', 'diagram-below',
		'toc-above', 'toc-below', 'end-gap',
		'cell-pad', 'head-cell-pad', 'box-pad', 'box-head-gap', 'code-pad', 'toc-pad', 'end-item-gap',
	].map((name) => `--pe-${name}`),
);

/** The type that gives with them: the running text's size (tables and formulas follow it, a listing keeps its own). */
export const TYPE = Object.freeze(['--pe-base']);

/** The leadings that give as the type does: running text, a quotation, a table (a listing keeps its own). */
export const LEADING = Object.freeze(['--pe-leading', '--pe-leading-quote', '--pe-table-leading']);

/** One length, or one calc() (its brackets paired, so two of them side by side are not taken for one): what can be multiplied. */
const ONE_LENGTH = /^(?:[-+]?(?:\d+\.?\d*|\.\d+)[a-z%]+|calc\((?:[^;{}()]|\([^;{}()]*\))*\))$/i;

/** One number, or one calc(): a leading. */
const ONE_NUMBER = /^(?:[-+]?(?:\d+\.?\d*|\.\d+)|calc\((?:[^;{}()]|\([^;{}()]*\))*\))$/;

/** The type's factor for a factor of the spaces. */
export function typeFactor(factor) {
	return 1 - (1 - factor) * TYPE_SHARE;
}

/** True when a page of this many elements is light enough to be tried. */
export function weighs(elements) {
	return elements <= WEIGHT;
}

/**
 * The factor that should still save the sheet, reckoned from what FACTOR_LEAST gave: `gain` px in all,
 * `need` px wanted. Between FACTOR_LEAST and FACTOR_MOST; FACTOR_LEAST where the reckoning is no better.
 */
export function reckon(gain, need) {
	if (!(gain > 0) || !(need > 0)) return FACTOR_LEAST;
	const factor = 1 - ((1 - FACTOR_LEAST) * need) / gain;
	if (!(factor > FACTOR_LEAST + FACTOR_STEP)) return FACTOR_LEAST;
	return Math.min(FACTOR_MOST, Math.floor(factor * 200) / 200);
}

/** The tokens' values as the page has them now: [{ name, value, type }], those that are one length. */
function readTokens(ctx) {
	const { win, doc } = ctx;
	if (typeof win.getComputedStyle !== 'function') return [];
	const style = win.getComputedStyle(doc.documentElement);
	const found = [];
	for (const [names, type, form] of [[SPACES, false, ONE_LENGTH], [TYPE, true, ONE_LENGTH], [LEADING, true, ONE_NUMBER]]) {
		for (const name of names) {
			const value = String(style.getPropertyValue(name) || '').trim();
			if (form.test(value)) found.push({ name, value, type });
		}
	}
	return found;
}

/**
 * `change()` run as a change of the root's spaces for a look: with the measurer's word for it where it has one
 * (settle.js > measurer > scaled), plainly where it has none (a stand-in for one measure after another).
 */
function spaced(measureOnce, change) {
	return typeof measureOnce.scaled === 'function' ? measureOnce.scaled(change) : change();
}

/** Writes the tokens times the factor on the root, through the ledger. */
function write(ctx, tokens, factor) {
	const root = ctx.doc.documentElement;
	const round = (value) => Math.round(value * 10000) / 10000;
	for (const token of tokens) ctx.ledger.style(root, token.name, `calc(${token.value} * ${round(token.type ? typeFactor(factor) : factor)})`);
}

/** The last node of the text, as deep as it goes: where the texts before it are read from. */
function lastNode(text) {
	let node = text;
	while (node.lastChild) node = node.lastChild;
	return node;
}

/** Inside a layout: how far down the last sheet its last thing reaches, px (0 where that cannot be read). */
function heldLast(ctx, api, top = ctx.doc.body.getBoundingClientRect().top) {
	for (let el = ctx.text.lastElementChild; el; el = el.previousElementSibling) {
		const rects = el.getClientRects();
		if (!rects.length) continue;
		const last = rects[rects.length - 1];
		return api.colOfX(last.left) === api.sheets - 1 ? last.bottom - top : 0;
	}
	return 0;
}

/**
 * Inside a layout: what the page as it stands is held to cost (WHICH PAGE IS BETTER): { price, little, ends, bare, near }.
 * `price`: its sheets, and up to SHORT_WEIGHS more for every end by how short it is (shortness): the earlier
 * parts' ends (holes.js > thinEnds) and the page's own, where no break the page asks for opens its last sheet
 * (nothing brings that one back). `little`: what ends on at most LAST_FILL of a sheet, the block that ends each
 * such part and the text for the page's own end; `ends`: those parts' ends, as thinEnds tells them; `bare`: how
 * many of all these ends hold SHORT_FULL of a sheet or less, and `near`: how many hold BARE_NEAR or less (bareNew
 * > NO NEW BARE END); `parts`: { bare, near } of the earlier parts' ends alone, without the page's own. `held`:
 * how far down the last sheet its last thing reaches, where the caller has read that.
 */
function priceOf(ctx, api, held = heldLast(ctx, api)) {
	const top = ctx.doc.body.getBoundingClientRect().top;
	const little = new Set();
	const ends = [];
	let short = 0;
	let bare = 0;
	let near = 0;
	for (const end of thinEnds(ctx, api, top, SHORT_FROM * api.H)) {
		short += shortness(end.held / api.H);
		if (end.held <= SHORT_FULL * api.H) bare += 1;
		if (end.held <= BARE_NEAR * api.H) near += 1;
		if (end.held <= LAST_FILL * api.H) {
			little.add(end.last);
			ends.push(end);
		}
	}
	// (so far the earlier parts' ends; the page's own comes on top)
	const parts = { bare, near };
	const share = api.sheets >= 2 && held > 0 ? held / api.H : 1;
	if (shortness(share) > 0 && !edgeHolds(ctx, api, api.sheets - 1)) {
		short += shortness(share);
		if (share <= SHORT_FULL) bare += 1;
		if (share <= BARE_NEAR) near += 1;
		if (share <= LAST_FILL) little.add(ctx.text);
	}
	return { price: api.sheets + SHORT_WEIGHS * short, sheets: api.sheets, little, ends, bare, near, parts };
}

/**
 * Inside a layout: { sheets, held, room, above, again }. `held` is how far down the last sheet its last thing
 * reaches (px); `room` what is free at the foot of the sheet before, under its lowest ink and under the floor
 * of the box that ends there (px; 0 where it cannot be read, so the reckoning asks for more, never for less);
 * `above` the space that what opens the last sheet stands under once it is back on the sheet before (px);
 * `again` what a box that goes on over the edge draws a second time at the last sheet's head, its padding and
 * rule (px; the notes do: box-decoration-break: clone). Back in one piece the box draws them once, so they
 * need no room: neither these nor the ones it drew again at the foot of the sheet before, which the floor is
 * read without. (Counted, a note with 7pt of padding asked for 18.7 px more than brought its sheet back, and
 * a picture was drawn that much smaller than it had to be, or found too small to give at all.)
 */
function readEnd(ctx, api) {
	const top = ctx.doc.body.getBoundingClientRect().top;
	const held = heldLast(ctx, api, top);
	if (api.sheets < 2) return { sheets: api.sheets, held, room: 0, above: 0, again: 0, H: api.H };
	const ink = roomBefore(ctx, api, lastNode(ctx.text), top, true);
	const { floor, above, again = { foot: 0, head: 0 } } = footBefore(ctx, api, api.sheets - 1, top);
	const under = floor > 0 ? floor - again.foot : 0;
	const room = ink === null ? 0 : under > 0 ? Math.max(0, Math.min(ink, api.H - under)) : ink;
	return { sheets: api.sheets, held, room, above, again: Math.min(again.head, held), H: api.H };
}

/** What the page must give for its last sheet to come back, px (see WHAT IS WANTED). */
function wanted(end) {
	return Math.max(0, end.held - end.again - end.room + end.above);
}

/**
 * Inside a layout: the list of addresses that ends the page, where it stands in one column and may stand in more
 * (LIST_MAY): { el, columns, gives }, `gives` what so many columns bring it up by, the closer rows aside, px.
 * Null where there is none, or it draws no box: such a list gives nothing, also where nothing is left to want
 * (the closing lines' own space then saves the sheet, and says so).
 */
function mayList(ctx) {
	const el = ctx.text.querySelector(`ol[${LIST_MAY}]`);
	const columns = el && !el.hasAttribute(LIST_COLUMNS) ? Number(el.getAttribute(LIST_MAY)) : 0;
	if (!(columns > 1)) return null;
	let height = 0;
	for (const rect of Array.from(el.getClientRects())) height += rect.height;
	return height > 0 ? { el, columns, gives: height * (1 - 1 / columns) } : null;
}

/**
 * The list of addresses that an asking of this settle set in columns: { el, columns }, or null. (Such a list
 * carries LIST_MAY and LIST_COLUMNS; the list's own maker writes one of the two, never both: furniture/references.js.)
 */
function listSet(ctx) {
	const el = ctx.text.querySelector(`ol[${LIST_MAY}][${LIST_COLUMNS}]`);
	return el ? { el, columns: el.getAttribute(LIST_COLUMNS) } : null;
}

/** Saves a last sheet that holds little, where the page's spaces a little smaller save it (see the contract). */
export function lastSheet(ctx, measureOnce, { mark, turned = [], settle, more = null, first = null, spaces = true, measures = 0, wait = null, late = false, stood = null, restore = null, known = null }) {
	const { ledger } = ctx;
	if (!ctx.caps.exactCount || (Array.isArray(turned) ? turned.length : turned) || !ctx.text) return null;
	if (typeof ledger.since !== 'function' || typeof ledger.redo !== 'function') return null;
	let before = null;
	let picture = null;
	let cols = null; // the list of addresses, where it stands in one column and may stand in more (mayList)
	let list = null; // that list, where its columns could make the room by themselves (LIST_SPARE)
	// (the list an asking before this one set in columns: it stands so wherever the page is taken back to the settle's start)
	const stands = listSet(ctx);
	let tight = null; // what a tight colophon changes and gives (breaks.js > readTight), where there is one to tighten
	let fixed = false; // the last sheet stands behind a break the page asks for: nothing brings it back
	let part = null; // an earlier part's last sheet that holds little, asked about in the last sheet's place (THE END OF A PART)
	let parts = false; // there is such a part, and the page's own last sheet is asked about: told with a sheet that the list or a picture saved
	let ends = []; // the earlier parts' last sheets that hold little, on the page as it stands (holes.js > thinEnds)
	let standing = null; // what the page as it stands is held to cost, and what ends on a few lines on it (priceOf; WHICH PAGE IS BETTER)
	const thin = (end) => end.sheets >= 2 && end.held > 0 && end.held <= LAST_FILL * end.H;
	// (A page that the list or a picture saved can end on a sheet that holds little once more: a list of 90
	// addresses gives nearly a sheet when it goes into columns, and the page then ends ten addresses into the
	// sheet before. It is asked about once more as a part's end is, and the spaces may then give: `parts`.)
	const again = (now) => spaces && thin(now);
	const read = (api) => {
		before = readEnd(ctx, api);
		const top = ctx.doc.body.getBoundingClientRect().top;
		// (What the page is held to cost, and the earlier parts that end on a few lines, read here, where the layout
		// is up: one of them is asked about where the page's own end is not, a page that the list or a picture saves
		// is asked about them once more, and a page settled afresh is held against that price. Not where the spaces
		// have given: nothing is settled then.)
		if (spaces) {
			standing = priceOf(ctx, api, before.held);
			ends = standing.ends;
		}
		if (thin(before)) {
			fixed = edgeHolds(ctx, api, api.sheets - 1);
			if (!fixed) {
				tight = readTight(ctx, api);
				const rest = Math.max(0, wanted(before) - (tight ? tight.gives : 0));
				cols = mayList(ctx);
				list = cols && cols.gives * LIST_SPARE >= rest ? cols : null;
				picture = tailPicture(ctx, api, rest + PICTURE_SLACK);
				// (where the answer may be the list's or a picture's: settle.js then asks once more for the part's end,
				// and a page without such a part is spared the layout that takes)
				if ((list || picture) && more && !late) parts = ends.length > 0;
				return;
			}
		}
		// (the last sheet is full enough, or nothing brings it back: the part's end that wants the least)
		for (const end of ends) {
			// (the room at the foot of the sheet before it, as readEnd reads the page's own: the lowest ink there, and no more than stands under the floor of the box that ends there)
			const ink = roomBefore(ctx, api, end.opener, top, false, end.col);
			end.room = ink === null ? 0 : end.under > 0 ? Math.max(0, Math.min(ink, api.H - end.under)) : ink;
			if (!part || wanted(end) < wanted(part)) part = end;
		}
	};
	if (!measureOnce('last', read) || !before || (!part && !thin(before))) return null;
	// (the spaces have given: only the page's own last sheet is asked about, and only where a picture may bring it back)
	if (!spaces && (!thin(before) || fixed)) return null;
	/** Inside a layout: where the part's end stands now, { col, held }, read off the block that ends it; null where that has no box. */
	const partNow = (api) => {
		const rects = part.last.getClientRects();
		const end = rects[rects.length - 1];
		return end ? { col: api.colOfX(end.left), held: end.bottom - ctx.doc.body.getBoundingClientRect().top } : null;
	};
	/**
	 * Whether a look (endAt) has the sheet that was asked about back: the page a sheet shorter, and that end no
	 * more on a sheet that holds little (a part's end read off the block that ends it, as thinEnds reads it).
	 */
	const backAt = (end) => end.sheets < before.sheets && (part ? Boolean(end.part) && end.part.held > LAST_FILL * before.H : !thin(end));
	// (what ends on a few lines on the page as it stands: the block that ends each such part, and the text where the page's own last sheet is one)
	const was = standing ? standing.little : new Set();
	// (the one that is asked about, as `little` names it)
	const target = part ? part.last : ctx.text;
	// (what was tried and taken back before the step is told: a picture)
	const tried = {};
	// (what is asked about: the page's last sheet, or a part's)
	const asked = part || before;
	const about = () => ({ sheets: before.sheets, ...(part ? { part: part.col + 1 } : {}), held: Math.round(asked.held), room: Math.round(asked.room), ...(asked.above > 0 ? { above: Math.round(asked.above) } : {}), ...(asked.again > 0 ? { again: Math.round(asked.again) } : {}), ...tried });
	const told = (data) => {
		ctx.log.step('last-sheet', 0, { ...about(), ...data });
		return null;
	};
	if (fixed && !part) return told({ saved: false, why: 'a break the page asks for opens it' });
	const elements = ctx.text.querySelectorAll('*').length;
	if (!weighs(elements)) return told({ saved: false, why: 'too heavy', elements });
	// (the way back: the settle that stands, change for change. Without it nothing is tried.)
	const notes = spaces ? ledger.since(mark) : null;
	if (spaces && !notes) return told({ saved: false, why: 'no logbook of the settle that stands' });
	const need = wanted(asked) + SLACK;
	// (what a tight colophon gives is given at any factor: the spaces have to give the rest)
	const gave = tight ? tight.gives : 0;
	let lost = false; // a measure failed while the list or the picture was tried
	/** What a try that changed the page and asked more() left: { next, now }, the run and the page's end; `lost` where a measure failed. */
	const tryMore = () => {
		const next = more();
		let now = null;
		const firm = Boolean(next && next.numbered && next.numbered.firm);
		const laid = firm ? measureOnce('last', (api) => { now = readEnd(ctx, api); }) : null;
		// (steps that numbered nothing, or a look that failed: a measure failed, which is not the try saving nothing)
		lost = !next || !next.numbered || (firm && !laid);
		const saves = Boolean(now && now.sheets < before.sheets && emptiness(next) <= emptiness(first) + HOLES_SLACK && (spaces || holesLeft(next) <= holesLeft(first)));
		return { next, now, saves };
	};
	// The list of addresses in columns: the edition's own list, and nothing of the page's (THE LIST OF ADDRESSES
	// BEFORE EITHER). With the colophon tight, as a picture is tried.
	if (list && more && !late) {
		const trial = ledger.mark();
		ledger.attr(list.el, LIST_COLUMNS, String(list.columns));
		if (tight) writeTight(ctx, tight);
		const { next, now, saves } = tryMore();
		if (saves) {
			ctx.log.step('last-sheet', 0, { ...about(), saved: true, list: list.columns, to: now.sheets });
			return { run: next, factor: 1, list: list.columns, from: before.sheets, to: now.sheets, ...(parts || again(now) ? { parts: true } : {}) };
		}
		ledger.rollback(trial);
		tried.tried = { list: list.columns };
	}
	// A picture on the sheet before, drawn smaller: the smallest change of the page's own that can do it. (With the
	// colophon tight: the picture was asked for the rest. A round of more() gives that space back where the sheet then has room.)
	if (picture && more && !lost && !late) {
		const trial = ledger.mark();
		drawSmaller(ctx, picture, picture.scale);
		if (tight) writeTight(ctx, tight);
		const { next, now, saves } = tryMore();
		if (saves) {
			ctx.log.step('last-sheet', 0, { ...about(), saved: true, picture: ctx.log.el(picture.pic), scale: picture.scale, to: now.sheets });
			return { run: next, factor: 1, picture: picture.scale, from: before.sheets, to: now.sheets, ...(parts || again(now) ? { parts: true } : {}) };
		}
		ledger.rollback(trial);
		tried.tried = { ...tried.tried, picture: ctx.log.el(picture.pic), scale: picture.scale };
	}
	if (!spaces) return told({ saved: false, why: lost ? 'a layout failed' : 'the spaces have given already' });
	// The spaces: by themselves, and then with the list of addresses in columns the while, where it may stand so (THE
	// LIST AND THE SPACES TOGETHER). A part's end stands before the list, which gives nothing for it.
	// (a part's end is given for by its own sheets only: what stands before its first sheet moves nothing behind the break that opens it)
	// (a measure that failed while the list or a picture was tried is the reason told, also where the spaces are then not asked)
	const most = SAVE_MOST * (part ? part.col - part.from : before.sheets - 1);
	const all = [null, ...(cols && !part && !lost ? [cols] : [])].filter((way) => need - gave - (way ? way.gives : 0) <= most);
	// (WHERE HOLES ARE LEFT: the spaces with the list in columns wait for the tries against the holes, and so do the
	// settles afresh that no look vouches for. `waited`: something does, which is told, and said to the caller.)
	const waits = typeof wait === 'function';
	let waited = false;
	const ways = late ? all.filter((way) => way) : all;
	const beyond = { why: lost ? 'a layout failed' : 'more than the sheets before could give', need: Math.round(need) };
	// (what is said with whatever is told: an asking after the tries against holes, or one that something of waits for them)
	const when = () => ({ ...(late ? { late: true } : {}), ...(waited ? { waits: true } : {}) });
	/** Tells that nothing saved the sheet, and says to the caller where something waits. */
	const gaveUp = (data) => {
		if (waited) wait();
		return told({ saved: false, ...data, ...when() });
	};
	// (the spaces by themselves were asked before the tries against holes, where they could give what is wanted)
	const sooner = late && all.some((way) => !way) ? { why: 'asked before the tries against holes' } : null;
	if (!ways.length) return gaveUp(sooner || beyond);
	const tokens = readTokens(ctx);
	if (!tokens.length) return gaveUp({ why: lost ? 'a layout failed' : 'no tokens' });
	// (in half percents, which every factor is: whole numbers, so that a middle is one)
	const halves = (value) => Math.round(value * 200);
	// (SETTLED AFRESH ALL THE SAME: how many such settles the time buys, for all the ways together; none while the page waits)
	const cost = settleCost(measures, elements, before.sheets);
	const buys = afreshFor(cost);
	// (how many looks at milder factors the time buys, for each way)
	const looks = looksFor(settleCost(1, elements, before.sheets));
	let dark = waits ? 0 : buys;
	// What is told where no way saves the sheet: what came of the spaces by themselves (the reason, the factor it is
	// said of, by how much the least one missed), and under `both` the same of the spaces with the list in columns.
	const said = { alone: sooner || (ways[0] ? beyond : null), both: null };
	const vain = () => ({ ...said.alone, ...(said.both ? { both: said.both } : {}) });
	// A better page settled afresh on which the sheet that was asked about stands as it did, the best such: kept in
	// case nothing brings that sheet back (WHICH PAGE IS BETTER). { run, factor, way, to, afresh, price, gone, notes, stood }
	let other = null;
	let reserve = null;
	// A settle that a look had vouched for gave a page that would do: what is tried past it is a try in the dark.
	let would = false;
	/** Tells the page settled afresh that is the answer, and answers it. */
	const answer = (page) => {
		ctx.log.step('last-sheet', 0, { ...about(), saved: true, ...(page.afresh ? { afresh: true } : {}), ...(page.gone ? { gone: page.gone } : {}), factor: page.factor, type: Math.round(typeFactor(page.factor) * 1000) / 1000, ...(page.way ? { list: page.way.columns } : {}), to: page.to, tokens: tokens.length, ...(late ? { late: true } : {}) });
		return { run: page.run, factor: page.factor, ...(page.way ? { list: page.way.columns } : {}), from: before.sheets, to: page.to };
	};
	let enough = false; // a page that is kept is the answer, and nothing more is asked (THE ASKING GOES ON)
	// A page with the sheet that was asked about back is kept, and the asking goes on for ends that weigh less only:
	// through every way that is still to come, the one with the list in columns too.
	let seek = false;
	for (const way of ways) {
		// (WHERE HOLES ARE LEFT: the spaces with the list in columns wait for the tries against the holes. Not past a
		// page that is kept, nor past one in reserve: that page is the answer where nothing better comes, the tries
		// are then not made for what waits, and the way would never be asked at all.)
		if (waits && way && !other && !reserve) {
			waited = true;
			continue;
		}
		const note = (reason) => {
			said[way ? 'both' : 'alone'] = reason;
		};
		// (what is given at any factor, and so counts against the need: the tight colophon's space, and what the list's columns bring)
		const given = gave + (way ? way.gives : 0);
		// The page as it stands with its spaces at a factor and its colophon tight, laid out once: how it ends, or
		// false where the layout failed.
		const trial = ledger.mark();
		const endAt = (factor) => {
			// (The look before taken back and the spaces written at this factor: told to the layout as that, so that
			// it keeps its walk of the boxes, where the measurer can be told: settle.js > measurer > scaled. What a
			// look says is only at which factor the page is settled afresh below, from a change of the root told
			// plainly; every way out of the looks takes the tokens back or writes them outside this word.)
			spaced(measureOnce, () => {
				ledger.rollback(trial);
				write(ctx, tokens, factor);
			});
			if (way) ledger.attr(way.el, LIST_COLUMNS, String(way.columns));
			if (tight) writeTight(ctx, tight);
			let end = null;
			const laid = measureOnce('last', (api) => {
				end = readEnd(ctx, api);
				if (part) end.part = partNow(api);
				// (what the page so is held to cost: asked only of one with a sheet fewer, the only one that can be better)
				if (end.sheets < before.sheets) {
					const priced = priceOf(ctx, api, end.held);
					end.price = priced.price;
					end.count = priced.little.size;
					end.bare = priced.bare;
					end.weight = end.price - end.sheets;
				}
			});
			return laid && end ? end : false;
		};
		const least = endAt(FACTOR_LEAST);
		if (!least) {
			ledger.rollback(trial);
			note({ why: 'a layout failed', factor: FACTOR_LEAST });
			// (a measure that failed: so does every one after it)
			break;
		}
		// WHAT A LOOK VOUCHES FOR: a better page (fewer sheets, at a price lower by WORTH or more), and on such a page
		// the very sheet that was asked about back. `back`: the look at the least factor has both.
		const better = (end) => end.sheets < before.sheets && cheaper(end, standing);
		const back = better(least) && backAt(least);
		const spited = new Map(spite(least, standing) ? [[Math.round(FACTOR_LEAST * 200), { weight: least.weight, back: backAt(least) }]] : []);
		// (what every look that showed a better page showed, by its factor in half percents: what the ends of that
		// page weigh, and whether the sheet that was asked about is back on it. WHAT A SETTLED PAGE IS HELD AGAINST)
		const shown = new Map(better(least) ? [[Math.round(FACTOR_LEAST * 200), { weight: least.weight, back }]] : []);
		// The factors the page is settled afresh at, the mildest first, each with what its look vouches for:
		// [{ at, vouched, weight, back }]. `looked`: what the look says where it vouches for nothing, told together
		// with what comes of the settles that are made all the same.
		let factors = [];
		let looked = null;
		let reckoned = FACTOR_LEAST; // the mildest factor a look vouches for
		let failed = false;
		let failedAt = FACTOR_LEAST; // the factor of the look that failed
		// (SETTLED AFRESH ALL THE SAME: the least factor where the time buys one settle, both where it buys two)
		const inTheDark = () => AFRESH_FACTORS.slice(AFRESH_FACTORS.length - dark).map((at) => ({ at, vouched: false, spare: false, weight: null, back: false }));
		if (least.sheets >= before.sheets) {
			ledger.rollback(trial);
			// (by how much the page misses: what the sheet that is asked about still holds, a part's own where a part is asked about)
			const still = part ? (least.part ? { still: Math.round(least.part.held) } : {}) : { still: Math.round(least.held) };
			looked = { why: 'the least factor saves no sheet', factor: FACTOR_LEAST, ...still };
			factors = inTheDark();
			if (!factors.length) {
				// (nothing is settled: the tries against holes come first and settle the page at these very factors, or the
				// time buys no settle of it; or the way before spent them)
				note({ ...looked, ...(buys === 0 ? { untried: [...AFRESH_FACTORS], cost: Math.round(cost) } : {}) });
				continue;
			}
		} else if (would && !back && !(better(least) && other !== null && least.weight <= other.weight - WORTH) && dark < 1) {
			// (WHICH PAGE IS BETTER: past a page that would do, a way whose look at the least factor has not the sheet that
			// was asked about back, and shows no ends that weigh less by WORTH or more than the kept page's, is a try in
			// the dark, and the time buys none: the looks that reckon a factor are spared)
			ledger.rollback(trial);
			note({ why: 'a page that would do is kept, and the time buys no more', factor: FACTOR_LEAST });
			continue;
		} else {
			// The largest factor that still saves it: reckoned from what the least one gave, and where that one does not
			// hold, the middle between it and the mildest factor known to hold. (What the least factor gave is how far
			// the page's end moved, less the room that stood empty at the foot of the sheet before and plus the space
			// that came back with what opened the last one: neither was given by the spaces. Reckoned with the room in,
			// a sheet that needed 100 px of 300 given looked like one that needed 100 of 500. What a box over the edge
			// drew a second time went with the edge, given by nothing. And what the tight colophon gave, or the list in
			// its columns, is no gain of the spaces either: it is given at any factor, so it counts against the need.)
			// (For a part's end the same, of the sheet it ended on: 0 where it cannot be found again, and the least factor stays.)
			const gain = part
				? least.part ? (part.col - least.part.col) * before.H + part.held - least.part.held - part.again - part.room + part.above : 0
				: (before.sheets - least.sheets) * before.H + before.held - least.held - before.again - before.room + before.above - given;
			const floor = halves(FACTOR_LEAST);
			// What the looks are after: the mildest factor that leaves a better page. Whether the sheet that was asked
			// about is back on it a look cannot say for certain (the page it looks at keeps the breaks of the settle
			// that stands, and a settle afresh sets them anew), so the page is settled afresh at that factor whatever
			// its look says of the sheet; and the mildest look that has the sheet back as well is where the page is
			// settled after it, should that settle not be the answer. (See WHAT A LOOK VOUCHES FOR.)
			let keeps = better(least) ? floor : null; // the mildest factor known to leave a better page
			let holds = back ? floor : null; // the mildest one known to have that sheet back on such a page
			let over = null; // the tightest one known to save no sheet
			let short = null; // while no better page is known: the mildest one known to save a sheet for a page that is no better
			let candidate = halves(reckon(gain, Math.max(1, need - given)));
			// (Where it is the slack alone that asks for the least factor, the factor reckoned without it is tried: the
			// try says whether it holds. A part that needed 19 px of the 27 its one sheet gave was drawn at 85% where
			// 89% bring it back.)
			if (candidate <= floor) candidate = halves(reckon(gain, Math.max(1, need - SLACK - given)));
			// (And where the reckoning says the least all the same, the middle between it and the mildest factor is tried:
			// the reckoning is a guess, and it is at its worst with the list in columns, whose gift it counts in full where
			// an address that breaks takes two rows, so that the spaces seem to have given nothing. Of 132 pages drawn by
			// lot that the list and the spaces saved at 85%, 100 hold at 88.5% or milder, 74 at 92%. Where the time
			// buys two looks: a guess that does not hold says nothing without the one between it and the least.)
			if (candidate <= floor && looks > 1) candidate = Math.floor((floor + halves(FACTOR_MOST)) / 2);
			let made = 0; // the looks made at factors milder than the least
			while (made < looks && candidate > floor) {
				made += 1;
				const end = endAt(candidate / 200);
				if (!end) {
					failed = true;
					failedAt = candidate / 200;
					break;
				}
				if (spite(end, standing)) spited.set(candidate, { weight: end.weight, back: backAt(end) });
				if (better(end)) {
					// (every factor that is looked at is milder than the mildest one known to leave a better page)
					keeps = candidate;
					shown.set(candidate, { weight: end.weight, back: backAt(end) });
					if (backAt(end)) holds = candidate;
					if (over === null) break;
				} else if (keeps === null && end.sheets < before.sheets) short = candidate;
				else over = candidate;
				// (MILDER, NOT TIGHTER, past a look that saves a sheet for a page that is no better, WHILE NO BETTER PAGE IS
				// KNOWN; with one known at a tighter factor the mildest better page is looked for between the two, and
				// the looks stay there: see WHAT A LOOK VOUCHES FOR. A look is no settle: twice in 1,150 page states a
				// better page stood at a factor the looks had passed)
				const from = Math.max(keeps === null ? floor : keeps, short === null ? floor : short);
				const to = over === null ? halves(FACTOR_MOST) + 1 : over;
				candidate = Math.floor((from + to) / 2);
				if (!(candidate >= from + halves(FACTOR_STEP) && candidate < to)) break;
			}
			// (The mildest better page has not the sheet back in its look, and a tighter one has: the looks that are
			// left go to the mildest factor between the two whose look is a better page WITH the sheet back. That is
			// where the page is settled should the first settle not be the answer; without them it was the tighter
			// of the two, which is the least factor more often than not. A public page in Compact with the site's
			// face and its sections on new sheets stood at 79 sheets: a better page without the sheet at 98%, one
			// with it at 85%, and settled at 85% two of its sections ended on two lines each.)
			if (!failed && keeps !== null && holds !== null && holds < keeps) {
				let under = keeps; // the tightest factor known not to have the sheet back on a better page
				while (made < looks) {
					const middle = Math.floor((holds + under) / 2);
					if (!(middle >= holds + halves(FACTOR_STEP) && middle < under)) break;
					made += 1;
					const end = endAt(middle / 200);
					if (!end) {
						failed = true;
						failedAt = middle / 200;
						break;
					}
					if (better(end)) shown.set(middle, { weight: end.weight, back: backAt(end) });
					if (better(end) && backAt(end)) holds = middle;
					else under = middle;
				}
			}
			if (!failed) {
				if (keeps === null && spited.size) {
					const halfs = [...spited.keys()].sort((a, b) => b - a);
					reckoned = halfs[0] / 200;
					const own = halfs.filter((half, i) => i === 0 || half === floor).map((half) => ({ at: half / 200, vouched: true, spare: false, ...spited.get(half) }));
					factors = [...inTheDark().filter((one) => !own.some((o) => o.at === one.at)), ...own].sort((a, b) => b.at - a.at);
				} else if (keeps === null) {
					// (No look leaves a better page: the page has a sheet fewer and ends that hold less. What is settled all
					// the same is settled in the dark, as where the least factor saves no sheet.)
					ledger.rollback(trial);
					looked = { why: 'the least factor leaves no better page', factor: FACTOR_LEAST };
					factors = inTheDark();
					if (!factors.length) {
						note({ ...looked, ...(buys === 0 ? { untried: [...AFRESH_FACTORS], cost: Math.round(cost) } : {}) });
						continue;
					}
				} else {
					// (The mildest factor that leaves a better page; and after it, where that settle is not the answer, the
					// mildest one whose look had the sheet back, or the least where no look had or that is the same factor.)
					reckoned = keeps / 200;
					const entry = (half, vouched, spare) => ({ at: half / 200, vouched, spare, ...(shown.get(half) || { weight: null, back: false }) });
					const next = holds !== null && holds < keeps ? holds : keeps > floor ? floor : null;
					// (the other looks that showed a better page at a tighter factor: `spare`, settled at only for ends that weigh less)
					const spares = [...shown.keys()].filter((half) => half < keeps && half !== next);
					factors = [entry(keeps, true, false), ...[...(next === null ? [] : [next]), ...spares].sort((a, b) => b - a).map((half) => (half === next ? entry(half, half !== floor || better(least), false) : entry(half, true, true)))];
				}
			}
		}

		// The page settled afresh with the factor: and where its holes then fall otherwise and no sheet is saved,
		// once more with the least one. (The list in columns again each time: this way's, or what an asking before set.)
		let why = failed ? 'a layout failed' : null;
		let at = failed ? failedAt : reckoned; // the factor `why` is said of: the last one settled afresh, or the one of a look that failed
		let ended = false; // a measure failed, and so does every one after it
		const settled = []; // the factors the page was settled afresh at
		let up = false; // a milder factor was put in after the first settle (A HOLE AT THE FIRST FACTOR)
		/**
		 * Whether a settle at an entry of `factors` is bought as a try in the dark: one that no look vouches for; and
		 * past a page that would do (`past`) every settle but one whose way's look at the least factor, or whose own,
		 * has the sheet that was asked about back, or whose own shows ends that weigh less by WORTH or more than those
		 * of the page that is kept (`than`).
		 */
		/** Whether the look at an entry shows ends that weigh less by WORTH or more than those of a page (`than`). */
		const lighterAt = (one, than) => one.weight !== null && than !== null && one.weight <= than.weight - WORTH;
		const inDark = (one, past, than) => !one.vouched || (past && !back && !one.back && !lighterAt(one, than));
		/** Whether a settle is made at an entry at all, a page being kept or not: a spare one, and every one once the asking goes on for lighter ends only, where its look shows them. */
		const asked = (one, than) => !(one.spare || seek) || lighterAt(one, than);
		for (let nth = 0; nth < factors.length; nth += 1) {
			const { at: spaces, vouched, guess = false, behind = false } = factors[nth];
			// (the guess that stands behind the settles a look vouches for: made only where none of them gave a page that
			// would do. A page that only a guess gave, in the way before this one, is no such page.)
			if (behind && would) continue;
			if (!guess && !asked(factors[nth], other)) continue;
			const bought = inDark(factors[nth], would, other);
			if (bought && dark < 1) {
				// (the time buys no more settles in the dark: of what is left, only a guess that stands behind is made)
				const guessAt = factors.findIndex((one, place) => place > nth && one.behind);
				if (guessAt < 0) break;
				nth = guessAt - 1;
				continue;
			}
			if (bought) dark -= 1;
			at = spaces;
			settled.push(spaces);
			ledger.rollback(mark);
			write(ctx, tokens, spaces);
			const set = way || stands;
			if (set) ledger.attr(set.el, LIST_COLUMNS, String(set.columns));
			const run = settle();
			const firm = Boolean(run && run.numbered && run.numbered.firm);
			let after = null;
			let now = null; // what the page settled afresh is held to cost and what ends on a few lines on it, where it has a sheet fewer
			const laid = firm ? measureOnce('last', (api) => {
				after = readEnd(ctx, api);
				if (after.sheets < before.sheets) now = priceOf(ctx, api, after.held);
			}) : null;
			const fewer = Boolean(after && after.sheets < before.sheets);
			// (WHICH PAGE IS BETTER: one with fewer sheets that is held to cost less by WORTH or more)
			const worth = Boolean(fewer && now && cheaper(now, standing));
			const holed = fewer && emptiness(run) > emptiness(first) + HOLES_SLACK;
			// (the page that stood had turned nothing, or it would not be asked: one that turns a piece is another page. See fewerHoles)
			const wide = fewer && turnedIn(run) > 0;
			// (what was settled, for the tries against holes: they do not settle a page a second time. fewerHoles > NOTHING SETTLED TWICE)
			if (known && laid) known.push({ factor: spaces, list: set ? Number(set.columns) : 1, sheets: after.sheets, holes: holesLeft(run), empty: emptiness(run), turned: turnedIn(run), price: now ? now.price : null, bare: now ? now.bare : 0 });
			else if (known && run && run.numbered && !firm) known.push({ factor: spaces, list: set ? Number(set.columns) : 1, firm: false });
			let open = false; // the page would do, and the asking goes on past it
			if (!worth && !reserve && !other && now && !holed && !wide && spite({ ...now, count: now.little.size }, standing)) {
				const kept = ledger.since(mark);
				if (kept) reserve = { run, factor: spaces, way, to: after.sheets, afresh: !vouched || guess, price: now.price, bare: now.bare, near: now.near, weight: now.price - after.sheets, gone: now.little.has(target) ? 'another' : null, notes: kept, stood: stood ? stood() : null };
			}
			if (worth && !holed && !wide) {
				// (`gone`, of a page on which the sheet that was asked about stands: 'another' sheet that held little is back, or 'none' of them)
				const stays = now.little.has(target);
				const weight = now.price - after.sheets;
				const page = { run, factor: spaces, way, to: after.sheets, afresh: !vouched || guess, price: now.price, bare: now.bare, near: now.near, weight, gone: !stays ? null : [...was].some((end) => !now.little.has(end)) ? 'another' : 'none' };
				// WHICH OF TWO PAGES THAT WOULD DO (see WHICH PAGE IS BETTER): one that has the sheet that was asked about
				// back is the better unless its ends weigh more by WORTH or more than those of the one on which it stays;
				// of two that both have it back, or one that has it not against one that has, the later is the better
				// where its ends weigh less by WORTH or more; of two on which it stays, the one that is held to cost less
				// by WORTH or more. Else the one that is kept stays, which came first and is the milder.
				const beats = !other
					|| (other.gone !== null && !stays ? weight < other.weight + WORTH
						: other.gone !== null ? cheaper({ sheets: page.to, price: page.price, bare: page.bare }, { sheets: other.to, price: other.price, near: other.near })
							: weight <= other.weight - WORTH);
				const than = beats ? page : other;
				// THE ASKING GOES ON past a page that would do: where the sheet that was asked about still holds little on
				// it, for that sheet, as long as a factor or a way is left to ask; where that sheet is back, only where a
				// look shows ends that weigh less by WORTH or more at a factor of this way that is yet to come and that
				// the time buys (WHAT A SETTLED PAGE IS HELD AGAINST).
				const lookingFor = seek || !stays;
				let further = false;
				for (let later = nth + 1; later < factors.length && !further; later += 1) {
					const one = factors[later];
					if (!((one.spare || lookingFor) ? lighterAt(one, than) : true)) continue;
					if (inDark(one, would || (vouched && !guess), than) && dark < 1) break;
					further = true;
				}
				open = stays && !seek ? further || way !== ways[ways.length - 1] : further;
				if (!open && beats) return answer(page);
				if (vouched && !guess) would = true;
				if (!stays) seek = true;
				const kept = beats ? ledger.since(mark) : null;
				if (kept) other = { ...page, notes: kept, stood: stood ? stood() : null };
				// (it ends the asking, and the page that is kept is the answer: its ends weigh no more, or it is the milder)
				if (!open) {
					enough = true;
					break;
				}
			}
			// A HOLE AT THE FIRST FACTOR: the first settle of a way saves the sheet for a better page and leaves a hole
			// that the page had not. One settle is made half way from its factor to 1: next, before the tighter one;
			// but where the tries against holes are still to come (`waits`: the page has holes left and is asked
			// before them), last of the way (`behind`), and only where no settle that a look vouches for gave a page
			// that would do. Those tries settle the page at the tight factors whatever is found here.
			if (worth && holed && !wide && vouched && !up && settled.length === 1 && spaces > FACTOR_LEAST && spaces < FACTOR_MOST - FACTOR_STEP) {
				up = true;
				const milder = { at: Math.floor((spaces + 1) * 100) / 200, vouched: true, guess: true, weight: null, back: false };
				if (waits) factors.push({ ...milder, behind: true });
				else factors.splice(nth + 1, 0, milder);
			}
			// (steps that numbered nothing, or a look that failed: a measure failed, which is told as that and not as
			// a page that does not end firm, and so does every one after it)
			const broke = !run || !run.numbered || (firm && !laid);
			why = broke ? 'a layout failed' : wide ? 'it saves a sheet and turns a piece the page had not turned' : holed ? 'it saves a sheet and leaves a hole' : !firm ? 'settled afresh it does not end firm' : fewer ? (worth ? (open && !now.little.has(target) ? 'a look shows ends that hold more at a tighter factor' : 'settled afresh it ends on a few lines all the same') : 'it saves a sheet and leaves another that holds little') : 'settled afresh it saves no sheet';
			if (broke) {
				ended = true;
				break;
			}
		}
		// (the page that is kept is the answer: it is made again below, and the settle that stood is not)
		if (enough) break;
		// Not saved after all: the settle that stood, made again change for change.
		ledger.rollback(mark);
		if (!ledger.redo(notes)) {
			// (never seen: the notes name nodes that stand; the page is then settled once more, as it was first.
			// Nothing waits for the tries against holes then: the caller is not told so, and neither is the step.)
			ledger.rollback(mark);
			note({ why: `${why === null && settled.length === 0 ? PASSED_OVER : why}, and the first settle could not be made again`, factor: at });
			told({ saved: false, ...vain(), ...(late ? { late: true } : {}) });
			return { run: settle(), factor: 1, from: before.sheets, to: before.sheets };
		}
		// (a way of which no factor was settled at, each passed over for the page that is kept: that is its reason)
		if (why === null && settled.length === 0) why = PASSED_OVER;
		// (where the look saved nothing: what it said, and beside it what came of the settles made all the same)
		note(looked ? { ...looked, afresh: { at: settled, why } } : { why, factor: at });
		// (the page stands as it stood: the next way starts from it. None after a measure that failed.)
		if (failed || ended) break;
	}
	if (!other && reserve) other = reserve;
	if (other) {
		// WHICH PAGE IS BETTER: nothing brought back the one that was asked about, and the page that was kept is
		// made again from its notes, change for change, with what the caller keeps of a settle beside the page.
		ledger.rollback(mark);
		if (ledger.redo(other.notes)) {
			if (restore) restore(other.stood);
			return answer(other);
		}
		// (never seen: its notes name nodes that stand; the settle that stood is made again then, as after every try)
		ledger.rollback(mark);
		if (!ledger.redo(notes)) {
			ledger.rollback(mark);
			told({ saved: false, ...vain(), why: 'the first settle could not be made again', ...(late ? { late: true } : {}) });
			return { run: settle(), factor: 1, from: before.sheets, to: before.sheets };
		}
	}
	return gaveUp(vain());
}

/** How many holes a settle's run left that nothing closed. */
function holesLeft(run) {
	return run && run.holes && Array.isArray(run.holes.left) ? run.holes.left.length : 0;
}

/** Whether a picture that is none of the hole's own closed a hole of this run (holes.js > A PICTURE ABOVE THE BLOCK GIVES). */
function borrowed(run) {
	return Boolean(run && run.holes && Array.isArray(run.holes.closed) && run.holes.closed.some((hole) => hole.gave !== undefined));
}

/** How many blocks a settle's run let break or let go for a hole: a listing, a box, a text, an item of a list. */
function partedIn(run) {
	return run && run.holes && Array.isArray(run.holes.closed) ? run.holes.closed.filter((hole) => hole.released || hole.parted || hole.freed).length : 0;
}

/** How much the pictures of the page as it stands are drawn smaller, all told: the sum of what each lost of its size. */
function shrunkBy(ctx) {
	let sum = 0;
	for (const el of Array.from(ctx.text.querySelectorAll('[data-pe-fitted]'))) sum += Math.max(0, 1 - (Number.parseFloat(el.getAttribute('data-pe-fitted')) || 100) / 100);
	return sum;
}

/** How many pieces a settle's run turned to landscape sheets. */
function turnedIn(run) {
	if (!run) return 0;
	return Array.isArray(run.turned) ? run.turned.length : Number(run.turned) || 0;
}

/** Settles a page that ends with holes afresh from smaller spaces, and keeps the page that leaves fewer (see the contract). */
export function fewerHoles(ctx, measureOnce, { mark, turned = [], settle, run, factor = 1, measures = 0, stood = null, restore = null, known = null }) {
	const { ledger } = ctx;
	if (!ctx.caps.exactCount || (Array.isArray(turned) ? turned.length : turned) || !ctx.text) return null;
	if (typeof ledger.since !== 'function' || typeof ledger.redo !== 'function') return null;
	const holes = holesLeft(run);
	// (No hole is left, but a picture gave for one that was none of its own: smaller spaces may do without it. The
	// tries are settled without such pictures then, and a page is better that has a sheet less, or draws its
	// pictures smaller by less.)
	const forPicture = holes === 0 && borrowed(run);
	if (holes === 0 && !forPicture) return null;
	const shrunk = forPicture ? shrunkBy(ctx) : 0;
	const under = HOLE_FACTORS.filter((one) => one <= factor - FACTOR_STEP + 1e-9);
	if (!under.length) return null;
	let sheets = 0;
	// (what is said of the tries where the page was too heavy for every factor)
	let heavy = {};
	const told = (data) => {
		ctx.log.step('spaces', 0, { holes, ...(sheets ? { sheets } : {}), ...heavy, ...data });
		return null;
	};
	const elements = ctx.text.querySelectorAll('*').length;
	if (!weighs(elements)) return told({ kept: false, why: 'too heavy', elements });
	// (the way back: the settle that stands, change for change. Without it nothing is tried.)
	const notes = ledger.since(mark);
	if (!notes) return told({ kept: false, why: 'no logbook of the settle that stands' });
	// (The tokens' own values are those of the page without a factor on it, read after the way back below. Where
	// the page that stands has no factor, they are read here already, under its layout, which costs nothing: asked
	// after the way back, with the page changed, the question has the browser work out every style and lay the
	// whole page out at the window's width, a layout nothing reads. They are the same values where the root is
	// the same then as now, name for name: a token is the root's own, and no rule gives one by what the page holds.)
	const root = ctx.doc.documentElement;
	const rootAs = () => (typeof root.getAttributeNames === 'function' ? root.getAttributeNames().map((name) => `${name}=${root.getAttribute(name)}`).join('\n') : null);
	let early = null;
	let standing = null; // what the page that stands is held to cost, and what ends on a few lines on it (priceOf)
	if (!measureOnce('spaces', (api) => {
		sheets = api.sheets;
		standing = priceOf(ctx, api);
		if (factor === 1) early = { root: rootAs(), tokens: readTokens(ctx) };
	})) return told({ kept: false, why: 'a layout failed' });
	// (as many factors as the time buys at what a settle of this page is reckoned to cost: by its weight, never by a clock)
	const cost = settleCost(measures, elements, sheets);
	// (As many factors as the time buys settles: the mildest first. Where the asking about the last sheet has
	// settled the page at one of them already and it was no better, that one costs nothing here and the next
	// is the one the time buys: NOTHING SETTLED TWICE.)
	const settledBefore = (one) => Boolean(known) && known.some((was) => Math.round(was.factor * 200) === Math.round(one * 200));
	const afford = factorsFor(cost);
	const factors = [];
	for (const one of under) {
		if (!settledBefore(one) && factors.filter((had) => !settledBefore(had)).length >= afford) continue;
		factors.push(one);
	}
	const leftOut = new Set(under.filter((one) => !factors.includes(one)));
	const tellLeftOut = () => {
		const untried = under.filter((one) => leftOut.has(one) && !tried.some((row) => row.factor === one));
		heavy = untried.length ? { untried, cost: Math.round(cost) } : {};
	};
	// THE LIST IN THE TRIES. The list of addresses that the last sheet's asking set in columns stands so in a try:
	// the page a try is held against has it so, and with the list back in one column a try was a sheet longer for
	// that alone and was turned down for it, its hole closed or not. But the columns can be what makes the hole: a
	// list in columns has no place to break before the lines the closing lines are kept with, so it goes to the
	// next sheet whole and leaves the foot before it empty, where in one column its first addresses fill that foot
	// (a page drawn by lot, at 92%: no hole with the list in one column, a third of a sheet empty with it in two;
	// every try was turned down for a hole of its own making, and the hole that smaller spaces close stayed).
	// So the factors whose page with the list in columns is no better are settled once more with the list in one
	// column, as far as the time buys settles (settlesFor). Every factor with the columns first: that is the page
	// the last sheet was saved on, and one a picture may then save a further sheet of. (One column tried right
	// after the columns, factor by factor: a page drawn by lot that 85% leaves without a hole on four sheets, its
	// list in columns, was kept at 92% with the list in one column, on five, the last of them a fifth full.)
	const set = listSet(ctx);
	const attempts = [...(set ? factors.map((one) => [one, set]) : []), ...factors.map((one) => [one, null])];
	let buys = settlesFor(cost);
	const tried = [];
	// (the tokens' own values are read off the page without a factor on it: the one that stands may have one)
	ledger.rollback(mark);
	const tokens = early && early.root !== null && early.root === rootAs() ? early.tokens : readTokens(ctx);
	tellLeftOut();
	let best = null; // the best page so far that is better than the one that stood: { run, factor, sheets, holes, less, price, little, notes, kept }
	let last = null; // the try whose page stands now, where a settle left one
	let why = tokens.length ? null : 'no tokens';
	const good = new Set(); // the factors whose page with the list in columns was the best so far when it was tried: one column is not tried at them
	for (const attempt of tokens.length ? attempts : []) {
		const [spaces, cols] = attempt;
		if (set && !cols && good.has(spaces)) continue;
		// (Past a page without a hole a try is made only for an end that holds little: with smaller spaces yet,
		// and the list as that page has it. One column takes more room, and a milder factor gives no sheet.)
		if (best && best.holes === 0 && !borrowed(best.run) && !(spaces < best.factor && cols === best.attempt[1])) continue;
		// (what the try says of itself: the factor, and how many columns the list stood in where an asking had set it)
		const row = { factor: spaces, ...(set ? { list: cols ? Number(cols.columns) : 1 } : {}) };
		// (what the try is held against: the best page so far, or the one that stood)
		const ref = best || { run, sheets, holes, less: shrunk, price: standing.price, near: standing.near, parts: standing.parts, little: standing.little.size > 0 };
		// (no hole is left on that page, and a picture gave for one that was none of its own: the next may only do better without a borrowed picture)
		const free = best ? best.holes === 0 && borrowed(best.run) : forPicture;
		// NOTHING SETTLED TWICE. The asking about the last sheet may have settled the page at this very factor with
		// the list as it is here, and told what came of it (`known`): a settle from the settle's start with a factor
		// and the list's columns written is the same page whoever makes it. Where that page is no better than the
		// one this try is held against, it is not made again: the try is told as `known`, and the time it would
		// have taken is left for the next factor. (A long public page with everything open was settled at 92% twice,
		// a second apart, and the time then bought no settle at 85%, where the page loses the sheet of a few lines.)
		// A page that would be kept is settled again, for its run and its notes.
		const seen = !free && known ? known.find((one) => Math.round(one.factor * 200) === Math.round(spaces * 200) && one.list === (cols ? Number(cols.columns) : 1)) : null;
		if (seen) {
			const firmSeen = seen.firm !== false;
			const worthSeen = firmSeen && ref.little && seen.holes === ref.holes && seen.sheets < ref.sheets && seen.price !== null && cheaper({ sheets: seen.sheets, price: seen.price, bare: seen.bare }, ref) && seen.empty <= emptiness(ref.run) + HOLES_SLACK;
			// (a hole fewer, or as many on the better page: cheaper() has asked about a new bare end, as below)
			if (!(firmSeen && !seen.turned && seen.sheets <= sheets && (seen.holes < ref.holes || worthSeen))) {
				tried.push(firmSeen ? { ...row, sheets: seen.sheets, holes: seen.holes, ...(seen.turned ? { turned: seen.turned } : {}), known: true } : { ...row, firm: false, known: true });
				tellLeftOut();
				continue;
			}
		}
		if (buys < 1) {
			leftOut.add(spaces);
			tellLeftOut();
			continue;
		}
		buys -= 1;
		ledger.rollback(mark);
		write(ctx, tokens, spaces);
		if (cols) ledger.attr(cols.el, LIST_COLUMNS, String(cols.columns));
		const next = settle(!free);
		const firm = Boolean(next && next.numbered && next.numbered.firm);
		let count = 0;
		let priced = null;
		const laid = firm ? measureOnce('spaces', (api) => {
			count = api.sheets;
			priced = priceOf(ctx, api);
		}) : null;
		last = null;
		if (!laid) {
			tried.push({ ...row, firm: false });
			// (steps that numbered nothing, or a look that failed: a measure failed, and so does every one after it)
			if (!next || !next.numbered || firm) {
				why = 'a layout failed';
				break;
			}
			continue;
		}
		const left = holesLeft(next);
		// (A page with a piece on a landscape sheet is not asked at all, and a try that turns one the page had not
		// turned is no better page: with smaller type a formula broken into lines came to have a landscape sheet's
		// worth of its own size, was turned, and the foot before a landscape sheet is no hole. The try "left no
		// hole" with that foot as empty as it was, and the reader had a sheet on its side for nothing.)
		const wide = turnedIn(next);
		// NO NEW BARE END (bareNew), here of every try that closes no hole: a sheet saved or a picture back at its
		// size is not worth a line or two alone on a sheet where the page the try is held against has no end as good
		// as bare. (A long public page with its sections on sheets of their own and a picture that gave: at 85% it
		// had three sheets fewer and no hole, and two lines alone on its fourth sheet, 4% of it, where a tenth had
		// stood. Such a try was asked for no price.) The try tells how many it has: `bare`. A try that leaves a hole
		// FEWER is asked for its earlier parts' ends alone: a line or two alone on the page's own last sheet is let
		// pass, since that sheet is asked about next, and a picture or the list may bring the lines back; a part's
		// end is asked about by nobody after this (the spaces alone bring it back, and they have given).
		const bared = bareNew(priced, ref) && (left >= ref.holes || bareNew(priced.parts, ref.parts || {}));
		tried.push({ ...row, sheets: count, holes: left, ...(wide ? { turned: wide } : {}), ...(bared ? { bare: priced.bare } : {}) });
		last = attempt;
		const less = left === 0 ? shrunkBy(ctx) : 0;
		// (Among pages of as many sheets a try is no better that let more blocks break or go than the page it is held
		// against: smaller spaces that do not close the hole leave it to the next repair, which lets a listing break,
		// and the page was kept for a few hundredths of a picture's size: what the picture above gives for was undone.
		// And "more than three hundredths" is asked in whole hundredths, as the marks hold the sizes: of sums of
		// fractions that are three apart to the last figure, their rounding decided.)
		const hundredths = (size) => Math.round(size * 100);
		// (WITH AS MANY HOLES: where the page a try is held against ends on a few lines, a try with as many holes is
		// better as a page settled afresh for a last sheet is: fewer sheets, a price lower by WORTH or more, and no
		// more of its feet left empty. lastSheet > WHICH PAGE IS BETTER)
		const worth = ref.little && left === ref.holes && count < ref.sheets && cheaper({ sheets: count, price: priced.price, bare: priced.bare }, ref) && emptiness(next) <= emptiness(ref.run) + HOLES_SLACK;
		const better = free
			? left === 0 && (count < ref.sheets || (count === ref.sheets && partedIn(next) <= partedIn(ref.run) && hundredths(less) < hundredths(ref.less) - 3))
			: left < ref.holes || worth;
		if (!wide && !bared && count <= sheets && better) {
			const kept = ledger.since(mark);
			if (kept) {
				best = { attempt, run: next, factor: spaces, sheets: count, holes: left, less, price: priced.price, near: priced.near, parts: priced.parts, little: priced.little.size > 0, notes: kept, kept: stood ? stood() : null };
				if (cols) good.add(spaces);
			}
		}
		// (No hole is left, no picture gave for one, and no end holds little: nothing is left to try for. A page
		// that ends on a few lines is tried at the next factor as well: the spaces may give once more.)
		if (best && best.holes === 0 && !borrowed(best.run) && !best.little) break;
	}
	// (how many columns the list stands in on the page that is kept, where an asking had set it in columns)
	const listOf = (page) => (set ? { list: page.attempt[1] ? Number(set.columns) : 1 } : {});
	if (best && last === best.attempt) {
		ctx.log.step('spaces', 0, { holes, sheets, ...heavy, tried, kept: best.factor, ...listOf(best) });
		return { run: best.run, factor: best.factor, from: sheets, to: best.sheets, holes: best.holes, ...listOf(best) };
	}
	// The page that is kept does not stand: it is made again from its notes, change for change. The better one
	// found before a later try, or the one that stood.
	ledger.rollback(mark);
	if (best && ledger.redo(best.notes)) {
		if (restore) restore(best.kept);
		ctx.log.step('spaces', 0, { holes, sheets, ...heavy, tried, kept: best.factor, ...listOf(best) });
		return { run: best.run, factor: best.factor, from: sheets, to: best.sheets, holes: best.holes, ...listOf(best) };
	}
	if (best) ledger.rollback(mark);
	if (!ledger.redo(notes)) {
		// (never seen: the notes name nodes that stand; the page is then settled once more, as it was first)
		ledger.rollback(mark);
		told({ tried, kept: false, why: 'the settle that stood could not be made again' });
		return { run: settle(), factor: 1, from: sheets, to: sheets, holes };
	}
	return told({ tried, kept: false, why: why || 'no page with fewer holes' });
}

/**
 * The list of addresses back in one column, where it stands in columns and need not (THE LIST BACK IN ONE COLUMN):
 * taken back, the holes asked and the sheets numbered once more (`more`, as a list or a picture is tried), and
 * kept so where the page has no more sheets for it, does not end on a sheet that holds little, and has no more
 * holes left than the run that stood (`first`), by their number as by what they leave empty. Answers { run, to }
 * for the page that then stands, or null with the page as it stood, change for change.
 */
export function listBack(ctx, measureOnce, { more, first }) {
	const { ledger } = ctx;
	if (!ctx.caps.exactCount || !ctx.text || typeof more !== 'function') return null;
	const set = listSet(ctx);
	if (!set) return null;
	let was = null;
	if (!measureOnce('last', (api) => { was = readEnd(ctx, api); }) || !was) return null;
	const trial = ledger.mark();
	ledger.attr(set.el, LIST_COLUMNS, null);
	const next = more();
	const firm = Boolean(next && next.numbered && next.numbered.firm);
	let now = null;
	const laid = firm ? measureOnce('last', (api) => { now = readEnd(ctx, api); }) : null;
	const thin = (end) => end.sheets >= 2 && end.held > 0 && end.held <= LAST_FILL * end.H;
	// (a last sheet that holds little is no reason against it where the page ended so with the list in columns as well)
	if (laid && now && now.sheets <= was.sheets && (!thin(now) || thin(was)) && emptiness(next) <= emptiness(first) + HOLES_SLACK && holesLeft(next) <= holesLeft(first)) {
		ctx.log.step('last-sheet', 0, { sheets: was.sheets, list: 1, back: true, to: now.sheets });
		return { run: next, to: now.sheets };
	}
	ledger.rollback(trial);
	return null;
}
