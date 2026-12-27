/**
 * product-px.test.mjs: a token's value read as px (../measure/constants.js > productPx): a plain length, or one
 * times numbers, as measure/lastsheet.js writes one that it draws smaller, `calc(9pt * 0.97)`, with brackets up
 * to four deep. What reads a token and has a number of its own where it cannot (measure/landscape.js > tokenPx)
 * is held by landscape.test.mjs.
 * Run with `node --test shared/lib/print/__tests__/product-px.test.mjs`.
 *
 * WHAT IS HELD
 *   "A token's value in px where it is one length, or one length times numbers [...] null for anything else"
 *   (the words over the function) and "A CSS length as px, or null when it is not one" (over lengthPx). No number
 *   is better than a wrong one: who asks falls back to the stylesheet's own size, a wrong number would decide
 *   which tables stand on landscape sheets. So what the function answers is held against worth(), which reckons
 *   the same text by the rules of CSS and shares no line with it; and no text takes long, whatever stands in it.
 *
 * HOW TO CHANGE IT
 *   A new unit is a row in UNITS, in small letters. A new way to write a product is a row in the table of the
 *   test it belongs to; worth() has to read it too.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { lengthPx, productPx } from '../measure/constants.js';
import { SPACES, TYPE } from '../measure/lastsheet.js';
import { settle } from '../measure/settle.js';
import { amount, paper, tokensOf } from './t3-paper.mjs';

/** Px in one of each unit, as CSS defines them (q: a quarter of a mm); an em counts as 16 px, "as the measure counts them". */
const UNITS = Object.freeze({ px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, q: 96 / 25.4 / 4, pt: 96 / 72, pc: 16, em: 16, rem: 16 });

/** Holds a value to another one, to the last digits a number keeps; null only to null. */
function same(got, wanted, about) {
	if (wanted === null || got === null) assert.equal(got, wanted, about);
	else assert.ok(Math.abs(got - wanted) <= 1e-9 * Math.max(1, Math.abs(wanted)), `${about}: ${got}, not ${wanted}`);
}

/**
 * What a text is worth in px by the rules of CSS: a length, or a calc() of lengths and numbers with + - * / and
 * brackets, in small letters or in capitals; null where it is neither. A number without a unit counts as px, as
 * lengthPx counts it.
 */
function worth(text) {
	const parts = text.toLowerCase().match(/\s+|calc\(|(?:\d+(?:\.\d+)?|\.\d+)(?:e[-+]?\d+)?(?:%|[a-z]+)?|[^]/g) || [];
	let at = 0;
	const wrong = () => {
		throw new SyntaxError(text);
	};
	const blank = () => {
		const from = at;
		while (/^\s/.test(parts[at] || '')) at += 1;
		return at > from;
	};
	/** One value: { n, power }, a power of 1 for a length and 0 for a number. */
	const value = () => {
		blank();
		if (parts[at] === 'calc(' || parts[at] === '(') {
			at += 1;
			const inside = sum();
			blank();
			if (parts[at] !== ')') wrong();
			at += 1;
			return inside;
		}
		const sign = parts[at] === '-' ? -1 : 1;
		if (parts[at] === '-' || parts[at] === '+') at += 1;
		const [, number, unit] = /^([\d.]+(?:e[-+]?\d+)?)(\D*)$/.exec(parts[at] || '') || wrong();
		if (unit && !Object.hasOwn(UNITS, unit)) wrong();
		at += 1;
		return { n: sign * Number(number) * (unit ? UNITS[unit] : 1), power: unit ? 1 : 0 };
	};
	const product = () => {
		let left = value();
		for (;;) {
			const back = at;
			blank();
			const by = parts[at];
			if (by !== '*' && by !== '/') {
				at = back;
				return left;
			}
			at += 1;
			const right = value();
			if (by === '*' ? left.power + right.power > 1 : right.power || !right.n) wrong();
			left = { n: by === '*' ? left.n * right.n : left.n / right.n, power: left.power + right.power };
		}
	};
	const sum = () => {
		let left = product();
		for (;;) {
			const back = at;
			const before = blank();
			const by = parts[at];
			if (by !== '+' && by !== '-') {
				at = back;
				return left;
			}
			at += 1;
			if (!before || !/^\s/.test(parts[at] || '')) wrong();
			const right = product();
			if (left.power !== right.power) wrong();
			left = { n: by === '+' ? left.n + right.n : left.n - right.n, power: left.power };
		}
	};
	try {
		blank();
		if (parts[at] === '(') wrong();
		const { n } = value();
		blank();
		return at === parts.length ? n : null;
	} catch (error) {
		if (error instanceof SyntaxError) return null;
		throw error;
	}
}

/** `text` wrapped in a calc() for each factor, the first one innermost, as measure/lastsheet.js writes one. */
const times = (text, ...factors) => factors.reduce((inner, factor) => `calc(${inner} * ${factor})`, text);

/** Numbers between 0 and 1 that follow from a seed alone. */
function numbersFrom(seed) {
	let state = seed >>> 0;
	return () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 2 ** 32;
	};
}

test('worth(), which the answers are held against, reckons as CSS does', () => {
	const cases = [
		['9pt', 12], [' -9pt ', -12], ['+9pt', 12], ['1in', 96], ['2.54cm', 96], ['12', 12], ['calc(9pt * 0.5)', 6], ['calc(9pt*.5)', 6], ['calc(0.5 * 9pt)', 6],
		['calc(9pt * 0.5 * 0.5)', 3], ['calc(9pt / 2)', 6], ['calc(9pt + 1px)', 13], ['calc(9pt + 1px * 3)', 15], ['calc((9pt + 1px) * 3)', 39], ['calc(calc(9pt * 2) - 4px)', 20],
		['', null], ['9pt 1px', null], ['9pt * 2', null], ['(9pt)', null], ['calc(9pt * 1pt)', null], ['calc(9pt + 1)', null], ['calc(9pt+ 1px)', null], ['calc(9pt * 0.5', null],
		['calc(9pt * 0.5))', null], ['calc(9pt / 0)', null], ['50%', null], ['1vw', null], ['1.2.3px', null], ['5.px', null], ['9 pt', null], ['min(1px, 2px)', null], ['calc()', null],
		['9PT', 12], ['CALC(9Pt * 2)', 24], ['1e1px', 10], ['1.5E+1px', 15], ['1em', 16], ['2e1em', 320], ['25.4mm', 96], ['101.6Q', 96], ['calc(\n\t9pt\n\t* 2\n)', 24], ['1epx', null], ['1e1.5px', null],
	];
	for (const [text, wanted] of cases) same(worth(text), wanted, JSON.stringify(text));
});

test('a plain length is read in every unit the measure knows, as lengthPx reads it', () => {
	for (const [unit, px] of Object.entries(UNITS)) {
		for (const [number, n] of [['1', 1], ['9', 9], ['0.95', 0.95], ['.5', 0.5], ['0', 0], ['-2.5', -2.5], ['007.250', 7.25]]) {
			const text = `${number}${unit}`;
			same(productPx(text), n * px, text);
			assert.equal(productPx(text), lengthPx(text), text);
		}
	}
	assert.equal(productPx('  9pt\n'), 12, 'white space around it is no part of it');
	assert.equal(productPx('12'), 12, 'a number without a unit counts as px, as lengthPx counts it');
	assert.equal(productPx(12), 12, 'a number itself too');
	assert.equal(productPx('0'), 0, 'nothing is a length: 0, not null');
});

test('a length times a number is read in every unit, whatever the number', () => {
	for (const [unit, px] of Object.entries(UNITS)) {
		for (const [number, n] of [['0.97', 0.97], ['1', 1], ['2', 2], ['.5', 0.5], ['0.8501', 0.8501], ['12.125', 12.125], ['0', 0], ['0.0001', 0.0001]]) same(productPx(`calc(9${unit} * ${number})`), 9 * px * n, `9${unit} times ${number}`);
	}
	same(productPx('calc(9pt * 0.97)'), 11.64, 'the example of the comment');
	same(productPx('calc(-9pt * 0.5)'), -6, 'a length may be less than nothing');
	same(productPx('calc(12 * 0.5)'), 6, 'a number without a unit counts as px in it too');
	same(productPx('calc(9pt)'), 12, 'times nothing at all');
	same(productPx(`calc(9pt * 0.${'3'.repeat(40)})`), 4, 'more digits than a number keeps');
});

test('white space in a product changes nothing, nor does its absence', () => {
	for (const [a, b, c, d] of [['', '', '', ''], [' ', ' ', ' ', ' '], ['', ' ', ' ', ''], [' ', '', '', ' '], ['   ', '\t', '\t', '   '], ['\n\t', '\n', '\n', '\n'], ['', '\r\n', ' ', '']]) {
		const text = `calc(${a}9pt${b}*${c}0.97${d})`;
		same(productPx(text), 11.64, JSON.stringify(text));
		same(productPx(` ${text}\n`), 11.64, `${JSON.stringify(text)}, and around it`);
	}
	assert.equal(productPx('calc (9pt * 0.97)'), null, 'a space before the bracket: that is no calc() in CSS');
});

test('a product of a product is read, four deep', () => {
	same(productPx(times('9pt', 0.97, 0.9)), 12 * 0.97 * 0.9, 'two');
	same(productPx(times('9pt', 0.97, 0.9, 0.85)), 12 * 0.97 * 0.9 * 0.85, 'three');
	same(productPx(times('9pt', 0.97, 0.9, 0.85, 2)), 12 * 0.97 * 0.9 * 0.85 * 2, 'four');
	same(productPx('calc(calc(calc(calc(9pt*.5)*.5)*.5)*.5)'), 0.75, 'without a space');
	same(productPx('calc( calc( 9pt * 0.5 ) * 0.5 )'), 3, 'with a space at every bracket');
	same(productPx('calc((((9pt * 0.5))))'), 6, 'a plain bracket counts as one');
	same(productPx('calc((9pt * 0.5) * (2 * (0.25)) * (3))'), 9, 'and those that stand beside one another are no deeper');
});

test('a fifth product is no number at all, not one that leaves a factor out', () => {
	assert.equal(productPx(times('9pt', 0.97, 0.9, 0.85, 2, 0.5)), null);
	assert.equal(productPx(times('9pt', ...Array(40).fill(1))), null, 'nor are forty that change nothing');
	assert.equal(productPx('calc(((((9pt * 0.5)))))'), null, 'nor five brackets of any kind');
	assert.equal(productPx('calc(2 * calc(0.5 * calc(1 * calc(1 * calc(1 * 9pt)))))'), null, 'nor five that stand after their number');
});

test('what is not one length times numbers is null: another unit, a sum, a quotient, two lengths, words, nothing', () => {
	const units = ['50%', '1vw', '2ch', '1ex', '3fr', '9deg', '1x', '9pts', 'px', 'pt9', '9constructor', '9e', '9e+pt', '9e1.5pt', '9qq'];
	const others = ['', ' ', '\n', 'auto', 'none', '0.97 9pt', '9pt 10pt', '9pt, 10pt', '-', '.', '-pt', '--9pt', '9pt;', '9,5pt', '\u0669pt', 'NaN', 'Infinity', 'var(--pe-base)', 'min(9pt, 10pt)', '(9pt)', '9pt * 0.97', '-calc(9pt * 0.97)'];
	const products = [
		'calc()', 'calc(9pt * )', 'calc( * 0.97)', 'calc(9pt 0.97)', 'calc(9pt ** 0.97)', 'calc(9pt * 0.97', 'calc 9pt * 0.97)', 'calc(9pt * 0.97))', 'calc(calc(9pt * 0.97)', 'calc(9pt * 0.97) 1px',
		'calc(9pt * 0.97) calc(9pt * 0.97)', 'calc(9pt * 0.97) * 2', 'calc(2 9pt)', 'calc(* 9pt)', 'calc(9pt (2))', 'calc((9pt) 2)', 'calc((2)(9pt))', 'calc(9pt())', 'calc(9pt () * 2)', 'calc(9pt * () * 2)', 'calc(9pt) * 2', 'calc(9pt - - 2)', 'calc(- 9pt)', 'calc(-(9pt))', 'calc(9pt * 1pt)', 'calc(9pt * 50%)', 'calc(9pt * 1.2.3)', 'calc(9pt * 1,5)', 'calc(9pt * two)', 'calc(9pt * var(--by))', 'calc(var(--pe-base) * 0.97)',
		'calc(50% * 0.5)', 'calc(1vw * 0.5)', 'calc(auto * 0.5)', 'calc(9pt / 2)', 'calc(9pt + 1px)', 'calc(9pt - 1px)', 'calc(9pt + 1px * 0.5)', 'calc(1px + 9pt * 0.5)', 'calc((9pt + 1px) * 0.5)',
		'calc(1e308px * 1e10)', 'calc(1e999px * 0)', 'calc(9pt * 1e999)',
		'calc(calc(9pt + 1px) * 0.5)', 'calc(calc(9pt * 0.5) + 1px)', 'calc(calc(9pt * 0.5) + calc(9pt * 0.5) * 0.5)', 'min(9pt * 0.5)', '-webkit-calc(9pt * 0.5)', 'calc(9pt * 0.97) !important',
	];
	for (const text of [...units, ...others, ...products]) assert.equal(productPx(text), null, JSON.stringify(text));
	for (const nothing of [null, undefined, NaN, false, [], {}]) assert.equal(productPx(nothing), null, String(nothing));
});

test('whatever is written, no wrong number: what is answered is what CSS makes of the same text', () => {
	const next = numbersFrom(20261222);
	const one = (list) => list[Math.floor(next() * list.length)];
	const cased = (word) => (next() < 0.1 ? word.toUpperCase() : word);
	const length = () => `${one(['9', '0.5', '-3', '12.75', '.25', '+7', '1.5e1', '40e-1'])}${cased(one(Object.keys(UNITS)))}`;
	const number = () => one(['0.97', '2', '.5', '0.8501', '1', '+3', '-0.5', '5e-1']);
	const space = () => one(['', ' ', ' ', '  ', '\n\t']);
	const spaced = (...parts) => parts.map((part) => `${space()}${part}`).join('') + space();
	/** A product with brackets as deep as asked: { text, plain }, `plain` where no sum and no quotient is in it. */
	const made = (deep) => {
		if (!deep) return { text: length(), plain: true };
		const { text: inner, plain } = made(deep - 1);
		const open = deep === 1 || next() < 0.8 ? cased('calc(') : '(';
		const shape = next();
		if (shape < 0.5) return { text: `${open}${spaced(inner, '*', number())})`, plain };
		if (shape < 0.65) return { text: `${open}${spaced(number(), '*', inner)})`, plain };
		if (shape < 0.85) return { text: `${open}${spaced(number(), '*', inner, '*', number(), '*', number())})`, plain };
		return { text: `${open}${inner} ${one(['+', '-', '/'])} ${one([length(), number()])})`, plain: false };
	};
	const pieces = ['calc(', '(', ')', '*', ' * ', '+', '-', ' ', '9pt', '0.97', '2', 'px', '.', 'e1', '\n'];
	const seen = { read: 0, left: 0, owed: 0 };
	for (let round = 0; round < 6000; round += 1) {
		const deep = Math.floor(next() * 7);
		let { text, plain } = made(deep);
		// (what starts with a plain bracket is no value in CSS)
		if (text.startsWith('(')) text = `calc${text}`;
		// (every third one is spoiled: a piece of it left out, or another put in)
		if (round % 3 === 0) {
			const at = Math.floor(next() * text.length);
			text = `${text.slice(0, at)}${next() < 0.5 ? one(pieces) : ''}${text.slice(at + Math.floor(next() * 5))}`;
			plain = false;
		}
		const got = productPx(text);
		if (plain && deep <= 4) {
			seen.owed += 1;
			assert.notEqual(got, null, `one length times numbers, ${deep} deep: ${JSON.stringify(text)}`);
		}
		if (got === null) {
			seen.left += 1;
			continue;
		}
		// (two things are read that are nothing in CSS: white space before a unit, and a number that ends on its point)
		if (/\d\s+[a-z]|\d\.(?!\d)/i.test(text)) continue;
		seen.read += 1;
		same(got, worth(text), JSON.stringify(text));
	}
	assert.ok(seen.read > 1500 && seen.left > 1500 && seen.owed > 1000, `of each kind there are some: ${JSON.stringify(seen)}`);
});

test('what the last sheet writes on the tokens is read back: each token\'s own value times the factor', () => {
	const p = paper();
	const ids = Array.from({ length: 25 }, (_, k) => k).filter((k) => k % 4 === 0).map((k) => `part-${k}`);
	p.contents(...ids);
	for (let k = 0; k < 25; k += 1) {
		if (k % 4 === 0) p.heading(`Part ${k}`, `part-${k}`);
		p.words(2 + ((k * 5) % 8));
	}
	p.colophon();
	const own = new Map([...SPACES, ...TYPE].map((name) => [name, p.token(name)]));
	settle(p.ctx, { measure: p.measure });
	const said = p.log.read().steps.find((step) => step.name === 'last-sheet');
	assert.ok(said && said.data.factor < 1, 'this page is saved a sheet by its spaces');
	let read = 0;
	for (const [name, px] of own) {
		const value = p.html.style.getPropertyValue(name);
		assert.match(value, /^calc\(.* \* 0\.\d+\)$/, `${name} was written times a number`);
		const got = productPx(value);
		assert.ok(got !== null && got > 0 && got < px, `${name}: ${value}, read as ${got}, ${px} px before`);
		same(got, amount(value), name);
		read += 1;
	}
	assert.equal(read, SPACES.length + TYPE.length);
});

test('every length of the stylesheet\'s tokens is read times any factor the last sheet may take, once and twice over', () => {
	const lengths = new Set(['s', 'm', 'l'].flatMap((size) => ['regular', 'compact'].flatMap((density) => Array.from(tokensOf({ size, density }).values()))).filter((value) => /^[\d.]+(?:pt|px|in|em)$/.test(value)));
	assert.ok(lengths.size > 20, `${lengths.size} of them`);
	for (const value of lengths) {
		const px = Number.parseFloat(value) * UNITS[/[a-z]+$/.exec(value)[0]];
		same(productPx(value), px, value);
		for (let step = 850; step <= 995; step += 5) {
			const factor = Math.round((step / 1000) * 10000) / 10000;
			same(productPx(times(value, factor)), px * factor, times(value, factor));
			same(productPx(times(value, factor, 0.9925)), px * factor * 0.9925, times(value, factor, 0.9925));
		}
	}
});

/** What productPx answers within half a second; 'no answer' where it takes longer. */
function answerInTime(text) {
	try {
		return vm.runInNewContext('read(text)', { read: productPx, text }, { timeout: 500 });
	} catch (error) {
		assert.equal(error.code, 'ERR_SCRIPT_EXECUTION_TIMEOUT', String(error));
		return 'no answer';
	}
}

// (Half a second is no measure of the machine: what is read once from end to end takes a thousandth of it, and
// what is read again from every place in it takes seconds at this length, or hours.)
const LONG = 100000;

test('a very long text is answered at once: a product with much white space, many digits, many brackets, a book', () => {
	const spaces = ' '.repeat(LONG);
	same(answerInTime(`calc(${spaces}9pt${spaces}*${spaces}0.5${spaces})`), 6, 'white space at every place');
	same(answerInTime(`${spaces}9pt${spaces}`), 12, 'and around a length');
	same(answerInTime(`calc(9pt * 0.${'3'.repeat(LONG)})`), 4, 'digits');
	assert.equal(answerInTime(`${'calc('.repeat(LONG)}9pt${' * 0.5)'.repeat(LONG)}`), null, 'a hundred thousand products, one in another');
	assert.equal(answerInTime('calc('.repeat(LONG)), null);
	assert.equal(answerInTime(`calc(9pt${' * 0.5'.repeat(LONG)}`), null);
	assert.equal(answerInTime('word '.repeat(LONG)), null);
});

test('a very long text that is no product at its very end is answered at once too', () => {
	const spaces = ' '.repeat(LONG);
	const digits = '1'.repeat(LONG);
	const texts = { 'white space and digits, then a letter': `calc(${spaces}9pt * ${digits}x)`, 'digits, then a letter': `calc(9pt * ${digits}x)`, 'white space, then a letter': `calc(${spaces}x`, 'a number, white space, then a letter': `1${spaces}x` };
	// (every part a number may have, each as long: before its point, after it, in its exponent)
	for (const [name, number] of [['digits alone', digits], ['digits after a point', `1.${digits}`], ['digits on both sides of one', `${digits}.${digits}`], ['an exponent', `${digits}.${digits}e${digits}`]]) {
		texts[`${name}, white space, a letter`] = `${number}${spaces}x`;
		texts[`${name}, white space, a letter, in a calc()`] = `calc(9pt * ${number}${spaces}x)`;
	}
	for (const [name, piece] of [['numbers', '1 '], ['points', '.'], ['signs', '+-'], ['stars', '* '], ['brackets that close', ')'], ['a word', 'calc'], ['products', '9pt * 2 ']]) texts[`${name}, over and over`] = `calc(9pt * ${piece.repeat(LONG)}`;
	const late = Object.entries(texts).filter(([, text]) => answerInTime(text) !== null).map(([name]) => name);
	assert.deepEqual(late, []);
});

test('one length times numbers is read however the product is written: two numbers in it, the number first', () => {
	const cases = {
		'calc(9pt * 0.97 * 0.5)': 5.82, 'calc(0.97 * 9pt)': 11.64, 'calc(0.5 * calc(9pt * 0.97))': 5.82, 'calc(calc(0.5 * 9pt) * 0.97)': 5.82,
		'calc(9pt * calc(0.97 * 0.5))': 5.82, 'calc(9pt * (0.97 * 0.5))': 5.82, 'calc(2 * 9pt * 2)': 48, 'calc(0.5 * 0.5 * 12)': 3,
	};
	const got = Object.fromEntries(Object.keys(cases).map((text) => [text, productPx(text)]));
	for (const [text, wanted] of Object.entries(cases)) same(got[text], wanted, `${text} (all of them: ${JSON.stringify(got)})`);
});

test('a token that the stylesheet writes over several lines is read once it is drawn smaller, as it is read before', () => {
	const own = 'calc(\n\t9pt * 0.97\n)';
	same(productPx(own), 11.64, 'as the stylesheet has it');
	same(productPx(times(own, 0.9)), 10.476, 'and as lastsheet.js writes it times 0.9');
	same(productPx(times(own, 0.9, 0.95)), 9.9522, 'and once more');
	same(productPx(times('\n\t9pt\n', 0.9)), 10.8, 'a plain length on a line of its own too');
});

test('a length is read as CSS writes one: in capitals, with a plus, with an exponent, in quarters of a millimetre', () => {
	const cases = {
		'9PT': 12, '+9pt': 12, '9e0pt': 12, '40Q': 96 / 2.54, 'CALC(9pt * 0.5)': 6, 'calc(9pt * +0.5)': 6, 'calc(9pt * -0.5)': -6, 'calc(9pt * 5e-1)': 6,
		'40q': 96 / 2.54, '1.5E1Px': 15, '1e+1px': 10, '1em': 16, '1e1em': 160, 'Calc(40Q * 2)': 192 / 2.54,
	};
	const all = JSON.stringify(Object.fromEntries(Object.keys(cases).map((text) => [text, productPx(text)])));
	for (const [text, wanted] of Object.entries(cases)) same(productPx(text), wanted, `${text} (all of them: ${all})`);
});

test('a number of two points is no length', () => {
	const got = ['1.2.3px', '1..2px', 'calc(1.2.3pt * 1)', '.5.5px', 'calc(9pt * .5.5)', '1.2.3'].map(productPx);
	assert.deepEqual(got, Array(6).fill(null));
	assert.deepEqual(['1.2.3px', '1..2px', '1.2.3'].map(lengthPx), [null, null, null]);
	same(productPx('12.px'), 12, 'one point, and no digit after it: read, as HTML reads the size of a picture');
});

test('the size of a picture is read as HTML writes it: digits alone, white space before the unit', () => {
	for (const [text, wanted] of [['300', 300], ['300px', 300], [' 300 ', 300], ['300 px', 300], ['50%', null], ['auto', null], ['', null], ['1e999px', null]]) assert.equal(lengthPx(text), wanted, JSON.stringify(text));
	same(productPx('calc(300 px * 0.5)'), 150, 'and in a product the same lengths are read');
});
