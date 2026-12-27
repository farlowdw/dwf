/**
 * context.test.mjs: the object every module of the print engine receives (../context.js), on a
 * fake page: what it holds, and safe(), which keeps a failure where it happened: a throw takes
 * back what the piece changed and nothing else, is logged as `failed:<name>`, and gives the
 * fallback; a promise that fails does the same without a rollback. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   A new field of ctx is one more name in FIELDS and a line that says what it must be. A new
 *   rule for safe() is a case beside the ones below, with a piece that breaks it.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { OPTIONS } from '../options.js';
import { assertSame } from './fakeDom.mjs';
import { fakeView } from './fakeView.mjs';

const FIELDS = ['win', 'doc', 'root', 'text', 'header', 'page', 'site', 'config', 'options', 't', 'caps', 'sel', 'ledger', 'cache', 'log', 'bridge', 'facts', 'safe'];

/** The issues logged so far. */
const issuesOf = (log) => log.read().issues;

test('ctx holds what every module works from, and nothing a module would have to look up itself', () => {
	const bridge = { load: () => null };
	const view = fakeView({ config: { forms: { video: false } }, words: { button: 'Print' }, bridge });
	const ctx = view.contextFor({ size: 'l' });
	assert.deepEqual(Object.keys(ctx).sort(), [...FIELDS].sort());
	assertSame(ctx.win, view.win);
	assertSame(ctx.doc, view.doc);
	assertSame(ctx.root, view.article);
	assertSame(ctx.text, view.text);
	assertSame(ctx.header, view.header);
	assert.equal(ctx.page.permalink, '/docs/sample');
	assert.equal(ctx.site.title, 'Site');
	assert.deepEqual(ctx.config.forms, { video: false });
	assert.equal(ctx.options.size, 'l');
	assert.equal(Object.isFrozen(ctx.options), true);
	assert.deepEqual(Object.keys(ctx.options).sort(), OPTIONS.map((entry) => entry.key).sort());
	assert.equal(ctx.t('button'), 'Print');
	assert.equal(ctx.caps.engine, 'chromium');
	assert.equal(ctx.sel.docusaurus.article, 'article');
	assert.equal(typeof ctx.sel.hooks, 'object');
	assert.equal(typeof ctx.ledger.attr, 'function');
	assert.ok(ctx.cache instanceof Map);
	assertSame(ctx.log, view.log);
	assertSame(ctx.bridge, bridge);
	assert.deepEqual(ctx.facts, { forms: {}, steps: {} });
});

test('two contexts of one page view share its cache and log; each enter has a ledger of its own; idle has none', () => {
	const view = fakeView();
	const first = view.contextFor();
	const second = view.contextFor({ tone: 'dark' });
	const idle = view.contextFor({}, { idle: true });
	assertSame(first.cache, second.cache);
	assertSame(first.cache, idle.cache);
	assertSame(first.log, second.log);
	assert.ok(first.ledger !== second.ledger);
	assertSame(idle.ledger, null);
});

test('safe gives back what the piece returns', () => {
	const { contextFor, log } = fakeView();
	const ctx = contextFor();
	assert.equal(ctx.safe('piece', () => 7, 'fallback'), 7);
	assert.equal(ctx.safe('piece', () => undefined, 'fallback'), undefined);
	assert.equal(ctx.safe('piece', () => null, 'fallback'), null);
	assert.deepEqual(issuesOf(log), []);
});

test('safe: a throw takes back what the piece changed and nothing else, is logged, and gives the fallback', () => {
	const { contextFor, log, first, text } = fakeView();
	const ctx = contextFor();
	ctx.ledger.attr(text, 'data-before', '1');
	const result = ctx.safe('tables', () => {
		ctx.ledger.attr(first, 'data-half', '1');
		ctx.ledger.cls(first, ['pe-x']);
		throw new Error('the piece broke');
	}, 'fallback');
	assert.equal(result, 'fallback');
	assert.equal(first.hasAttribute('data-half'), false);
	assert.equal(first.getAttribute('class'), 'anchor', 'the class is as the page wrote it');
	assert.equal(text.getAttribute('data-before'), '1', 'what was done before the piece stays');
	assert.equal(ctx.ledger.size, 1);
	assert.deepEqual(issuesOf(log).map(({ code, severity, data }) => ({ code, severity, data })), [{ code: 'failed:tables', severity: 'error', data: { message: 'the piece broke' } }]);
	ctx.ledger.restore();
	assert.equal(text.hasAttribute('data-before'), false);
});

test('safe: a failure inside leaves what the piece around it did before', () => {
	const { contextFor, log, first, text } = fakeView();
	const ctx = contextFor();
	const result = ctx.safe('outer', () => {
		ctx.ledger.attr(text, 'data-outer', '1');
		const inner = ctx.safe('inner', () => {
			ctx.ledger.attr(first, 'data-inner', '1');
			throw new Error('inside');
		}, 'inner failed');
		ctx.ledger.attr(text, 'data-after', inner);
		return 'outer done';
	}, 'outer failed');
	assert.equal(result, 'outer done');
	assert.equal(first.hasAttribute('data-inner'), false);
	assert.equal(text.getAttribute('data-outer'), '1');
	assert.equal(text.getAttribute('data-after'), 'inner failed');
	assert.deepEqual(issuesOf(log).map((issue) => issue.code), ['failed:inner']);
});

test('safe: a promise that fails is logged and gives the fallback; one that succeeds passes through', async () => {
	const { contextFor, log } = fakeView();
	const ctx = contextFor({}, { idle: true });
	assert.equal(await ctx.safe('fetch', () => Promise.resolve('made'), 'fallback'), 'made');
	assert.deepEqual(issuesOf(log), []);
	assert.equal(await ctx.safe('fetch', () => Promise.reject(new Error('no answer')), 'fallback'), 'fallback');
	assert.equal(await ctx.safe('decode', async () => { throw new Error('bad picture'); }, null), null);
	assert.deepEqual(issuesOf(log).map(({ code, data }) => [code, data.message]), [['failed:fetch', 'no answer'], ['failed:decode', 'bad picture']]);
});

test('safe without a ledger, as at idle: a throw is logged and gives the fallback', () => {
	const { contextFor, log } = fakeView();
	const ctx = contextFor({}, { idle: true });
	assert.equal(ctx.safe('prepare', () => { throw new Error('cannot'); }, 'fallback'), 'fallback');
	assert.deepEqual(issuesOf(log).map((issue) => issue.code), ['failed:prepare']);
});

test('safe: whatever is thrown is logged as text, and the same failure twice is counted, not repeated', () => {
	const { contextFor, log } = fakeView();
	const ctx = contextFor();
	for (const thrown of ['plain text', null, undefined, { message: 'an object with a message' }, 404]) {
		assert.equal(ctx.safe('odd', () => { throw thrown; }, 'fallback'), 'fallback');
	}
	ctx.safe('odd', () => { throw new Error('plain text'); }, 'fallback');
	assert.deepEqual(issuesOf(log).map(({ data, count }) => [data.message, count]), [['plain text', 2], ['null', 1], ['undefined', 1], ['an object with a message', 1], ['404', 1]]);
});
