/**
 * paused.test.mjs: a filtered walk and a list of the faces that still work while the browser has paused the page
 * (../paused.js > A PAGE PAUSED FOR ITS PRINT), and a picture asked for before that and kept.
 *
 * WHAT IS PROVEN
 *   - while the browser asks the filter, filteredWalker() is the browser's own walker and nothing else;
 *   - once the browser refuses to ask, the walk by hand gives the very nodes a tree walker gives, in its order,
 *     and asks the filter once of each node it comes to, in that order: 400 made-up trees, every mask, filters
 *     of all three answers;
 *   - a refusal in the middle of a walk goes on from the node given last: none twice, none lost, none asked twice;
 *   - a failure of the filter itself is the caller's to hear of and is not walked around;
 *   - a walk by hand under a root with nothing in it, or with only refused boxes, ends at once;
 *   - a walk by hand stays under its root, whatever comes after that root in the tree;
 *   - eachFace() iterates a set that can be iterated and never hands it a function; a set that cannot is asked
 *     by its forEach;
 *   - no code that runs in a print (the engine, the options step, the code editor, the print plugin) hands the
 *     browser a function that a paused page is refused: a filter for a walk, a function for the forEach of one of
 *     the browser's own lists. Read from the parsed code, so that a comment, a string or another name for the list
 *     does not mislead it;
 *   - each of those files sends itself as many events as are known (SENT): a paused page hears none of them;
 *   - keptPicture() gives the picture itself at once, its address set, and waits neither for its load nor for a decode
 *     of it; where none can be made, or it does not take the address, it gives null and throws nothing.
 *
 * HOW IT IS MADE UP
 *   Trees of plain nodes with the links a walk reads (firstChild, nextSibling, parentNode, nodeType), made from
 *   a seed. `byTheBook()` is the walk a tree walker makes, written as the plainest recursion and made lazily, as
 *   a browser makes it. Three browsers: one that asks the filter (`asking`), one that refuses from the first
 *   call (`refusing`, with Chrome's words), one that refuses after a number of nodes (`refusingAfter`).
 *
 * HOW TO CHANGE IT
 *   Another form of handing the browser a function gets its name in LISTS or MADE (or a rule of its own in
 *   readCode) and a helper in ../paused.js. An event a file sends itself is looked at first (what is lost where
 *   nobody hears it, and what is done about that, said in place), then counted in SENT.
 */

import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { parseSync, traverse } from '@babel/core';

import { eachFace, filteredWalker, keptPicture } from '../paused.js';

const REACT_PRESET = createRequire(import.meta.url).resolve('@babel/preset-react');

/** A small generator of numbers from a seed, the same on every run. */
function numbers(seed) {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** A tree of `count` nodes under a root element: elements (1), texts (3) and comments (8), linked as a document's. */
function tree(seed, count) {
	const next = numbers(seed);
	const node = (nodeType, id) => ({ nodeType, id, firstChild: null, lastChild: null, nextSibling: null, parentNode: null });
	const root = node(1, 0);
	const elements = [root];
	for (let id = 1; id <= count; id += 1) {
		const kind = next();
		const made = node(kind < 0.55 ? 1 : kind < 0.9 ? 3 : 8, id);
		const parent = elements[Math.floor(next() * elements.length)];
		made.parentNode = parent;
		if (parent.lastChild) parent.lastChild.nextSibling = made;
		else parent.firstChild = made;
		parent.lastChild = made;
		if (made.nodeType === 1) elements.push(made);
	}
	return root;
}

/** The walk of a tree walker, node for node, as the plainest recursion: made as far as it is asked for. */
function* byTheBook(root, show, accept) {
	for (let child = root.firstChild; child; child = child.nextSibling) {
		const answer = (show & (1 << (child.nodeType - 1))) !== 0 ? accept(child) : 3;
		if (answer === 1) yield child;
		if (answer !== 2) yield* byTheBook(child, show, accept);
	}
}

const REFUSED = "Failed to execute 'nextNode' on 'TreeWalker': The provided callback is no longer runnable.";

/** A browser that asks the filter. */
const asking = () => ({
	createTreeWalker(root, show, filter) {
		const walk = byTheBook(root, show, (node) => filter.acceptNode(node));
		return {
			nextNode() {
				const step = walk.next();
				return step.done ? null : step.value;
			},
		};
	},
});

/** A browser that gives `given` nodes and then refuses to ask the filter: from the first call on with 0. */
const refusingAfter = (given) => ({
	createTreeWalker(root, show, filter) {
		const walk = byTheBook(root, show, (node) => filter.acceptNode(node));
		let calls = 0;
		return {
			nextNode() {
				calls += 1;
				if (calls > given) throw new Error(REFUSED);
				const step = walk.next();
				return step.done ? null : step.value;
			},
		};
	},
});
const refusing = () => refusingAfter(0);

/** A filter of all three answers, the same for a node on every run, that notes whom it was asked of. */
function filterOf(seed) {
	const asked = [];
	const accept = (node) => {
		asked.push(node.id);
		const n = numbers(seed * 7919 + node.id)();
		return n < 0.5 ? 1 : n < 0.75 ? 2 : 3;
	};
	return { accept, asked };
}

/** Every node a walker gives, as ids. */
function all(walker) {
	const out = [];
	for (let node = walker.nextNode(); node; node = walker.nextNode()) out.push(node.id);
	return out;
}

test('while the browser asks the filter, the walk is the browser\'s own', () => {
	const root = tree(3, 60);
	const book = filterOf(3);
	const expected = Array.from(byTheBook(root, 1 | 4, book.accept), (node) => node.id);
	const ours = filterOf(3);
	let made = 0;
	const doc = asking();
	const create = doc.createTreeWalker;
	doc.createTreeWalker = (...args) => {
		made += 1;
		return create(...args);
	};
	assert.deepEqual(all(filteredWalker(doc, root, 1 | 4, ours.accept)), expected);
	assert.equal(made, 1);
	assert.deepEqual(ours.asked, book.asked);
	assert.ok(expected.length > 5);
});

test('once the browser refuses, the walk by hand gives a tree walker\'s nodes and asks as it asks', () => {
	let nodes = 0;
	for (let seed = 1; seed <= 400; seed += 1) {
		const root = tree(seed, 5 + (seed % 70));
		for (const show of [1, 4, 1 | 4, 1 | 4 | 128, 128]) {
			const book = filterOf(seed);
			const expected = Array.from(byTheBook(root, show, book.accept), (node) => node.id);
			const ours = filterOf(seed);
			assert.deepEqual(all(filteredWalker(refusing(), root, show, ours.accept)), expected, `seed ${seed}, mask ${show}`);
			assert.deepEqual(ours.asked, book.asked, `seed ${seed}, mask ${show}: whom the filter was asked of`);
			nodes += expected.length;
		}
	}
	assert.ok(nodes > 10000, `${nodes} nodes walked`);
});

test('a refusal in the middle of a walk goes on from the node given last', () => {
	for (let seed = 1; seed <= 60; seed += 1) {
		const root = tree(seed, 40);
		const book = filterOf(seed);
		const expected = Array.from(byTheBook(root, 1 | 4, book.accept), (node) => node.id);
		for (const given of [1, 2, Math.floor(expected.length / 2), expected.length]) {
			const ours = filterOf(seed);
			assert.deepEqual(all(filteredWalker(refusingAfter(given), root, 1 | 4, ours.accept)), expected, `seed ${seed}, refused after ${given}`);
			assert.deepEqual(ours.asked, book.asked, `seed ${seed}, refused after ${given}: none asked twice`);
		}
	}
});

test('a failure of the filter itself is the caller\'s to hear of', () => {
	const root = tree(9, 30);
	let asked = 0;
	const walker = filteredWalker(asking(), root, 1 | 4, () => {
		asked += 1;
		if (asked === 3) throw new RangeError('the filter failed');
		return 1;
	});
	assert.ok(walker.nextNode());
	assert.ok(walker.nextNode());
	assert.throws(() => walker.nextNode(), /the filter failed/);
	assert.equal(asked, 3);
});

test('a walk by hand with nothing to give ends at once', () => {
	const bare = { nodeType: 1, id: 0, firstChild: null, nextSibling: null, parentNode: null };
	assert.equal(filteredWalker(refusing(), bare, 1 | 4, () => 1).nextNode(), null);
	const root = tree(21, 30);
	let asked = 0;
	const walker = filteredWalker(refusing(), root, 1 | 4, () => {
		asked += 1;
		return 2;
	});
	assert.equal(walker.nextNode(), null);
	assert.equal(walker.nextNode(), null);
	let children = 0;
	for (let child = root.firstChild; child; child = child.nextSibling) if (child.nodeType !== 8) children += 1;
	assert.equal(asked, children * 2, 'only the root\'s own children are asked, each time');
});

test('a walk by hand stays under its root, whatever comes after it', () => {
	const whole = tree(5, 200);
	const find = (node, id) => {
		for (let child = node.firstChild; child; child = child.nextSibling) {
			if (child.id === id) return child;
			const found = find(child, id);
			if (found) return found;
		}
		return null;
	};
	let followed = 0;
	for (const id of all(filteredWalker(refusing(), whole, 1, () => 1)).slice(0, 60)) {
		const box = find(whole, id);
		const expected = Array.from(byTheBook(box, 1 | 4, () => 1), (node) => node.id);
		assert.deepEqual(all(filteredWalker(refusing(), box, 1 | 4, () => 1)), expected);
		followed += box.nextSibling ? 1 : 0;
	}
	assert.ok(followed > 5, `${followed} of the roots walked have something after them`);
});

test('eachFace iterates a set that can be iterated, and asks the others by their forEach', () => {
	const faces = [{ family: 'A' }, { family: 'B' }, { family: 'C' }];
	const iterable = {
		[Symbol.iterator]: () => faces[Symbol.iterator](),
		forEach() {
			throw new Error("Failed to execute 'forEach' on 'FontFaceSet': The provided callback is no longer runnable.");
		},
	};
	const seen = [];
	eachFace(iterable, (face) => seen.push(face.family));
	assert.deepEqual(seen, ['A', 'B', 'C']);
	const plain = { forEach: (fn) => faces.forEach((face, index, list) => fn(face, index, list)) };
	const heard = [];
	eachFace(plain, (...args) => heard.push(args.length === 1 ? args[0].family : 'more than the face'));
	assert.deepEqual(heard, ['A', 'B', 'C']);
	const set = new Set(faces);
	const fromSet = [];
	eachFace(set, (face) => fromSet.push(face.family));
	assert.deepEqual(fromSet, ['A', 'B', 'C']);
});

/** Every .js, .jsx and .mjs file under a folder that is not a test's. */
function sources(dir) {
	const out = [];
	for (const name of readdirSync(dir)) {
		if (name === '__tests__' || name === 'node_modules') continue;
		const file = `${dir}/${name}`;
		if (statSync(file).isDirectory()) out.push(...sources(file));
		else if (/\.m?jsx?$/.test(name) && !/\.test\./.test(name)) out.push(file);
	}
	return out;
}

/** Properties and makers whose forEach a paused page is refused (each tried in Chrome 156); an array's or a node list's is not. */
const LISTS = new Set(['fonts', 'searchParams', 'headers', 'highlights', 'eventCounts', 'attributeStyleMap']);
const MADE = new Set(['URLSearchParams', 'FormData', 'Headers', 'Highlight', 'computedStyleMap']);

/**
 * How many events each file sends itself (dispatchEvent, click). A paused page hears none of them, so a new one is
 * looked at before it is added here: the editor's two and the lifecycle's two say in place what is done about it.
 */
const SENT = Object.freeze({ 'lib/print/forms/editor.js': 2, 'lib/print/lifecycle.js': 2, 'components/PrintEdition/Studio/Studio.jsx': 1, 'components/PrintEdition/Studio/Diagnostics.jsx': 1 });

/** The last name of an expression: `a.b.fonts` and `a?.fonts` give 'fonts', `new win.Headers()` and `x.computedStyleMap()` the maker's. */
function nameOf(node) {
	if (!node) return null;
	if (/^(New|Optional)?Call?Expression$|^NewExpression$/.test(node.type)) return nameOf(node.callee);
	if (/MemberExpression$/.test(node.type)) return node.computed ? (node.property.type === 'StringLiteral' ? node.property.value : null) : node.property.name;
	return node.type === 'Identifier' ? node.name : null;
}

/** Whether what a forEach is called on is one of the browser's lists; a name is followed to what it was given. */
function isRefusedList(node, scope, seen = new Set()) {
	if (!node) return false;
	if (node.type === 'ChainExpression' || node.type === 'ParenthesizedExpression') return isRefusedList(node.expression, scope, seen);
	if (/^(LogicalExpression)$/.test(node.type)) return isRefusedList(node.left, scope, seen) || isRefusedList(node.right, scope, seen);
	if (/MemberExpression$/.test(node.type)) return LISTS.has(nameOf(node));
	if (/^(NewExpression|CallExpression|OptionalCallExpression)$/.test(node.type)) return MADE.has(nameOf(node.callee));
	if (node.type !== 'Identifier' || seen.has(node.name)) return false;
	seen.add(node.name);
	const made = scope.getBinding(node.name)?.path.node;
	if (!made || made.type !== 'VariableDeclarator') return false;
	if (made.id.type === 'Identifier') return isRefusedList(made.init, scope, seen);
	const taken = made.id.type === 'ObjectPattern' ? made.id.properties.find((each) => each.type === 'ObjectProperty' && (each.value.name === node.name || each.value.left?.name === node.name)) : null;
	return Boolean(taken) && LISTS.has(taken.key.name ?? taken.key.value);
}

/** What a file's code does that a paused page is refused or does not hear: { found: [words], walks, sent }. */
function readCode(file) {
	const code = parseSync(readFileSync(file, 'utf8'), { filename: file, babelrc: false, configFile: false, presets: [REACT_PRESET], sourceType: 'module' });
	const found = []; let walks = 0; let sent = 0;
	const call = ({ node, scope }) => {
		const name = nameOf(node.callee);
		if (name === 'createTreeWalker' || name === 'createNodeIterator') {
			walks += 1;
			const third = node.arguments[2];
			if (node.arguments.some((each) => each.type === 'SpreadElement')) found.push(`line ${node.loc.start.line}: ${name} with arguments that cannot be read here`);
			else if (third && third.type !== 'NullLiteral' && !(third.type === 'Identifier' && third.name === 'undefined')) found.push(`line ${node.loc.start.line}: ${name} with a filter`);
		}
		if (name === 'forEach' && isRefusedList(node.callee.object, scope)) found.push(`line ${node.loc.start.line}: forEach of a list of the browser's`);
		if (name === 'dispatchEvent' || (name === 'click' && node.arguments.length === 0)) sent += 1;
	};
	traverse(code, { CallExpression: call, OptionalCallExpression: call });
	return { found, walks, sent };
}

test('no code of a print hands the browser a function a paused page is refused, or sends an event nobody looked at', () => {
	const shared = fileURLToPath(new URL('../../../', import.meta.url)).replace(/\/$/, '');
	const files = ['lib/print', 'components/PrintEdition', 'components/CodeEditor', 'plugins/print'].flatMap((folder) => sources(`${shared}/${folder}`)).filter((file) => !file.endsWith('/lib/print/paused.js'));
	assert.ok(files.length >= 80, `${files.length} files read`);
	const found = [];
	let walks = 0;
	for (const file of files) {
		const place = file.slice(shared.length + 1);
		const code = readCode(file);
		walks += code.walks;
		found.push(...code.found.map((words) => `${place}, ${words}`));
		if (code.sent !== (SENT[place] || 0)) found.push(`${place}: ${code.sent} events sent, ${SENT[place] || 0} known`);
	}
	assert.deepEqual(found, []);
	assert.ok(walks >= 5, `${walks} walks read`);
});

const FRAME = 'data:image/png;base64,AAAA';

test('keptPicture() gives the picture itself at once, asked for by its address: neither its load nor a decode of it is waited for', () => {
	// ("its file is in the browser's memory a moment later and stays there while the picture is kept")
	const made = [];
	const win = {
		/** (nothing here ever says that it has loaded, and its decode() never settles) */
		Image: class {
			constructor() {
				made.push(this);
			}

			decode() {
				return new Promise(() => {});
			}
		},
	};
	const picture = keptPicture(win, FRAME);
	assert.equal(made.length, 1);
	assert.equal(picture, made[0], 'the picture itself, and no promise of it');
	assert.equal(picture.src, FRAME);
});

test('keptPicture() gives null, and throws nothing, where the picture cannot be made: no Image in the window, one that cannot be made, an address it does not take', () => {
	const no = () => {
		throw new Error('no');
	};
	const windows = {
		'no window': null,
		'no Image in it': {},
		'an Image that cannot be made': { Image: class { constructor() { no(); } } },
		'an address it does not take': { Image: class { set src(address) { no(address); } } },
	};
	for (const [why, win] of Object.entries(windows)) assert.equal(keptPicture(win, FRAME), null, why);
});
