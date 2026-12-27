/**
 * scripts/lib/print/proofServe.mjs: where `shared:print-proof` loads its pages from, in one of three ways. A
 * build folder is served inside this process with the site's own serve-handler (compareServers.mjs), so the
 * server cannot outlive the run. A server the caller runs already (--url) is only checked to answer. An inject
 * harness (--inject) is started as a child, `node <script> --build <folder> --site <site> --port <n>`, with
 * `--offline` passed on, and stopped at the end like everything else the run starts.
 *
 * HOW TO CHANGE IT
 *   A harness that takes other arguments: harnessArgs. How long a server may take to answer: LIMITS_MS.load in
 *   proofSettings.mjs. How a build is served: compareServers.mjs, shared with shared:compare.
 */

import { spawn } from 'node:child_process';
import http from 'node:http';
import net from 'node:net';
import { BROWSER_STOP_TIMEOUT_MS, SERVE_HOST } from '../compareSettings.mjs';
import { loadServeHandler, serveBuild } from '../compareServers.mjs';
import { EXIT, ScriptError } from '../exitCodes.mjs';
import { LIMITS_MS } from './proofSettings.mjs';

const POLL_MS = 200;

/** How much of a harness's own output a failure quotes. */
const TAIL_CHARS = 600;

/** True once something answers HTTP at the origin, whatever the status. */
function answers(origin, ms = 2_000) {
  return new Promise((resolve) => {
    const request = http.get(`${origin}/`, (response) => {
      response.resume();
      resolve(true);
    });
    request.setTimeout(ms, () => request.destroy());
    request.on('error', () => resolve(false));
  });
}

/** The first port of `ports` free to listen on, or one the system picks. */
async function freePort(ports) {
  for (const port of ports ?? [0]) {
    const found = await new Promise((resolve) => {
      const probe = net.createServer();
      probe.once('error', () => resolve(null));
      probe.listen(port, SERVE_HOST, () => {
        const { port: taken } = probe.address();
        probe.close(() => resolve(taken));
      });
    });
    if (found !== null) return found;
  }
  throw new ScriptError(`No free port in ${ports[0]}-${ports.at(-1)}. Nothing was printed.`, EXIT.REFUSED);
}

/** The arguments an inject harness takes. */
export function harnessArgs({ script, folder, root, port, offline }) {
  return [script, '--build', folder, '--site', root, '--port', String(port), ...(offline ? ['--offline'] : [])];
}

/** Stops a child: TERM, then KILL when it has not gone in time, and lets go of its output. */
function stopChild(child) {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      for (const stream of child.stdio) stream?.destroy();
      resolve();
    };
    const timer = setTimeout(() => {
      child.kill('SIGKILL');
      done();
    }, BROWSER_STOP_TIMEOUT_MS);
    if (child.exitCode !== null || child.signalCode !== null) {
      done();
      return;
    }
    child.once('exit', done);
    child.kill('SIGTERM');
  });
}

/** Starts the harness and waits for it to answer, or fails with the end of what it printed. */
async function startHarness({ script, folder, root, ports, offline, stops }) {
  const port = await freePort(ports);
  const origin = `http://${SERVE_HOST}:${port}`;
  const child = spawn(process.execPath, harnessArgs({ script, folder, root, port, offline }), { stdio: ['ignore', 'pipe', 'pipe'] });
  stops.add(() => stopChild(child));
  let said = '';
  const keep = (chunk) => { said = (said + chunk).slice(-TAIL_CHARS); };
  child.stdout.on('data', keep);
  child.stderr.on('data', keep);
  const deadline = Date.now() + LIMITS_MS.load;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new ScriptError(`The inject harness ended with exit ${child.exitCode} before it served:\n${said}`, EXIT.REFUSED);
    if (await answers(origin)) return origin;
    await new Promise((resolve) => { setTimeout(resolve, POLL_MS); });
  }
  throw new ScriptError(`The inject harness did not answer at ${origin} within ${LIMITS_MS.load / 1000} s:\n${said}`, EXIT.REFUSED);
}

/** The origin the pages load from, starting what serves them; whatever it starts is in `stops`. */
export async function startSource({ source, root, ports, offline, stops }) {
  if (source.url !== undefined) {
    if (!(await answers(source.url))) throw new ScriptError(`Nothing answers at ${source.url}. Nothing was printed.`, EXIT.REFUSED);
    return source.url;
  }
  if (source.inject !== undefined) return startHarness({ script: source.inject, folder: source.folder, root, ports, offline, stops });
  const served = await serveBuild({ handler: loadServeHandler(root), folder: source.folder, ports });
  stops.add(served.stop);
  return served.origin;
}
