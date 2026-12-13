import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { FoundationController } from '../src/core/foundation-controller.mjs';
import { TaskCheckpointLedger } from '../src/tasks/task-checkpoint.mjs';
import { WorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';

const commit = 'a'.repeat(40);
const ref = s => ({ id: s.id, revision: s.revision, checksum: s.checksum });
function store() {
  const map = new Map();
  let fail = false;
  return { rejectNextWrite() { fail = true; },
    async get(id) { return structuredClone(map.get(id) ?? null); },
    async compareAndSet(id, expected, next) {
      if (fail) { fail = false; return false; }
      if ((map.get(id)?.revision ?? null) !== expected) return false;
      map.set(id, structuredClone(next)); return true;
    } };
}
async function setup() {
  const taskStorage = store(), workspaceStorage = store(), exits = [];
  let starts = 0;
  const app = new FoundationController({ taskStorage, workspaceStorage, workerFactory() {
    const thread = new Worker(new URL('../scripts/fixtures/static-worker-node-bridge.mjs', import.meta.url));
    starts++;
    exits.push(new Promise(resolve => thread.once('exit', resolve)));
    const adapter = { postMessage: v => thread.postMessage(v), terminate() { void thread.terminate(); } };
    thread.on('message', data => adapter.onmessage?.({ data }));
    thread.on('error', error => adapter.onerror?.(error));
    thread.on('messageerror', error => adapter.onmessageerror?.(error));
    return adapter;
  } });
  const snapshot = await app.createWorkspace('project-001', { 'main.js': 'export const x = 1;', 'config.json': '{}' });
  await app.createTask({ id: 'task-001', title: 'Integrated fixture', baseCommit: commit });
  const { task } = await app.begin({ taskId: 'task-001', taskRevision: 0, workspace: ref(snapshot) });
  const args = { taskId: task.id, taskRevision: task.revision, runToken: task.runToken };
  const edit = { ...args, changes: { 'main.js': 'export const x = 2;' }, note: 'Saved', commit };
  return { app, taskStorage, workspaceStorage, task, args, edit, exits, starts: () => starts };
}
test('integrated save, checkpoint, approval and actual worker validation', async () => {
  const c = await setup();
  const saved = await c.app.saveAndCheckpoint(c.edit);
  assert.equal(saved.status, 'saved-and-checkpointed');
  assert.equal(saved.snapshot.revision, 1);
  assert.equal((await c.app.inspect(c.task.id)).status, 'matched');
  const job = await c.app.prepareValidation({ ...c.args, taskRevision: saved.task.revision });
  assert.equal(c.starts(), 0);
  const result = await c.app.approveValidation({ id: job.id, approvalHash: job.review.approvalHash });
  await Promise.all(c.exits);
  assert.equal(result.status, 'passed');
  assert.equal(result.result.result.evidence.trust, 'unverified-runner-claim');
  assert.equal(c.starts(), 1);
  assert.equal((await c.app.inspect(c.task.id)).task.status, 'running');
});
test('failed task checkpoint preserves saved workspace and blocks stale validation', async () => {
  const c = await setup();
  c.taskStorage.rejectNextWrite();
  const saved = await c.app.saveAndCheckpoint(c.edit);
  assert.equal(saved.status, 'saved-checkpoint-unconfirmed');
  assert.equal(saved.snapshot.files['main.js'], 'export const x = 2;');
  assert.deepEqual(await new WorkspaceSnapshots(c.workspaceStorage).read('project-001'), saved.snapshot);
  assert.equal((await c.app.inspect(c.task.id)).status, 'diverged');
  await assert.rejects(c.app.prepareValidation(c.args), /diverged/);
  assert.equal(c.starts(), 0);
});
test('explicit pause, reconciliation approval and resume after partial save', async () => {
  const c = await setup();
  c.taskStorage.rejectNextWrite();
  await c.app.saveAndCheckpoint(c.edit);
  const paused = await c.app.pause(c.args);
  await assert.rejects(c.app.resume({ taskId: c.task.id, taskRevision: paused.revision }), /conflict/);
  const review = await c.app.reviewReconciliation({ taskId: c.task.id, taskRevision: paused.revision });
  await assert.rejects(c.app.approveReconciliation({ taskId: c.task.id, taskRevision: paused.revision, reviewHash: '0'.repeat(64) }), /mismatch/);
  const approved = await c.app.approveReconciliation({ taskId: c.task.id, taskRevision: paused.revision, reviewHash: review.reviewHash });
  const resumed = await c.app.resume({ taskId: c.task.id, taskRevision: approved.revision });
  assert.equal(resumed.task.attempts, 2);
  assert.notEqual(resumed.task.runToken, c.task.runToken);
  assert.equal(resumed.snapshot.files['main.js'], 'export const x = 2;');
});
test('pending validation blocks facade save and pause until explicitly cancelled', async () => {
  const c = await setup();
  const job = await c.app.prepareValidation(c.args);
  await assert.rejects(c.app.saveAndCheckpoint(c.edit), /Cancel or finish/);
  await assert.rejects(c.app.pause(c.args), /Cancel or finish/);
  assert.equal(c.app.cancelValidation(job.id), true);
  assert.equal((await c.app.saveAndCheckpoint(c.edit)).status, 'saved-and-checkpointed');
  assert.equal(c.starts(), 0);
});
test('bad checkpoint metadata fails before saving', async () => {
  const c = await setup();
  await assert.rejects(c.app.saveAndCheckpoint({ ...c.edit, note: '' }), /metadata/);
  assert.equal((await new WorkspaceSnapshots(c.workspaceStorage).read('project-001')).revision, 0);
});
test('stale token and revision refuse edits without changing workspace', async () => {
  const c = await setup();
  await assert.rejects(c.app.saveAndCheckpoint({ ...c.edit, runToken: 'wrong' }), /stale/i);
  await assert.rejects(c.app.saveAndCheckpoint({ ...c.edit, taskRevision: 0 }), /stale/i);
  assert.equal((await new WorkspaceSnapshots(c.workspaceStorage).read('project-001')).revision, 0);
});
test('concurrent facade saves do not silently overwrite the winning revision', async () => {
  const c = await setup();
  const results = await Promise.allSettled([c.app.saveAndCheckpoint(c.edit), c.app.saveAndCheckpoint({ ...c.edit, changes: { 'main.js': 'export const x = 3;' } })]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  const winner = results.find(r => r.status === 'fulfilled').value;
  assert.equal(winner.status, 'saved-and-checkpointed');
  assert.deepEqual(await new WorkspaceSnapshots(c.workspaceStorage).read('project-001'), winner.snapshot);
});
test('recreating the facade preserves saved metadata but not validation approvals', async () => {
  const c = await setup();
  const job = await c.app.prepareValidation(c.args);
  const reopened = new FoundationController({ taskStorage: c.taskStorage, workspaceStorage: c.workspaceStorage });
  assert.equal((await reopened.inspect(c.task.id)).status, 'matched');
  assert.equal(reopened.validationJobs().length, 0);
  assert.throws(() => reopened.approveValidation({ id: job.id, approvalHash: job.review.approvalHash }), /Invalid queue approval/);
  assert.deepEqual(await new TaskCheckpointLedger(c.taskStorage).get(c.task.id), c.task);
  c.app.cancelValidation(job.id);
});
