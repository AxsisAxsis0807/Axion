// Synthetic non-returning trusted test fixture; no generated source is evaluated.
import { parentPort } from 'node:worker_threads';
parentPort.on('message', () => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0); });
