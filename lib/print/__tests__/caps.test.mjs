/**
 * caps.test.mjs: what the print engine takes a browser's engine to be able to do (../caps.js),
 * with made-up windows: Chromium by its brand list or its older marks, Gecko, WebKit, a browser
 * on an iPhone that only calls itself Chrome, and a window that answers nothing at all.
 * Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   When caps.js learns a new engine or a new ability, add a window that has it and one that
 *   does not. The user agent texts below are shortened real ones: only the parts caps.js reads
 *   matter.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { detectCaps } from '../caps.js';

const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36';
const OLD_CHROME = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
const EDGE = `${CHROME} Edg/156.0.0.0`;
const FIREFOX = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0';
const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15';
const CHROME_ON_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/156.0.0.0 Mobile/15E148 Safari/604.1';

/** A window as caps.js reads one. `known` are the CSS declarations its engine supports, as 'property: value'. */
function windowOf({ agent, brands, chrome = false, known = ['page: auto'] }) {
	return {
		navigator: { userAgent: agent, ...(brands ? { userAgentData: { brands } } : {}) },
		...(chrome ? { chrome: {} } : {}),
		CSS: { supports: (property, value) => known.includes(`${property}: ${value}`) },
	};
}

test('Chromium is known by its brand list, and a current one does everything', () => {
	const win = windowOf({ agent: CHROME, brands: [{ brand: 'Not A Brand', version: '8' }, { brand: 'Chromium', version: '156' }, { brand: 'Google Chrome', version: '156' }] });
	assert.deepEqual(detectCaps(win), { engine: 'chromium', exactCount: true, marginBoxes: true, pageBackground: true, namedPages: true });
	assert.equal(Object.isFrozen(detectCaps(win)), true);
});

test('Chromium is also known by its older marks: window.chrome and the user agent', () => {
	assert.equal(detectCaps(windowOf({ agent: CHROME, chrome: true })).engine, 'chromium');
	assert.equal(detectCaps(windowOf({ agent: EDGE, chrome: true })).engine, 'chromium');
	assert.equal(detectCaps(windowOf({ agent: CHROME, chrome: true })).marginBoxes, true);
	assert.notEqual(detectCaps(windowOf({ agent: CHROME, chrome: false })).engine, 'chromium', 'a user agent alone that says Chrome is not believed');
});

test('a Chromium from before margin boxes counts exactly but draws no running head, foot or sheet background', () => {
	const byAgent = detectCaps(windowOf({ agent: OLD_CHROME, chrome: true }));
	assert.deepEqual(byAgent, { engine: 'chromium', exactCount: true, marginBoxes: false, pageBackground: false, namedPages: true });
	const byBrand = detectCaps(windowOf({ agent: CHROME, brands: [{ brand: 'Chromium', version: '130' }] }));
	assert.equal(byBrand.marginBoxes, false, 'the brand list is believed over the user agent');
	assert.equal(detectCaps(windowOf({ agent: CHROME, brands: [{ brand: 'Chromium', version: '131' }] })).marginBoxes, true);
	const noVersion = detectCaps(windowOf({ agent: 'Chromium', brands: [{ brand: 'Chromium' }] }));
	assert.deepEqual([noVersion.engine, noVersion.marginBoxes], ['chromium', false], 'a version that cannot be read promises nothing');
});

test('Gecko and WebKit are approximate: no exact count, no margin boxes', () => {
	const firefox = detectCaps(windowOf({ agent: FIREFOX, known: ['-moz-appearance: none', 'page: auto'] }));
	assert.deepEqual(firefox, { engine: 'gecko', exactCount: false, marginBoxes: false, pageBackground: false, namedPages: true });
	assert.equal(detectCaps(windowOf({ agent: FIREFOX, known: [] })).engine, 'gecko', 'by the user agent where the feature test says nothing');
	const safari = detectCaps(windowOf({ agent: SAFARI, known: [] }));
	assert.deepEqual(safari, { engine: 'webkit', exactCount: false, marginBoxes: false, pageBackground: false, namedPages: false });
});

test('a browser on an iPhone that calls itself Chrome is WebKit', () => {
	assert.equal(detectCaps(windowOf({ agent: CHROME_ON_IPHONE })).engine, 'webkit');
	assert.equal(detectCaps(windowOf({ agent: CHROME_ON_IPHONE })).exactCount, false);
});

test('a window that answers nothing, or throws when asked, is taken for the engine promised least', () => {
	const least = { engine: 'webkit', exactCount: false, marginBoxes: false, pageBackground: false, namedPages: false };
	assert.deepEqual(detectCaps({}), least);
	assert.deepEqual(detectCaps({ navigator: {}, CSS: {} }), least);
	const hostile = {
		get navigator() { throw new Error('no navigator'); },
		get chrome() { throw new Error('no chrome'); },
		get CSS() { throw new Error('no CSS'); },
	};
	assert.throws(() => hostile.chrome);
	let caps;
	assert.doesNotThrow(() => { caps = detectCaps({ navigator: { get userAgent() { throw new Error('no agent'); }, get userAgentData() { throw new Error('no brands'); } }, CSS: { supports() { throw new Error('no answer'); } } }); });
	assert.deepEqual(caps, least);
});
