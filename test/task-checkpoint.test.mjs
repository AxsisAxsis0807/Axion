import test from 'node:test';
import assert from 'node:assert/strict';
import { TaskCheckpointLedger } from '../src/tasks/task-checkpoint.mjs';
import { openTaskStorage } from '../src/tasks/indexeddb-task-storage.mjs';

const baseCommit = 'a'.repeat(40), commit = 'b'.repeat(40);
const id = 'task-001';
function storage() {
  const records = new Map();
  return {
    async get(key) { return structuredClone(records.get(key) ?? null); },
    async compareAndSet(key, expected, next) {
      if ((records.get(key)?.revision ?? null) !== expected) return false;
      records.set(key, structuredClone(next)); return true;
    },
  };
}
async function setup(maxAttempts = 3) {
  const store = storage(), ledger = new TaskCheckpointLedger(store);
  const queued = await ledger.create({ id, title: 'Game test', baseCommit, maxAttempts });
  return { store, ledger, queued };
}
test('create stores immutable initial metadata and rejects duplicates', async () => {
  const { ledger, queued } = await setup();
  assert.equal(queued.status, 'queued');
  queued.title = 'tampered';
  assert.equal((await ledger.get(id)).title, 'Game test');
  await assert.rejects(ledger.create({ id, title: 'duplicate', baseCommit }), /exists/);
});
test('invalid source commit, id and retry budget cannot create a task', async () => {
  const ledger = new TaskCheckpointLedger(storage());
  for (const overrides of [{ id: '../bad' }, { baseCommit: 'abc' }, { maxAttempts: 0 }, { maxAttempts: 6 }]) {
    await assert.rejects(ledger.create({ id, title: 'Test', baseCommit, ...overrides }));
  }
  assert.equal(await ledger.get(id), null);
});
test('start then checkpoint persists across ledger instances', async () => {
  const { store, ledger } = await setup();
  const running = await ledger.start(id, 0);
  const saved = await ledger.checkpoint(id, 1, running.runToken, { note: 'Tests prepared', commit });
  assert.equal(saved.revision, 2);
  assert.deepEqual(await new TaskCheckpointLedger(store).get(id), saved);
});
test('concurrent start attempts grant only one run', async () => {
  const { ledger, store } = await setup();
  const results = await Promise.allSettled([ledger.start(id, 0), new TaskCheckpointLedger(store).start(id, 0)]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal((await ledger.get(id)).attempts, 1);
});
test('stale revision cannot overwrite checkpoint', async () => {
  const { ledger } = await setup();
  const run = await ledger.start(id, 0);
  const saved = await ledger.checkpoint(id, 1, run.runToken, { note: 'First', commit });
  await assert.rejects(ledger.checkpoint(id, 1, run.runToken, { note: 'Stale', commit }), /conflict/);
  assert.deepEqual(await ledger.get(id), saved);
});
test('invalid checkpoint and wrong token do not mutate storage', async () => {
  const { ledger } = await setup();
  const run = await ledger.start(id, 0);
  await assert.rejects(ledger.checkpoint(id, 1, 'wrong', { note: 'Test', commit }), /Stale/);
  await assert.rejects(ledger.checkpoint(id, 1, run.runToken, { note: 'Test', commit: 'abc' }), /commit/);
  assert.deepEqual(await ledger.get(id), run);
});
test('explicit interruption recovery preserves checkpoint and invalidates old token', async () => {
  const { ledger, store } = await setup();
  const run = await ledger.start(id, 0);
  const saved = await ledger.checkpoint(id, 1, run.runToken, { note: 'Safe point', commit });
  const restored = new TaskCheckpointLedger(store);
  assert.equal((await restored.get(id)).status, 'running');
  const paused = await restored.recoverInterrupted(id, 2, 'Operator reconciled previous run');
  assert.deepEqual(paused.checkpoint, saved.checkpoint);
  const resumed = await restored.start(id, 3);
  assert.notEqual(resumed.runToken, run.runToken);
  await assert.rejects(restored.complete(id, 4, run.runToken), /Stale/);
  assert.equal((await restored.complete(id, 4, resumed.runToken)).status, 'completed');
});
test('pause and failure consume a bounded attempt budget', async () => {
  const { ledger } = await setup(2);
  const first = await ledger.start(id, 0);
  await ledger.pause(id, 1, first.runToken);
  const second = await ledger.start(id, 2);
  await ledger.fail(id, 3, second.runToken, 'Test failure');
  await assert.rejects(ledger.start(id, 4), /budget/);
  assert.equal((await ledger.get(id)).attempts, 2);
});
test('terminal tasks cannot be restarted or modified', async () => {
  const { ledger } = await setup();
  const run = await ledger.start(id, 0);
  await ledger.complete(id, 1, run.runToken);
  await assert.rejects(ledger.start(id, 2), /terminal/);
  await assert.rejects(ledger.cancel(id, 2, 'cancel'), /terminal/);
});
test('cancellation is explicit and cannot pretend to stop a worker', async () => {
  const { ledger } = await setup();
  const run = await ledger.start(id, 0);
  await assert.rejects(ledger.cancel(id, 1, 'cancel'), /running/);
  await ledger.pause(id, 1, run.runToken);
  assert.equal((await ledger.cancel(id, 2, 'cancel')).status, 'cancelled');
});
test('storage errors surface without claiming a successful checkpoint', async () => {
  const { store, ledger } = await setup();
  const run = await ledger.start(id, 0);
  store.compareAndSet = async () => { throw new Error('Quota exceeded'); };
  await assert.rejects(ledger.checkpoint(id, 1, run.runToken, { note: 'Save', commit }), /Quota/);
  assert.deepEqual(await ledger.get(id), run);
});
test('missing IndexedDB is an explicit failure, not an in-memory fallback', async () => {
  await assert.rejects(openTaskStorage({ indexedDB: null }), /unavailable/);
});
