/**
 * faces.js: the faces of the print type, there before the sheets are counted. The edition sets its own type
 * (shared/css/print/_tokens.scss: --pe-sans and --pe-mono, and the headings' own weight), so it can call for
 * a face the screen never used: all the code of a page in the edition's mono, a heading's code in its
 * semibold. A browser asks for a face's file only when a layout needs it, which is the first layout after
 * the edition went on, and until the file is there it draws the next family of the stack in its place. A
 * count made in that moment is a count of the stand-in's widths. (Counted on the reference sites: the file
 * is there some 17 ms later, from the browser's own store; of 34 pages of one site, 16 called for such a
 * face; and on one page of another a card's heading ran a line longer in the stand-in, so the page was
 * counted with five sheets and a hole where it prints on four without one.) Nothing in a count can wait: it
 * is synchronous, and so is a print the browser starts by itself. So whoever can wait asks here first: the
 * options step before each count (components/PrintEdition/Studio/Studio.jsx), a tool before its own.
 *
 * THE CONTRACT
 *   facesLoading(doc)          the faces of the document that are on their way now, as the browser's FontFace
 *                              objects; null where the browser cannot list them.
 *   createArrivals()           what has come of the faces that were on their way, for a caller that measured
 *                              while they were (A FACE THAT HAS COME): { heed(faces), note(doc), since(note) }.
 *                              heed(faces) listens for these faces, FontFace objects that are on their way,
 *                              each once. note(doc) heeds the faces of the document that are on their way now
 *                              and returns a note of all that are awaited at this moment; since(note) names
 *                              those of the note's faces whose file has come since it was taken.
 *   faceName(face)             "family weight style", as the report names a face.
 *   whenFaces(win, doc, opts)  null where no face is on its way: there is nothing to wait for, and the caller
 *                              goes on in the same go. Else a promise of { faces, waited, late, came } that
 *                              is always kept: once no face is on its way any more, or `limit` ms later
 *                              (late: true; the caller counts with what is there). `faces`: the names of all
 *                              it waited for; `came`: the names of those whose files came meanwhile (a file
 *                              that failed is not among them); `waited`: ms. `limit: null` waits for the
 *                              faces however long they take: for a caller that has counted already and
 *                              counts once more when they are there (a file that never answers leaves that
 *                              promise open, which costs nothing). `arrival: true` ends the wait
 *                              FACES_LIMIT_MS after the first file has come or failed, whatever is still on
 *                              its way then (late: true): what has come is shown soon, and the caller asks
 *                              again for the rest. (Without it a caller with no limit waited for the slowest
 *                              file of all, and one file that never answered kept every other's sheets from
 *                              the reader for good.) `skip(name)`: true for a face nobody waits for any
 *                              more (lifecycle.js: one whose limit has run out before); such a face is not
 *                              among those on their way here.
 *   - A layout is asked for first (flush: false leaves that out): right after the edition went on no layout
 *     has called for anything yet. Where the page was just drawn that costs nothing.
 *   - A face that arrives can call for another (the next family of a stack, where a file fails), so the page
 *     is looked at again after every arrival. A file that fails is an arrival too: the stand-in then stays.
 *   - A face that cannot say when it is there (its `loaded` throws, or is no promise) is waited for until the
 *     limit and no longer; no browser is known to have such a face.
 *   - It changes nothing on the page.
 *
 *   askAhead(doc)              asks for the faces whose files came inside the page's stylesheets, and returns
 *                              how many there are.
 *
 * WHAT IS ASKED FOR AHEAD, AND WHAT IS NOT
 *   A build writes a small file into the stylesheet itself, as a data: address in the rule that names the
 *   face. Every reader of the page has it then, and asking for it is no request, only its decoding. The three
 *   weights of the edition's mono come so on each of the reference sites. lifecycle.js asks for such faces at
 *   idle, at every page view (in ready()): 1 ms to find them, and once 2 to 5 to have them. (A browser works
 *   out the styles of the whole page anew as a face comes: on a page of maths of 100,000 elements and more
 *   that makes some 50 ms.) So the edition's pieces measure in the face itself from the first enter on, a
 *   count has nothing to wait for, and a print the browser starts by itself has the face as well.
 *   A face with a file of its own is not asked for ahead: at idle, for every reader, that would cost each of
 *   them the file whether they print or not, which is the site's to decide. Such a face is waited for where
 *   someone can wait (above), and what the pieces measured meanwhile they measure again (lifecycle.js,
 *   piecesAgain). So it is with any face where the edition goes on before the idle work is done, or where a
 *   stylesheet with a face of its own came after it (a code editor's: the browser can make every face of the
 *   document anew then). A print the browser starts by itself (Ctrl/Cmd+P) enters and counts in one go and
 *   cannot wait: on a page view that never had the edition on, such a face is drawn by its stand-in for that
 *   one print, count and sheets alike.
 *
 * A FACE THAT HAS COME
 *   Whoever measured while a face was on its way measured its stand-in, and has to know when the face is there
 *   (lifecycle.js: the pieces run once more, the count is made anew). That is heard from the face's own promise
 *   (FontFace.loaded), from the moment the face is first seen on its way, and never read off the document's list
 *   of faces afterwards. The list cannot be asked that:
 *   - a browser makes every face of a document ANEW whenever the rules of a stylesheet that names a face change,
 *     and a measure changes such rules twice (measure/paginate.js > flipMedia has the print rules of the site's
 *     own stylesheet answer on screen, and takes that back). In that instant every face of the list reads
 *     'unloaded', the ones that have long come too, and only a layout that calls for a face gives it its state
 *     back. (Asked by how many faces of a name read 'loaded': a count that began by taking the preview's layout
 *     away found none, took the faces that had come for not come, left the pieces as the stand-ins had them, and
 *     counted a public page of 75 sheets as 70, a line that no longer fitted sticking out 13 px past the sheet.)
 *   - a face that no layout calls for any more is let go without its file ever having come ('loading', then
 *     'unloaded'): the screen's own code face is always such a one once the edition's type is on. Taken for an
 *     arrival, it had a print count the page anew for nothing, 20.7 s on one public page.
 *   The face that was listened to is held until its promise is settled, so one that the browser has made anew
 *   meanwhile is still heard: its file comes all the same. A promise that is broken (the file failed) is no
 *   arrival: the stand-in is what prints then, and what was measured in it stands. A note names every face that
 *   is awaited when it is taken, the ones the list shows on their way and the ones heeded before that have not
 *   answered yet, whatever the list makes of them in that instant.
 *   LOADED, AND NOT YET HEARD. A face is there for a layout from the moment its own status reads 'loaded', and
 *   its promise is heard a little later: after the work of whoever heard the face before it, when several files
 *   come together. Work that begins in that moment measures in the face itself. So a note and an answer look at
 *   the held faces first, and one whose own status reads 'loaded' has come, as if heard (that reading is never
 *   wrong the other way: only a file that came makes it). (Asked by the promises alone, a count that began as the
 *   first of three files was heard took the other two for not come: the pieces stayed as the stand-ins had them
 *   under a page set in the faces themselves, a public page of 75 sheets was counted and shown with 70, and it
 *   stood so, since nothing was on its way any more that a new count could wait for.)
 *
 * HOW TO CHANGE IT
 *   How long the faces may take before the count goes on without them: FACES_LIMIT_MS. Which faces are asked
 *   for ahead: INSIDE. How long a browser may wait for a face after a print began, during which no move of the
 *   reader's says that the print is over: PRINT_WAIT_MS.
 */

import { eachFace } from './paused.js';

/** How long whenFaces() waits before the caller goes on with what is there, in ms. */
export const FACES_LIMIT_MS = 1500;

/**
 * How long after a print began a move of the reader's on the page is no sign that the print is over, in ms.
 * A print dialog lets no move through to the page, so a browser that sends no "afterprint" is answered at the
 * reader's next move (preview/pager.js BACK, lifecycle.js BACK_AT_THE_PAGE). But the dialog is not up at once:
 * after "beforeprint" a browser waits for a face that is on its way before it lays the page out for the print
 * (Chrome: up to 2 s), the page's events run meanwhile, and the reader's hand is still moving from the press
 * that began the print. (Taken for the print's end, a move in that wait put the options step's sheets back
 * under the print: a public page of 73 sheets went out as ONE sheet with a picture of the options step, by
 * the step's own Print and by the browser's command alike, with one font file 0.9 s late. A press in that
 * wait took the edition off a print the browser had begun by itself.) Past this time a browser has its
 * dialog up, or has none.
 */
export const PRINT_WAIT_MS = 3000;

/** The number of an @font-face rule among the rules of a stylesheet (CSSRule.FONT_FACE_RULE). */
const FONT_FACE_RULE = 5;

/** The source of a face whose file stands in the rule itself, as a browser writes it out. */
const INSIDE = /^url\(["']?data:/;

/** A face as the report names it: "family weight style". */
export function faceName(face) {
	return `${String(face.family).replace(/["']/g, '')} ${face.weight} ${face.style}`;
}

/** The faces of the document that are on their way now (FontFace objects), or null where they cannot be listed. */
export function facesLoading(doc) {
	const fonts = doc && doc.fonts;
	if (!fonts || typeof fonts.forEach !== 'function') return null;
	const loading = [];
	// (eachFace: no function is handed to the browser, which calls none back while it has paused the page)
	eachFace(fonts, (face) => {
		if (face.status === 'loading') loading.push(face);
	});
	return loading;
}

/**
 * What has come of the faces that were on their way (A FACE THAT HAS COME in the header): one for a page view.
 * Nothing here reads a clock: a note and an arrival are told apart by their order alone.
 */
export function createArrivals() {
	let order = 0; // counts the arrivals
	const came = new Map(); // a face's name → the arrival that was the last of a file of that name
	const awaited = new Map(); // the faces listened to that have not answered yet (held: see the header) → their names
	/** Takes every held face whose own status says it is there for come (LOADED, AND NOT YET HEARD). Never throws. */
	const heardByStatus = () => {
		for (const [face, name] of Array.from(awaited)) {
			let status = null;
			try {
				status = face.status;
			} catch {
				status = null;
			}
			if (status !== 'loaded') continue;
			awaited.delete(face); // (its promise, heard later, finds it gone and counts nothing: settled())
			order += 1;
			came.set(name, order);
		}
	};
	/** Listens for these faces (FontFace objects that are on their way), each once. Never throws. */
	const heed = (faces) => {
		for (const face of faces || []) {
			if (!face || awaited.has(face)) continue;
			let name = null;
			let answer = null;
			try {
				name = faceName(face);
				answer = face.loaded;
			} catch {
				continue; // a face that cannot be named or asked is none that anyone waits for
			}
			// (nor is one that cannot say when it is there: taken for come at once, it had every count made anew)
			if (!answer || typeof answer.then !== 'function') continue;
			awaited.set(face, name);
			const settled = (there) => {
				if (!awaited.delete(face) || !there) return;
				order += 1;
				came.set(name, order);
			};
			answer.then(() => settled(true), () => settled(false));
		}
	};
	return {
		heed,
		/** Heeds the faces of the document that are on their way now, and notes every face that is awaited: { at, names }. */
		note(doc) {
			heardByStatus();
			heed(facesLoading(doc));
			return { at: order, names: Array.from(new Set(awaited.values())) };
		},
		/** The names of those of a note's faces whose file has come since the note was taken; none for no note. */
		since(note) {
			heardByStatus();
			if (!note || !Array.isArray(note.names)) return [];
			return note.names.filter((name) => (came.get(name) || 0) > note.at);
		},
	};
}

/** The rules of a stylesheet; none of one from another place, which does not show them. */
function rulesOf(sheet) {
	try {
		return Array.from(sheet.cssRules);
	} catch {
		return [];
	}
}

/** Asks for the faces whose files came inside the page's stylesheets (see the header): how many there are. */
export function askAhead(doc) {
	const fonts = doc && doc.fonts;
	if (!fonts || typeof fonts.load !== 'function') return 0;
	let asked = 0;
	for (const rule of Array.from(doc.styleSheets || []).flatMap(rulesOf)) {
		if (rule.type !== FONT_FACE_RULE || !INSIDE.test(rule.style.getPropertyValue('src'))) continue;
		// (a face for a range of weights is asked for by the first of them; what a rule leaves out is normal)
		const said = (name) => rule.style.getPropertyValue(name).split(' ')[0] || 'normal';
		const font = `${said('font-style')} ${said('font-weight')} 1em ${rule.style.getPropertyValue('font-family')}`;
		// (one that cannot be decoded is none that a layout would have got: the next family stands in, as ever)
		Promise.resolve(fonts.load(font)).catch(() => {});
		asked += 1;
	}
	return asked;
}

/** Has the browser lay the page out now, if it has not: what calls for a face. */
function layoutNow(doc) {
	const root = doc && doc.documentElement;
	return root ? root.offsetHeight : 0;
}

/** Waits until no face of the document is on its way (see the contract): null where none is. */
export function whenFaces(win, doc, { limit = FACES_LIMIT_MS, flush = true, arrival = false, skip = null } = {}) {
	if (flush) layoutNow(doc);
	/** The faces on their way that somebody still waits for; null where the browser cannot list its faces. */
	const loading = () => {
		const all = facesLoading(doc);
		return all && skip ? all.filter((face) => !skip(faceName(face))) : all;
	};
	const first = loading();
	if (!first || first.length === 0) return null;
	const now = () => (win.performance && typeof win.performance.now === 'function' ? win.performance.now() : 0);
	const started = now();
	const seen = new Map(first.map((face) => [face, faceName(face)]));
	const came = new Set();
	return new Promise((resolve) => {
		let over = false;
		let timer = null;
		let soon = null; // the end FACES_LIMIT_MS after the first arrival (`arrival`)
		const end = (late) => {
			if (over) return;
			over = true;
			if (timer !== null) win.clearTimeout(timer);
			if (soon !== null) win.clearTimeout(soon);
			resolve({ faces: Array.from(seen.values()), waited: Math.round(now() - started), late, came: Array.from(came) });
		};
		const open = new Set(); // the faces listened to whose promise has not answered yet
		/** A face's file is there: it is named among `came`. */
		const has = (face) => came.add(seen.get(face) || faceName(face));
		/** A file has come (`there`) or failed: told once for each face waited for, and the page is looked at again. */
		const arrived = (face, there) => {
			if (!open.delete(face) || over) return;
			if (there) has(face);
			if (arrival && soon === null) soon = win.setTimeout(() => end(true), FACES_LIMIT_MS);
			look();
		};
		const told = new Set();
		/**
		 * Listens for a face, once. One that cannot say when it is there (its `loaded` throws, or is no promise) is
		 * listened to by nobody: the limit ends the wait for it. (Asked bare, a `loaded` that threw broke the promise
		 * this function gives, and one that was no promise had the page looked at again and again in one go, which
		 * no timer can end.)
		 */
		const hear = (face) => {
			if (told.has(face)) return;
			told.add(face);
			let answer = null;
			try {
				answer = face.loaded;
			} catch {
				answer = null;
			}
			if (!answer || typeof answer.then !== 'function') return;
			open.add(face);
			// (a face's promise is broken when its file fails: an arrival all the same)
			Promise.resolve(answer).then(() => arrived(face, true), () => arrived(face, false));
		};
		/**
		 * Looks at the page again, AFTER EVERY ARRIVAL: an arrival can call for another face (the next family of a
		 * stack, where a file fails), and that one is named and waited for whatever else is still on its way. (Looked
		 * at only once every face of a round had answered, one file that never answered hid a face called for
		 * meanwhile: it was neither named nor told as one that came.) No face on its way any more: the wait is over.
		 * A face that is there by its own status and whose promise has not answered yet has come (a browser says
		 * 'loaded' a moment before it tells whoever listens): it is among `came`.
		 */
		const look = () => {
			if (over) return;
			if (flush) layoutNow(doc);
			const next = loading() || [];
			for (const face of next) {
				if (!seen.has(face)) seen.set(face, faceName(face));
				hear(face);
			}
			if (next.length > 0) return;
			for (const face of open) {
				let status = null;
				try {
					status = face.status;
				} catch {
					status = null;
				}
				if (status === 'loaded') has(face);
			}
			end(false);
		};
		if (limit !== null) timer = win.setTimeout(() => end(true), limit);
		for (const face of first) hear(face);
	});
}
