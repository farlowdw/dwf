/**
 * scripts/__tests__/proofOffline.test.mjs: what `--offline` of `shared:print-proof` and `shared:print-pdfs` leaves a
 * page to reach: the host its build is served from, and no other. Each tab refuses its own requests
 * (proofBrowser.mjs > refuseOutside); what is no request of a tab's, a connection a page opens ahead of one or a web
 * socket, is stopped by the switches Chrome starts with (chromeArgs).
 *
 * HOW TO CHANGE IT
 *   Another way out of a page: a line in WAYS. The test named "in a browser" is skipped, and says so, without
 *   puppeteer-core in the cache or without Chrome, and on a machine with no second address of its own.
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import test from 'node:test';
import { loadPuppeteer, requireChrome, stopBrowser } from '../lib/compareBrowser.mjs';
import { CHROME_ARGS, OFFLINE_ARGS, RESOLVER_SWITCH, SERVE_HOST } from '../lib/compareSettings.mjs';
import { chromeArgs, launchBrowser, refuseOutside } from '../lib/print/proofBrowser.mjs';
import { waitFor } from './bumpFixture.mjs';
import { whyNoBrowser } from './fixture.mjs';

const noBrowser = await whyNoBrowser();

/** How long a page is watched offline, where no connection may come, and how long the first is waited for online, in ms. */
const WATCH_MS = 900;
const WAIT_MS = 20_000;

/** The ways a page has to a host, each as its HTML. A plain request is refused in the tab; the others are none. */
const WAYS = Object.freeze({
  'a picture': (host) => `<img src="http://${host}/a.png">`,
  'a preconnect': (host) => `<link rel="preconnect" href="http://${host}">`,
  'a frame': (host) => `<iframe src="http://${host}/a.html"></iframe>`,
  'a web socket': (host) => `<script>new WebSocket('ws://${host}/a')</script>`,
});

/** Listens on a free port of `host` until the test ends: the port, or null when the machine has no such address. */
async function listenOn(t, server, host) {
  const port = await new Promise((resolve) => {
    server.once('error', () => resolve(null));
    server.listen(0, host, () => resolve(server.address().port));
  });
  if (port !== null) t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections?.(); }));
  return port;
}

test('offline, Chrome is given one resolver switch, with the host of the build as the one it may reach', () => {
  const resolvers = (args) => args.filter((arg) => arg.startsWith(RESOLVER_SWITCH));
  assert.deepEqual(resolvers(chromeArgs(1)), [], 'online a reader\'s own requests go out');
  assert.deepEqual(resolvers(chromeArgs(2, SERVE_HOST)), [`${RESOLVER_SWITCH}MAP * ~NOTFOUND , EXCLUDE 127.0.0.1`]);
  assert.deepEqual(resolvers(chromeArgs(1, '[::1]')), [`${RESOLVER_SWITCH}MAP * ~NOTFOUND , EXCLUDE ::1`]);
  assert.deepEqual([...chromeArgs(1, SERVE_HOST)].sort(), [...OFFLINE_ARGS].sort(), 'the switches of shared:compare --offline');
  const launched = (options) => launchBrowser({ launch: (settings) => settings }, '/chrome', options).args;
  assert.deepEqual(launched({ offline: true, origin: 'http://localhost:4100' }), chromeArgs(1, 'localhost'));
  assert.deepEqual(launched({ offline: false, origin: 'http://localhost:4100' }), CHROME_ARGS.filter((arg) => !arg.startsWith(RESOLVER_SWITCH)));
});

test('in a browser: offline a page opens no connection to another host, whatever it does; online it opens each', { skip: noBrowser }, async (t) => {
  let connections = 0;
  const outside = net.createServer((socket) => {
    connections += 1;
    socket.on('error', () => {});
    socket.destroy();
  });
  const port = await listenOn(t, outside, '::1');
  if (port === null) {
    t.skip('this machine has no address of its own but 127.0.0.1');
    return;
  }
  let html = '';
  const served = http.createServer((request, response) => {
    response.setHeader('content-type', 'text/html');
    response.end(request.url === '/' ? `<!doctype html><title>A page</title>${html}` : '');
  });
  const origin = `http://${SERVE_HOST}:${await listenOn(t, served, SERVE_HOST)}`;
  const puppeteer = await loadPuppeteer();
  for (const offline of [true, false]) {
    const browser = await launchBrowser(puppeteer, requireChrome(), { offline, origin });
    try {
      for (const [way, body] of Object.entries(WAYS)) {
        connections = 0;
        html = body(`[::1]:${port}`);
        const tab = await browser.newPage();
        if (offline) await refuseOutside(tab, origin, {});
        await tab.goto(`${origin}/`, { waitUntil: 'domcontentloaded' });
        const isReached = await waitFor(() => connections > 0, offline ? WATCH_MS : WAIT_MS);
        await tab.close();
        assert.equal(isReached, !offline, `${way}, ${offline ? 'offline' : 'online'}: ${connections} connections`);
      }
    } finally {
      await stopBrowser(browser);
    }
  }
});
