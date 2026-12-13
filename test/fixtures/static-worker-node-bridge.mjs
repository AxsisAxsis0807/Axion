// Exercise the production worker module in a real Node worker thread.
import { parentPort } from 'node:worker_threads';
globalThis.self = { postMessage: value => parentPort.postMessage(value) };
await import('../../src/execution/static-worker.mjs');
parentPort.on('message', data => self.onmessage({ data }));
