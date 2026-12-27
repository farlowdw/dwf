/**
 * scripts/lib/print/proofSafety.mjs: what keeps a long proof run from hurting the machine or hanging unseen. A
 * time limit around every step (withLimit), a watch that stops the run when no step has finished for STALL_MS
 * (makeWatch), the disk floor checked before the run and between prints (checkDisk), and the list of things to
 * stop on every way out, a signal included (makeStops, stopOnSignals).
 *
 * HOW TO CHANGE IT
 *   The limits and the floor: proofSettings.mjs. Something new that a run starts and must stop gets
 *   `stops.add(() => ...)` where it starts, never a stop of its own elsewhere.
 */

import fs from 'node:fs';
import path from 'node:path';
import { EXIT, STOP_SIGNALS, ScriptError } from '../exitCodes.mjs';
import { BYTES_PER_GIB, MIN_FREE_GIB } from './proofSettings.mjs';

/** A step of one print that failed or ran over its limit: the print is reported failed at that step. */
export class StepError extends Error {
  constructor(step, message) {
    super(message);
    this.name = 'StepError';
    this.step = step;
  }
}

/** Resolves as `promise` does, or rejects with a StepError once `ms` have passed. */
export function withLimit(promise, ms, step) {
  let timer;
  const late = new Promise((resolve, reject) => {
    timer = setTimeout(() => reject(new StepError(step, `${step} ran over its limit of ${Math.round(ms / 1000)} s`)), ms);
  });
  return Promise.race([promise, late]).finally(() => clearTimeout(timer));
}

/** The free space, in GiB, of the disk that holds `folder` (or the nearest folder above it that exists). */
export function freeGiB(folder) {
  let existing = path.resolve(folder);
  while (!fs.existsSync(existing)) existing = path.dirname(existing);
  const stats = fs.statfsSync(existing);
  return (stats.bavail * stats.bsize) / BYTES_PER_GIB;
}

/** Refuses, before anything is written, when the disk holding `folder` has less free than the floor. */
export function checkDisk(folder, read = freeGiB) {
  const free = read(folder);
  if (free < MIN_FREE_GIB) {
    throw new ScriptError(`The disk holding ${folder} has ${free.toFixed(1)} GiB free, under the floor of ${MIN_FREE_GIB} GiB. Nothing more was printed.`, EXIT.REFUSED);
  }
  return free;
}

/**
 * A watch on the run: `beat(what)` says a step finished; when none has for `stallMs`, `onStall(what)` is called
 * with the last thing that finished. Its timer never keeps the process alive on its own.
 */
export function makeWatch({ stallMs, onStall, checkMs = Math.min(stallMs, 10_000) }) {
  let last = Date.now();
  let doing = 'starting';
  const timer = setInterval(() => {
    if (Date.now() - last > stallMs) {
      clearInterval(timer);
      onStall(doing);
    }
  }, checkMs);
  timer.unref();
  return {
    beat(what) {
      last = Date.now();
      doing = what;
    },
    stop: () => clearInterval(timer),
  };
}

/**
 * Steps to run on the way out, newest first, each once, whether the run ended, failed or was stopped. `name` is
 * the command a failed step is printed under.
 */
export function makeStops(name = 'print-proof') {
  const steps = [];
  let running = null;
  const runAll = async () => {
    while (steps.length > 0) {
      const step = steps.pop();
      try {
        await step();
      } catch (error) {
        console.error(`${name}: stopping: ${error.message}`);
      }
    }
  };
  return {
    add: (step) => steps.push(step),
    run: () => {
      running ??= runAll();
      return running;
    },
  };
}

/** A signal runs the stops, then leaves with the signal's code. Returns the function that stops listening. */
export function stopOnSignals(stops, onSignal) {
  const handlers = Object.entries(STOP_SIGNALS).map(([signal, code]) => {
    const handler = async () => {
      onSignal(signal);
      await stops.run();
      process.exit(code);
    };
    process.once(signal, handler);
    return [signal, handler];
  });
  return () => handlers.forEach(([signal, handler]) => process.off(signal, handler));
}
