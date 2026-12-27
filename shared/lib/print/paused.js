/**
 * paused.js: what the engine asks of a browser in a form that still works while the page is paused: two
 * questions, and the pictures of its own making.
 *
 * A PAGE PAUSED FOR ITS PRINT
 *   Chrome pauses a page for as long as a print that a script began is on its way (window.print(): the options
 *   step's own Print is one), and the page's beforeprint listeners run inside that pause. Paused, the browser
 *   calls none of the page's functions from its own code: the filter of a tree walker or of a node iterator is
 *   refused, and so is the function handed to the forEach of a font set ("The provided callback is no longer
 *   runnable", thrown where the browser would have called it). A listener of an event the page sends itself is
 *   not called either, a print event the page sends itself included (only the browser's own are heard), no
 *   file arrives, and what a promise is to do next waits until the pause is over. What the page's code does by itself goes on as ever: its own loops, an array's forEach, a
 *   walker with no filter, an iteration of the font set, every reading of a box. A print the browser begins
 *   itself (its menu, its key) pauses nothing, and neither does a tool that asks the browser for a PDF.
 *   (Read with Chrome's own print dialog up, which no tool had shown before: the edition put on by a script's
 *   window.print() failed at its first filtered walk and at the list of the faces, its contents list went out
 *   without the sheets' numbers and its sheets broke where the browser alone put them. The options step counts
 *   BEFORE it calls for the print, so the count it prints by stood; a count made anew under the print, for a
 *   face or a picture that came in that moment, did not.)
 *   So nothing that a count, the pieces or the report run may hand the browser a function to call back. The two
 *   places that did are served from here, and __tests__/paused.test.mjs reads the code of a print for a third.
 *   The events the code of a print sends itself are counted there file by file. Each says in place what is done
 *   where nobody hears it: the code editor's pair (forms/editor.js > poke: the copy's own refresh is called
 *   first), the end told to a box caught in its animation (lifecycle.js > leave: told again two frames after
 *   the pause) and the resize as the edition leaves (lifecycle.js > leave: nothing was found to depend on it).
 *   What the edition shows of its own making has to be in the browser's memory before such a print: the logo
 *   (qr/mark.js > logoPrinted: the copy read for the codes' mark), an animation's frames (forms/animation.js),
 *   a video's poster and the frame of one that has none (forms/video.js). keptPicture() is how one is kept.
 *
 * THE CONTRACT
 *   filteredWalker(doc, root, show, accept)
 *       { nextNode() }: the nodes under `root` in the document's order, exactly as
 *       doc.createTreeWalker(root, show, { acceptNode: accept }) gives them. `show` is the walker's mask (1 the
 *       elements, 4 the texts); accept(node) answers 1 to take the node, 2 for neither it nor what is in it, 3
 *       for not it but what is in it, and is asked once of each node the walk comes to. It IS the browser's
 *       own walker for as long as the browser asks the filter, and the same walk by the tree's own links, from
 *       where that one stands, as soon as the browser refuses to.
 *   eachFace(fonts, fn)
 *       fn(face) for each face of a font set: by iteration where the set can be iterated (every browser's can),
 *       by its forEach elsewhere.
 *   keptPicture(win, address)
 *       a picture asked for out of the page, for the caller to keep with what it keeps for the page view: while
 *       it is kept its file stays in the browser's memory, and a picture the edition puts on the page at that
 *       address in a paused print is there. Not waited for; null where it cannot be made.
 *
 * HOW TO CHANGE IT
 *   Another thing the engine would ask of the browser by handing it a function (a filter, the forEach of one of
 *   the browser's own lists) gets a function here in which the page's code does the asking, a row in THE
 *   CONTRACT, and its name in the test of __tests__/paused.test.mjs that reads the parsed code of the
 *   engine, the options step, the code editor and the print plugin for such a call, and holds the events each
 *   file sends itself against a list (SENT): a new one is looked at, cured where it matters, then added there.
 *   byHand() stays a tree walker's nextNode() step for step: the tests
 *   hold the two against each other on made-up trees.
 */

/**
 * A picture asked for out of the page, for the caller to keep; null where it cannot be made. Never throws, and is
 * never waited for: its file is in the browser's memory a moment later and stays there while the picture is
 * kept. (Waited for by its decode(), every strip of a page stood back that much longer at idle, and a tab that
 * is not shown may take its time over a decode.)
 */
export function keptPicture(win, address) {
	try {
		const picture = new win.Image();
		picture.src = address;
		return picture;
	} catch {
		return null;
	}
}

/** A filter's three answers, as a tree walker counts them. */
const TAKE = 1;
const NEITHER = 2;
const NOT_IT = 3;

/** The bit of a node's kind in a walker's mask. */
const bitOf = (node) => 1 << (node.nodeType - 1);

/**
 * The walk by the tree's own links, from `from` on: a tree walker's nextNode(), step for step. Down for as
 * long as there is a first child that is not refused whole; then on to the next node that is not under the one
 * the walk stands on, within the root; an answer of "not it, but what is in it" goes down again.
 */
function byHand(root, show, accept, from) {
	let current = from;
	const ask = (node) => ((show & bitOf(node)) !== 0 ? accept(node) : NOT_IT);
	return {
		nextNode() {
			let node = current;
			for (;;) {
				let down = true;
				while (down && node.firstChild) {
					node = node.firstChild;
					const answer = ask(node);
					if (answer === TAKE) {
						current = node;
						return node;
					}
					if (answer === NEITHER) down = false;
				}
				for (;;) {
					let next = null;
					for (let at = node; at && at !== root; at = at.parentNode) {
						if (at.nextSibling) {
							next = at.nextSibling;
							break;
						}
					}
					if (!next) return null;
					node = next;
					const answer = ask(node);
					if (answer === TAKE) {
						current = node;
						return node;
					}
					if (answer === NOT_IT) break;
				}
			}
		},
	};
}

/**
 * The nodes under `root` that `accept` takes, in the document's order (THE CONTRACT). A call of the browser's
 * walker that fails before the filter was asked anything is the browser refusing to ask (A PAGE PAUSED FOR ITS
 * PRINT): nothing has been done by then, the browser's walker stands where it stood, and the walk goes on by
 * hand from there. A failure after the filter was asked is the filter's own, and the caller's to hear of.
 */
export function filteredWalker(doc, root, show, accept) {
	let current = root;
	let asked = false;
	let own = null;
	const theirs = doc.createTreeWalker(root, show, {
		acceptNode: (node) => {
			asked = true;
			return accept(node);
		},
	});
	return {
		nextNode() {
			if (own) return own.nextNode();
			asked = false;
			let node = null;
			try {
				node = theirs.nextNode();
			} catch (error) {
				if (asked) throw error;
				own = byHand(root, show, accept, current);
				return own.nextNode();
			}
			if (node) current = node;
			return node;
		},
	};
}

/** fn(face) for each face of a font set (THE CONTRACT): no function is handed to the browser where the set iterates. */
export function eachFace(fonts, fn) {
	if (typeof fonts[Symbol.iterator] === 'function') {
		for (const face of fonts) fn(face);
		return;
	}
	fonts.forEach((face) => fn(face));
}
