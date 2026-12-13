import test from 'node:test';
import assert from 'node:assert/strict';
import { TaskCheckpointLedger } from '../src/tasks/task-checkpoint.mjs';
import { WorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';
import { TaskWorkspaceController } from '../src/tasks/task-workspace-controller.mjs';

const baseCommit = 'a'.repeat(40);
const taskId = 'task-001', workspaceId = 'project-001';
function store() {
  const records = new Map();
  return {
    records,
    async get(id) { return structuredClone(records.get(id) ?? null); },
    async compareAndSet(id, expected, next) {
      if ((records.get(id)?.revision ?? null) !== expected) return false;
      records.set(id, structuredClone(next));
      return true;
    },
  };
}
function ref(s) { return { id: s.id, revision: s.revision, checksum: s.checksum }; }
async function setup() {
  const taskStore = store(), workspaceStore = store();
  const ledger = new TaskCheckpointLedger(taskStore);
  const workspaces = new WorkspaceSnapshots(workspaceStore);
  const controller = new TaskWorkspaceController({ ledger, workspaces });
  await ledger.create({ id: taskId, title: 'Game task', baseCommit });
  const initial = await workspaces.create(workspaceId, { 'src/main.js': 'original' });
  const begin = () => controller.begin({ taskId, taskRevision: 0, workspace: ref(initial) });
  return { ledger, workspaces, controller, initial, begin, taskStore, workspaceStore };
}
test('first start persists exact workspace binding and detached verified snapshot', async () => {
  const { begin, initial, ledger, controller } = await setup();
  const started = await begin();
  assert.equal(started.task.status, 'running');
  assert.deepEqual(started.task.checkpoint.workspace, ref(initial));
  assert.equal(started.task.checkpoint.commit, baseCommit);
  assert.deepEqual(await ledger.get(taskId), started.task);
  started.snapshot.files['src/main.js'] = 'tampered';
  assert.equal((await controller.inspect(taskId)).status, 'matched');
});
test('stale workspace or wrong checksum cannot start a task', async () => {
  const { controller, initial, ledger, workspaces, begin } = await setup();
  await assert.rejects(controller.begin({ taskId, taskRevision: 0, workspace: { ...ref(initial), checksum: 'b'.repeat(64) } }), /conflict/);
  await workspaces.edit(workspaceId, 0, { 'src/main.js': 'new' });
  await assert.rejects(begin(), /conflict/);
  assert.equal((await ledger.get(taskId)).status, 'queued');
});
test('concurrent first starts permit only one task CAS', async () => {
  const { begin, ledger } = await setup();
  const results = await Promise.allSettled([begin(), begin()]);
  assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
  assert.equal((await ledger.get(taskId)).attempts, 1);
});
test('saved edit can be checkpointed and inspected', async () => {
  const { begin, workspaces, controller, ledger } = await setup();
  const { task } = await begin();
  const saved = await workspaces.edit(workspaceId, 0, { 'src/main.js': 'changed' });
  assert.equal((await controller.inspect(taskId)).status, 'diverged');
  const result = await controller.record({ taskId, taskRevision: task.revision, runToken: task.runToken, workspace: ref(saved), note: 'Saved edit', commit: baseCommit });
  assert.deepEqual(result.task.checkpoint.workspace, ref(saved));
  assert.equal((await controller.inspect(taskId)).status, 'matched');
  assert.deepEqual(await ledger.get(taskId), result.task);
});
test('wrong token and cross-project checkpoint cannot change binding', async () => {
  const { begin, workspaces, controller, initial, ledger } = await setup();
  const { task } = await begin();
  const other = await workspaces.create('project-002', {});
  const args = { taskId, taskRevision: task.revision, runToken: task.runToken, note: 'Test', commit: baseCommit };
  await assert.rejects(controller.record({ ...args, runToken: 'wrong', workspace: ref(initial) }), /Stale/);
  await assert.rejects(controller.record({ ...args, workspace: ref(other) }), /binding/);
  assert.deepEqual(await ledger.get(taskId), task);
});
test('low-level task checkpoint cannot erase or change an established workspace binding', async () => {
  const { begin, ledger, initial } = await setup();
  const { task } = await begin();
  const value = { note: 'Test', commit: baseCommit };
  await assert.rejects(ledger.checkpoint(taskId, task.revision, task.runToken, value), /binding/);
  await assert.rejects(ledger.checkpoint(taskId, task.revision, task.runToken, { ...value, workspace: { ...ref(initial), id: 'project-002' } }), /binding/);
  await assert.rejects(ledger.checkpoint(taskId, task.revision, task.runToken, { ...value, workspace: { ...ref(initial), checksum: 'c'.repeat(64) } }), /binding/);
  assert.deepEqual(await ledger.get(taskId), task);
});
test('checkpoint CAS failure preserves independently saved workspace', async () => {
  const { begin, controller, workspaces, taskStore, ledger } = await setup();
  const { task } = await begin();
  const saved = await workspaces.edit(workspaceId, 0, { 'src/main.js': 'new' });
  taskStore.compareAndSet = async () => false;
  await assert.rejects(controller.record({ taskId, taskRevision: task.revision, runToken: task.runToken, workspace: ref(saved), note: 'Save', commit: baseCommit }), /conflict/);
  assert.deepEqual(await workspaces.read(workspaceId), saved);
  assert.deepEqual(await ledger.get(taskId), task);
  assert.equal((await controller.inspect(taskId)).status, 'diverged');
});
test('interrupted task can resume after explicit recovery and exact matching', async () => {
  const { begin, ledger, controller, initial } = await setup();
  const { task } = await begin();
  await assert.rejects(controller.resume({ taskId, taskRevision: task.revision }), /not resumable/);
  const paused = await ledger.recoverInterrupted(taskId, task.revision, 'Worker reconciled');
  const result = await controller.resume({ taskId, taskRevision: paused.revision });
  assert.equal(result.task.attempts, 2);
  assert.notEqual(result.task.runToken, task.runToken);
  assert.deepEqual(ref(result.snapshot), ref(initial));
});
test('resume refuses a newer workspace until explicit reconciliation', async () => {
  const { begin, ledger, controller, workspaces } = await setup();
  const { task } = await begin();
  const paused = await ledger.pause(taskId, task.revision, task.runToken);
  await workspaces.edit(workspaceId, 0, { 'src/main.js': 'newer' });
  await assert.rejects(controller.resume({ taskId, taskRevision: paused.revision }), /conflict/);
  assert.deepEqual(await ledger.get(taskId), paused);
});
test('missing workspace, unbound task and missing task are distinguished', async () => {
  const { controller, begin, workspaceStore } = await setup();
  assert.equal((await controller.inspect('task-002')).status, 'missing-task');
  assert.equal((await controller.inspect(taskId)).status, 'unbound');
  await begin();
  workspaceStore.records.delete(workspaceId);
  assert.equal((await controller.inspect(taskId)).status, 'missing-workspace');
});
test('corrupt workspace fails closed during inspection and resume', async () => {
  const { begin, ledger, controller, workspaceStore } = await setup();
  const { task } = await begin();
  const paused = await ledger.pause(taskId, task.revision, task.runToken);
  workspaceStore.records.get(workspaceId).current.files['src/main.js'] = 'corrupt';
  await assert.rejects(controller.inspect(taskId), /checksum/);
  await assert.rejects(controller.resume({ taskId, taskRevision: paused.revision }), /checksum/);
  assert.deepEqual(await ledger.get(taskId), paused);
});
test('legacy unbound tasks remain readable but cannot resume through coordinator', async () => {
  const { ledger, controller } = await setup();
  const run = await ledger.start(taskId, 0);
  const saved = await ledger.checkpoint(taskId, run.revision, run.runToken, { note: 'Legacy', commit: baseCommit });
  const paused = await ledger.pause(taskId, saved.revision, run.runToken);
  assert.equal((await controller.inspect(taskId)).status, 'unbound');
  await assert.rejects(controller.resume({ taskId, taskRevision: paused.revision }), /reference/);
});

async function diverged() {
  const ctx = await setup();
  const { task } = await ctx.begin();
  const paused = await ctx.ledger.pause(taskId, task.revision, task.runToken);
  const saved = await ctx.workspaces.edit(workspaceId, 0, { 'src/main.js': 'new', 'src/extra.js': '' });
  const args = { taskId, taskRevision: paused.revision };
  return { ...ctx, paused, saved, args };
}
test('reconciliation review includes exact changes and does not modify either store', async () => {
  const { controller, ledger, workspaces, paused, initial, saved, args } = await diverged();
  const review = await controller.reviewReconciliation(args);
  assert.deepEqual(review.from, ref(initial));
  assert.deepEqual(review.to, ref(saved));
  assert.deepEqual(review.changes, [{ path: 'src/extra.js', before: null, after: '' }, { path: 'src/main.js', before: 'original', after: 'new' }]);
  assert.match(review.reviewHash, /^[a-f0-9]{64}$/);
  assert.deepEqual(await ledger.get(taskId), paused);
  assert.deepEqual(await workspaces.read(workspaceId), saved);
});
test('explicit approval changes only checkpoint binding, not files or run budget', async () => {
  const { controller, ledger, workspaces, paused, saved, args } = await diverged();
  const review = await controller.reviewReconciliation(args);
  const reconciled = await controller.approveReconciliation({ ...args, reviewHash: review.reviewHash });
  assert.equal(reconciled.status, 'paused');
  assert.equal(reconciled.runToken, null);
  assert.equal(reconciled.attempts, paused.attempts);
  assert.equal(reconciled.checkpoint.commit, paused.checkpoint.commit);
  assert.deepEqual(reconciled.checkpoint.workspace, ref(saved));
  assert.deepEqual(reconciled.lastReconciliation, { from: review.from, to: review.to, reviewHash: review.reviewHash, taskRevision: paused.revision });
  assert.deepEqual(await ledger.get(taskId), reconciled);
  assert.deepEqual(await workspaces.read(workspaceId), saved);
  const run = await controller.resume({ taskId, taskRevision: reconciled.revision });
  assert.equal(run.task.attempts, paused.attempts + 1);
  assert.deepEqual(ref(run.snapshot), ref(saved));
});
test('missing or incorrect approval leaves both stores unchanged', async () => {
  const { controller, ledger, workspaces, paused, saved, args } = await diverged();
  await assert.rejects(controller.approveReconciliation(args), /approval required/);
  await assert.rejects(controller.approveReconciliation({ ...args, reviewHash: 'f'.repeat(64) }), /approval mismatch/);
  assert.deepEqual(await ledger.get(taskId), paused);
  assert.deepEqual(await workspaces.read(workspaceId), saved);
});
test('review becomes unusable after further edits evict exact baseline', async () => {
  const { controller, ledger, workspaces, paused, args } = await diverged();
  const review = await controller.reviewReconciliation(args);
  const newer = await workspaces.edit(workspaceId, 1, { 'src/main.js': 'third' });
  await assert.rejects(controller.approveReconciliation({ ...args, reviewHash: review.reviewHash }), /baseline unavailable/);
  assert.deepEqual(await ledger.get(taskId), paused);
  assert.deepEqual(await workspaces.read(workspaceId), newer);
});
test('reconciliation approval cannot be replayed and concurrent approvals permit only one', async () => {
  const { controller, args } = await diverged();
  const { reviewHash } = await controller.reviewReconciliation(args);
  const approve = () => controller.approveReconciliation({ ...args, reviewHash });
  const results = await Promise.allSettled([approve(), approve()]);
  assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
  await assert.rejects(approve(), /revision conflict/);
});
test('running and unbound tasks cannot enter reconciliation', async () => {
  const { controller, begin, ledger } = await setup();
  await assert.rejects(controller.reviewReconciliation({ taskId, taskRevision: 0 }), /paused or failed/);
  const { task } = await begin();
  await assert.rejects(controller.reviewReconciliation({ taskId, taskRevision: task.revision }), /paused or failed/);
  await ledger.create({ id: 'task-002', title: 'Legacy', baseCommit });
  const run = await ledger.start('task-002', 0);
  const paused = await ledger.pause('task-002', run.revision, run.runToken);
  await assert.rejects(controller.reviewReconciliation({ taskId: 'task-002', taskRevision: paused.revision }), /reference required/);
});
test('low-level reconciliation rejects wrong baseline and other projects', async () => {
  const { ledger, paused, initial, saved } = await diverged();
  const reviewHash = 'a'.repeat(64);
  await assert.rejects(ledger.reconcileWorkspace(taskId, paused.revision, { from: ref(initial), to: { ...ref(saved), id: 'project-002' }, reviewHash }), /conflict/);
  await assert.rejects(ledger.reconcileWorkspace(taskId, paused.revision, { from: ref(saved), to: ref(saved), reviewHash }), /conflict/);
  assert.deepEqual(await ledger.get(taskId), paused);
});
test('storage failure leaves checkpoint and saved files intact', async () => {
  const { controller, ledger, workspaces, taskStore, paused, saved, args } = await diverged();
  const { reviewHash } = await controller.reviewReconciliation(args);
  taskStore.compareAndSet = async () => { throw new Error('Quota exceeded'); };
  await assert.rejects(controller.approveReconciliation({ ...args, reviewHash }), /Quota/);
  assert.deepEqual(await ledger.get(taskId), paused);
  assert.deepEqual(await workspaces.read(workspaceId), saved);
});
test('failed task reconciliation does not reset exhausted attempt budget', async () => {
  const { ledger, controller, workspaces } = await setup();
  await ledger.create({ id: 'task-002', title: 'One attempt', baseCommit, maxAttempts: 1 });
  const snapshot = await workspaces.read(workspaceId);
  const { task } = await controller.begin({ taskId: 'task-002', taskRevision: 0, workspace: ref(snapshot) });
  const failed = await ledger.fail(task.id, task.revision, task.runToken, 'test failed');
  await workspaces.edit(workspaceId, 0, { 'src/main.js': 'new' });
  const args = { taskId: task.id, taskRevision: failed.revision };
  const { reviewHash } = await controller.reviewReconciliation(args);
  const reconciled = await controller.approveReconciliation({ ...args, reviewHash });
  assert.equal(reconciled.status, 'failed');
  await assert.rejects(controller.resume({ taskId: task.id, taskRevision: reconciled.revision }), /budget/);
});
