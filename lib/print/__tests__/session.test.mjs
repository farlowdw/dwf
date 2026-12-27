/**
 * session.test.mjs: the reader's print choices kept for the browser session (../session.js),
 * with a fake storage: what is kept and what is not (a choice that belongs to one page never
 * is), that nothing read back is trusted, and that a browser which refuses storage costs
 * nothing but the memory. Run with `npm run test:shared`.
 *
 * HOW TO CHANGE IT
 *   What may be stored is decided in options.js (an option marked perPage is not): a change
 *   there needs no change here. A new way for storage to fail is one more case with a storage
 *   that fails that way.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { PER_PAGE, PER_VISIT, PRESETS, chosen, defaultsFor, normalize } from '../options.js';
import { OLD_KEYS, SESSION_KEY, createSession } from '../session.js';
import { fakeStorage } from './fakeDom.mjs';

test('choices are kept under one key and come back as they were', () => {
	const storage = fakeStorage();
	const session = createSession(() => storage);
	assert.equal(SESSION_KEY, 'pe-chosen');
	assert.deepEqual(session.load(), {}, 'nothing stored yet');
	assert.equal(session.save(normalize({ size: 'l', density: 'compact', tone: 'dark' }, null, 'en-GB')), true);
	assert.deepEqual([...storage.held.keys()], [SESSION_KEY]);
	const back = session.load();
	assert.equal(back.size, 'l');
	assert.equal(back.density, 'compact');
	assert.equal(back.tone, 'dark');
	assert.deepEqual(normalize(back, null, 'en-GB'), normalize({ size: 'l', density: 'compact', tone: 'dark' }, null, 'en-GB'));
});

test('a choice that belongs to one page is never stored', () => {
	const storage = fakeStorage();
	const session = createSession(() => storage);
	session.save(normalize({ size: 's', sections: ['intro'], tabsOff: ['Answer'], pages: { intro: 2 }, turned: ['#fig/table[1]'] }));
	const stored = JSON.parse(storage.held.get(SESSION_KEY));
	for (const key of PER_PAGE) assert.equal(key in stored, false, key);
	assert.equal(stored.size, 's');
	for (const key of PER_PAGE) assert.equal(key in session.load(), false, key);
});

test('what is read back is filtered: an entry from an older build or edited by hand cannot reach the edition', () => {
	const storage = fakeStorage();
	const session = createSession(() => storage);
	storage.setItem(SESSION_KEY, JSON.stringify({ size: 'huge', tone: 'dark', gone: true, sections: ['a'], keep: '12', heads: 'off' }));
	assert.deepEqual(session.load(), { tone: 'dark', keep: 12 });
	for (const text of ['not json', '', 'null', '[]', '"text"', '7', '{"size":']) {
		storage.setItem(SESSION_KEY, text);
		assert.deepEqual(session.load(), {}, JSON.stringify(text));
	}
});

test('save stores only what is valid, whatever it is handed', () => {
	const storage = fakeStorage();
	const session = createSession(() => storage);
	assert.equal(session.save({ size: 'l', nope: 1, tone: 'neon' }), true);
	assert.deepEqual(JSON.parse(storage.held.get(SESSION_KEY)), { size: 'l' });
	assert.equal(session.save(null), true);
	assert.deepEqual(JSON.parse(storage.held.get(SESSION_KEY)), {});
});

test('what of the page is printed is never stored and never read back: every print starts from the page as it shows', () => {
	const storage = fakeStorage();
	const session = createSession(() => storage);
	assert.deepEqual([...PER_VISIT].sort(), ['anim', 'details', 'docs', 'tabs']);
	// (everything opened up, as the starting point "Complete" asks, and a document's pages)
	session.save(normalize({ ...PRESETS.complete, docs: 'pages', size: 'l' }));
	const stored = JSON.parse(storage.held.get(SESSION_KEY));
	for (const key of PER_VISIT) assert.equal(key in stored, false, `${key} is stored`);
	assert.equal(stored.size, 'l', 'how the print looks is kept');
	// (an entry that holds them all the same, from another build or written by hand)
	storage.setItem(SESSION_KEY, JSON.stringify({ details: 'open', tabs: 'all', anim: 'frames', docs: 'pages', size: 's' }));
	const back = session.load();
	for (const key of PER_VISIT) assert.equal(key in back, false, `${key} is read back`);
	assert.deepEqual(back, { size: 's' });
	const options = normalize(back);
	assert.deepEqual([options.details, options.tabs, options.anim, options.docs], ['asis', 'active', 'still', 'card'], 'the page as it shows');
});

test('the edition keeps what the reader chose and not the whole set: a default stays the build\'s and the site\'s to say', () => {
	const defaults = defaultsFor(null, 'en-US');
	// (nothing chosen: nothing to keep, whatever the defaults are)
	assert.deepEqual(chosen(normalize({}, null, 'en-US'), null, 'en-US'), {});
	assert.deepEqual(chosen(normalize({}, { links: 'off', size: 'l' }, 'en-US'), { links: 'off', size: 'l' }, 'en-US'), {});
	// (a choice is kept where it is not the default in effect, the site's own counted)
	assert.deepEqual(chosen(normalize({ links: 'off', size: 'l', density: 'compact' }, null, 'en-US'), null, 'en-US'), { links: 'off', size: 'l', density: 'compact' });
	assert.deepEqual(chosen(normalize({ links: 'off', size: 'l' }, { links: 'off' }, 'en-US'), { links: 'off' }, 'en-US'), { size: 'l' });
	assert.deepEqual(chosen(normalize({ links: 'notes' }, { links: 'off' }, 'en-US'), { links: 'off' }, 'en-US'), { links: 'notes' });
	// (the paper is guessed from the reader's language: the other one is a choice)
	assert.equal(defaults.paper, 'letter');
	assert.deepEqual(chosen(normalize({ paper: 'letter' }, null, 'en-US'), null, 'en-US'), {});
	assert.deepEqual(chosen(normalize({ paper: 'a4' }, null, 'en-US'), null, 'en-US'), { paper: 'a4' });
	assert.deepEqual(chosen(normalize({ paper: 'letter' }, null, 'en-GB'), null, 'en-GB'), { paper: 'letter' });
	// (never what belongs to one page or to one opening)
	const kept = chosen(normalize({ ...PRESETS.complete, sections: ['a'], tabsOff: ['b'], turned: ['c'], size: 's' }, null, 'en-US'), null, 'en-US');
	assert.deepEqual(kept, { size: 's' });
	// (and it is a set a later build reads as the same choices over ITS defaults)
	const later = { ...defaults, links: defaults.links === 'notes' ? 'off' : 'notes' };
	assert.equal(normalize(chosen(normalize({ size: 'l' }, null, 'en-US'), null, 'en-US'), later, 'en-US').links, later.links, 'a default changed later is not held back by a choice of something else');
	assert.equal(chosen(null, null, 'en-US') instanceof Object, true);
	assert.deepEqual(chosen('junk', null, 'en-US'), {});
});

test('an entry of a build that stored the whole set is not read, and is removed', () => {
	const storage = fakeStorage();
	const session = createSession(() => storage);
	assert.deepEqual([...OLD_KEYS], ['pe-options']);
	assert.equal(OLD_KEYS.includes(SESSION_KEY), false);
	// (what such a build left in a tab after one choice: every option, with "no addresses", its default)
	storage.setItem('pe-options', JSON.stringify({ ...normalize({ size: 'l' }), links: 'off' }));
	assert.deepEqual(session.load(), {}, 'nothing of it is a choice of this build\'s reader');
	assert.equal(storage.held.has('pe-options'), false, 'and it does not stay behind');
	assert.equal(normalize(session.load()).links, 'notes');
	session.save({ size: 's' });
	assert.deepEqual([...storage.held.keys()], [SESSION_KEY]);
	assert.deepEqual(session.load(), { size: 's' });
});

test('a choice of this build beside an entry of an older one is read as it was made, and only the old entry goes', () => {
	const storage = fakeStorage();
	const session = createSession(() => storage);
	// (whatever the old one holds: the same option chosen otherwise, one the reader has not chosen since, or nothing that can be read)
	for (const old of [JSON.stringify({ size: 's', tone: 'dark', links: 'off' }), 'not json', '']) {
		storage.setItem('pe-options', old);
		session.save({ size: 'l' });
		assert.deepEqual(session.load(), { size: 'l' }, JSON.stringify(old));
		assert.deepEqual([...storage.held.keys()], [SESSION_KEY]);
		assert.deepEqual(session.load(), { size: 'l' }, 'and read again');
	}
});

test('clear forgets the choices', () => {
	const storage = fakeStorage();
	const session = createSession(() => storage);
	session.save({ size: 'l' });
	session.clear();
	assert.equal(storage.held.has(SESSION_KEY), false);
	assert.deepEqual(session.load(), {});
	assert.doesNotThrow(() => session.clear());
});

test('a browser that refuses storage remembers nothing and breaks nothing', () => {
	const refusing = createSession(() => fakeStorage({ broken: true }));
	assert.deepEqual(refusing.load(), {});
	assert.equal(refusing.save({ size: 'l' }), false);
	assert.doesNotThrow(() => refusing.clear());

	const blocked = createSession(() => { throw new Error('reading sessionStorage itself is refused'); });
	assert.deepEqual(blocked.load(), {});
	assert.equal(blocked.save({ size: 'l' }), false);
	assert.doesNotThrow(() => blocked.clear());

	const absent = createSession(() => undefined);
	assert.deepEqual(absent.load(), {});
	assert.equal(absent.save({ size: 'l' }), false);
	assert.doesNotThrow(() => absent.clear());

	const full = fakeStorage();
	full.setItem = () => { throw new Error('the quota is used up'); };
	assert.equal(createSession(() => full).save({ size: 'l' }), false);
});

test('the storage is asked for on every call, never held', () => {
	let asked = 0;
	const storage = fakeStorage();
	const session = createSession(() => {
		asked += 1;
		return storage;
	});
	assert.equal(asked, 0, 'making the session touches no storage');
	session.save({ size: 'l' });
	session.load();
	session.clear();
	assert.equal(asked, 3);
});
