/**
 * scripts/__tests__/proofScale.test.mjs: the display scale of `shared:print-proof -- --scale <n>`: the switches Chrome
 * starts with, what the check on a blank page concludes, and, in a real Chrome, that the scale read back is the one it
 * was started at, and that a run stops before its first print when the switch did not reach Chrome.
 *
 * The switch is lost here by a stand-in for Chrome: a script that leaves it out and starts the real one, named the way
 * anyone can name a Chrome (DOCUSAURUS_SHARED_CHROME). The proof itself has no way to go round its check.
 *
 * HOW TO CHANGE IT
 *   The tests named "in a browser" are skipped, and say so, without puppeteer-core in the cache or without Chrome; the
 *   one that starts the whole command also when the disk is under the proof's own floor. Everything a test starts is
 *   stopped in its own `finally` or with its child, and the folders are removed after it.
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadPuppeteer, requireChrome, stopBrowser } from '../lib/compareBrowser.mjs';
import { CHROME_ARGS, CHROME_ENV, SERVE_HOST, SWEEP_LOCK_ENV } from '../lib/compareSettings.mjs';
import { EXIT, ScriptError } from '../lib/exitCodes.mjs';
import { chromeArgs, launchBrowser, layoutScale } from '../lib/print/proofBrowser.mjs';
import { scaleProblem } from '../lib/print/proofJudge.mjs';
import { checkDisk } from '../lib/print/proofSafety.mjs';
import { LINES_FILE, SCALES } from '../lib/print/proofSettings.mjs';
import { checkScale } from '../print-proof.mjs';
import { runScriptAsync, whyNoBrowser, writeFiles } from './fixture.mjs';

const PRINT_PROOF = fileURLToPath(new URL('../print-proof.mjs', import.meta.url));

const noBrowser = await whyNoBrowser();

/** Why the whole command cannot run here, or false: the proof prints nothing on a disk under its floor. */
function whyNoRun() {
  if (noBrowser) return noBrowser;
  try {
    checkDisk(os.tmpdir());
    return false;
  } catch (error) {
    return error.message;
  }
}

/** A temp folder, gone when the test ends. */
function folderFor(t) {
  const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'shared-proof-scale-')));
  t.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  return folder;
}

/** A script that starts the real Chrome without the switch for its display scale, and with `more` in its place. */
function chromeWithoutScale(t, more = []) {
  const file = path.join(folderFor(t), 'chrome.sh');
  const lines = [
    '#!/bin/bash', 'kept=()', 'for arg in "$@"; do', '  case "$arg" in --force-device-scale-factor=*) ;; *) kept+=("$arg") ;; esac', 'done',
    `exec ${JSON.stringify(requireChrome())} "\${kept[@]}" ${more.join(' ')}`,
  ];
  fs.writeFileSync(file, `${lines.join('\n')}\n`, { mode: 0o755 });
  return file;
}

/** What `use` makes of a Chrome started at `scale`, stopped whatever happens. */
async function withChrome(executablePath, scale, use) {
  const browser = await launchBrowser(await loadPuppeteer(), executablePath, { scale });
  try {
    return await use(browser);
  } finally {
    await stopBrowser(browser);
  }
}

test('chromeArgs: at a scale of 1 the switches are the proof\'s own and no more; any other scale adds one switch', () => {
  const own = CHROME_ARGS.filter((arg) => !arg.startsWith('--host-resolver-rules='));
  assert.deepEqual(chromeArgs(), own);
  assert.deepEqual(chromeArgs(1), own);
  for (const scale of SCALES.filter((one) => one !== 1)) {
    assert.deepEqual(chromeArgs(scale), [...own, `--force-device-scale-factor=${scale}`]);
  }
});

test('scaleProblem: the scale read must be the one asked for, and anything else is said in both numbers', () => {
  assert.equal(scaleProblem(1, 1), null);
  assert.equal(scaleProblem(2, 1 / 0.5), null);
  assert.equal(scaleProblem(1.5, 1 / 0.666667), null, 'as a used width of six digits gives it');
  assert.equal(scaleProblem(2, 1), 'Chrome lays pages out at a display scale of 1, and this run is for a scale of 2');
  assert.equal(scaleProblem(1, 2), 'Chrome lays pages out at a display scale of 2, and this run is for a scale of 1');
  assert.equal(scaleProblem(2, 1 / 0.666667), 'Chrome lays pages out at a display scale of 1.5, and this run is for a scale of 2');
  for (const unread of [Number.NaN, Number.POSITIVE_INFINITY, undefined]) {
    assert.match(scaleProblem(2, unread), /^Chrome lays pages out at a display scale that cannot be read, and this run is for a scale of 2$/);
  }
  for (const [asked, read] of SCALES.flatMap((one) => SCALES.map((other) => [one, other]))) {
    assert.equal(scaleProblem(asked, read) === null, asked === read, `${read} read, ${asked} asked for`);
  }
});

test('checkScale: a blank page that cannot be read stops the run too, with the reason', async () => {
  const broken = { createBrowserContext: () => Promise.reject(new Error('the tab is gone')) };
  await assert.rejects(checkScale(broken, 1), (error) => error instanceof ScriptError && error.code === EXIT.REFUSED &&
    error.message === 'The display scale of Chrome could not be read: the tab is gone. Nothing was printed.');
});

test('in a browser: the scale read back from a blank page is the one Chrome was started at', { skip: noBrowser }, async () => {
  for (const scale of SCALES) {
    const read = await withChrome(requireChrome(), scale, layoutScale);
    assert.equal(scaleProblem(scale, read), null, `started at ${scale}, read ${read}`);
  }
});

test('in a browser: a Chrome that never got the switch, or that was given another, does not pass the check', { skip: noBrowser }, async (t) => {
  const refusal = (words) => (error) => error instanceof ScriptError && error.code === EXIT.REFUSED && error.message.startsWith(`${words} (--scale). Nothing was printed.`);
  await withChrome(chromeWithoutScale(t), 2, async (browser) => {
    await assert.rejects(checkScale(browser, 2), refusal('Chrome lays pages out at a display scale of 1, and this run is for a scale of 2'));
    await checkScale(browser, 1);
  });
  await withChrome(chromeWithoutScale(t, ['--force-device-scale-factor=2']), 1, async (browser) => {
    await assert.rejects(checkScale(browser, 1), refusal('Chrome lays pages out at a display scale of 2, and this run is for a scale of 1'));
  });
});

test('in a browser: a run whose Chrome lost the switch stops before its first print, with exit 4 and a plain message', { skip: whyNoRun() }, async (t) => {
  const root = folderFor(t);
  writeFiles(root, { 'package.json': '{"name":"fixture"}\n' });
  execFileSync('git', ['init', '-q'], { cwd: root });
  const asked = [];
  const server = http.createServer((request, response) => {
    asked.push(request.url);
    response.end('<!doctype html><title>A page</title>');
  });
  await new Promise((resolve) => { server.listen(0, SERVE_HOST, resolve); });
  t.after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }));
  const env = { ...process.env, [CHROME_ENV]: chromeWithoutScale(t), [SWEEP_LOCK_ENV]: path.join(folderFor(t), 'sweep') };
  delete env.NODE_TEST_CONTEXT;
  const args = ['--scale', '2', '--url', `http://${SERVE_HOST}:${server.address().port}`, '--pages', '/docs/a', '--out', path.join(root, 'out')];
  const { status, stdout, stderr } = await runScriptAsync(PRINT_PROOF, root, args, env);
  assert.equal(status, EXIT.REFUSED, stderr);
  assert.match(stderr, /Chrome lays pages out at a display scale of 1, and this run is for a scale of 2 \(--scale\)\. Nothing was printed\./);
  assert.equal(stdout, '', 'no print was made');
  assert.equal(fs.existsSync(path.join(root, 'out', LINES_FILE)), false);
  assert.deepEqual(asked, ['/'], 'the server was asked whether it answers, and no page was loaded');
});
