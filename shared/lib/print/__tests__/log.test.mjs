/**
 * log.test.mjs: what the print engine keeps of what it did (../log.js): steps with their time,
 * what each paper form did, issues (the same one twice is counted, not repeated), single notes,
 * the runs (a new enter drops what the enters before it logged, never what belongs to the page
 * view), and that reading the log hands out copies. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new kind of entry gets a case that writes one and reads it back. The clock and the names
 *   are the test's own (createLog takes both), so nothing here needs a page.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { SEVERITIES, createLog, messageOf } from '../log.js';

/** A log with a clock the test moves and names it can tell apart. */
function setUp() {
	const clock = { at: 100 };
	const log = createLog({ nameOf: (element) => `name of ${element.tag}`, now: () => clock.at });
	return { log, clock };
}

test('a new log is empty', () => {
	const { log } = setUp();
	assert.deepEqual(log.read(), { run: 0, steps: [], forms: [], issues: [], notes: {} });
});

test('a step keeps its name, its time to a tenth of a millisecond, and its data', () => {
	const { log, clock } = setUp();
	log.step('ready', 12.3456);
	clock.at = 250;
	log.step('forms', 0.04, { pieces: { details: 0 } });
	assert.deepEqual(log.read().steps, [
		{ run: 0, at: 100, name: 'ready', ms: 12.3, data: null },
		{ run: 0, at: 250, name: 'forms', ms: 0, data: { pieces: { details: 0 } } },
	]);
});

test('a form\'s entry is complete whatever the form reports', () => {
	const { log } = setUp();
	log.form('details', { n: 2, applied: 1, failed: 1, items: [{ el: '#a', what: 'opened' }] });
	log.form('tabs');
	assert.deepEqual(log.read().forms, [
		{ run: 0, id: 'details', n: 2, applied: 1, failed: 1, notReady: 0, items: [{ el: '#a', what: 'opened' }] },
		{ run: 0, id: 'tabs', n: 0, applied: 0, failed: 0, notReady: 0, items: [] },
	]);
});

test('an issue keeps its code, severity and data; the same issue twice is counted', () => {
	const { log, clock } = setUp();
	log.issue('not-ready', 'info', { piece: 'video' });
	clock.at = 300;
	log.issue('not-ready', 'info', { piece: 'video' });
	log.issue('not-ready', 'info', { piece: 'audio' });
	log.issue('not-ready', 'warn', { piece: 'video' });
	log.issue('gap');
	assert.deepEqual(log.read().issues, [
		{ run: 0, at: 100, code: 'not-ready', severity: 'info', data: { piece: 'video' }, count: 3 },
		{ run: 0, at: 300, code: 'not-ready', severity: 'info', data: { piece: 'audio' }, count: 1 },
		{ run: 0, at: 300, code: 'gap', severity: 'warn', data: null, count: 1 },
	], 'the severity of the first sighting stands; an issue without one is a warning');
});

test('an unknown severity counts as a warning, and data that cannot be written as text still logs', () => {
	const { log } = setUp();
	assert.deepEqual(SEVERITIES, ['info', 'warn', 'error']);
	log.issue('odd', 'fatal', { n: 1 });
	const circular = {};
	circular.self = circular;
	log.issue('loop', 'error', circular);
	log.issue('loop', 'error', circular);
	const issues = log.read().issues;
	assert.deepEqual(issues.map(({ code, severity, count }) => [code, severity, count]), [['odd', 'warn', 1], ['loop', 'error', 2]]);
});

test('a note is a single fact: the second under a key replaces the first', () => {
	const { log } = setUp();
	log.note('tone', 'fallback');
	log.note('paper', 'a4');
	log.note('tone', 'bridge');
	assert.deepEqual(log.read().notes, { tone: 'bridge', paper: 'a4' });
});

test('a new run drops the runs before it and keeps what belongs to the page view', () => {
	const { log } = setUp();
	log.step('ready', 5);
	log.issue('selector-drift', 'warn', { name: 'prism.line' });
	assert.equal(log.newRun(), 1);
	log.step('enter', 3);
	log.form('details', { n: 1 });
	log.issue('failed:tabs', 'error', { message: 'x' });
	log.issue('selector-drift', 'warn', { name: 'prism.line' });
	let read = log.read();
	assert.equal(read.run, 1);
	assert.deepEqual(read.steps.map((step) => [step.run, step.name]), [[0, 'ready'], [1, 'enter']]);
	assert.deepEqual(read.issues.map((issue) => [issue.run, issue.code, issue.count]), [[0, 'selector-drift', 1], [1, 'failed:tabs', 1], [1, 'selector-drift', 1]], 'an issue is counted within its run');

	assert.equal(log.newRun(), 2);
	log.step('enter', 4);
	read = log.read();
	assert.deepEqual(read.steps.map((step) => [step.run, step.name]), [[0, 'ready'], [2, 'enter']]);
	assert.deepEqual(read.forms, []);
	assert.deepEqual(read.issues.map((issue) => [issue.run, issue.code]), [[0, 'selector-drift']]);
	for (let i = 0; i < 50; i += 1) {
		log.newRun();
		log.step('enter', 1);
		log.issue('gap', 'warn', { sheet: i });
	}
	assert.equal(log.read().steps.length, 2, 'the log does not grow with the number of enters');
	assert.equal(log.read().issues.length, 2);
});

test('steps that a new run is asked to keep go on into it, by their names, and nothing else of the run before it does', () => {
	const { log, clock } = setUp();
	log.step('ready', 5);
	log.newRun();
	log.step('enter', 3, { changes: 7 });
	log.step('forms', 1);
	log.form('details', { n: 1 });
	log.issue('failed:tabs', 'error', { message: 'x' });
	clock.at = 120;
	log.step('faces', 9);
	clock.at = 130;
	assert.equal(log.newRun(['enter', 'faces', 'ready']), 2);
	log.step('enter', 4);
	assert.deepEqual(log.read(), {
		run: 2,
		steps: [
			{ run: 0, at: 100, name: 'ready', ms: 5, data: null },
			{ run: 2, at: 100, name: 'enter', ms: 3, data: { changes: 7 } },
			{ run: 2, at: 120, name: 'faces', ms: 9, data: null },
			{ run: 2, at: 130, name: 'enter', ms: 4, data: null },
		],
		forms: [],
		issues: [],
		notes: {},
	}, 'what belongs to the page view is not there twice');
	log.newRun();
	assert.deepEqual(log.read().steps.map((step) => step.name), ['ready'], 'and they go with the run they went on into');
});

test('el gives an element the name the page gives it', () => {
	const { log } = setUp();
	assert.equal(log.el({ tag: 'table' }), 'name of table');
});

test('read hands out copies: changing what was read changes nothing in the log', () => {
	const { log } = setUp();
	log.step('enter', 1);
	log.issue('gap', 'warn', { sheet: 2 });
	log.note('tone', 'bridge');
	const read = log.read();
	read.steps.push({ name: 'made up' });
	read.steps[0].name = 'changed';
	read.issues[0].count = 99;
	read.notes.tone = 'changed';
	assert.equal('key' in read.issues[0], false, 'the key an issue is told apart by stays inside');
	const again = log.read();
	assert.deepEqual(again.steps.map((step) => step.name), ['enter']);
	assert.equal(again.issues[0].count, 1);
	assert.equal(again.notes.tone, 'bridge');
});

test('messageOf says as text what was thrown, whatever it was', () => {
	assert.equal(messageOf(new Error('broken')), 'broken');
	assert.equal(messageOf(new TypeError('wrong kind')), 'wrong kind');
	assert.equal(messageOf('plain text'), 'plain text');
	assert.equal(messageOf({ message: 404 }), '404');
	assert.equal(messageOf(null), 'null');
	assert.equal(messageOf(undefined), 'undefined');
	assert.equal(messageOf(new Error('')), 'Error');
});
