import test from 'node:test';
import assert from 'node:assert/strict';
import { TaskCheckpointLedger } from '../src/tasks/task-checkpoint.mjs';
import { WorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';
import { TaskWorkspaceController } from '../src/tasks/task-workspace-controller.mjs';
import { ExecutionContract } from '../src/execution/execution-contract.mjs';
import { ProjectValidationQueue } from '../src/execution/project-validation-queue.mjs';
import { STATIC_CHECK_IDS } from '../src/execution/static-rules.mjs';

function store() {
  const map = new Map();
  return { async get(id) { return structuredClone(map.get(id) ?? null); },
    async compareAndSet(id, expected, next) {
      if ((map.get(id)?.revision ?? null) !== expected) return false;
      map.set(id, structuredClone(next)); return true;
    } };
}
async function setup(concurrency = 2) {
  const ledger = new TaskCheckpointLedger(store()), workspaces = new WorkspaceSnapshots(store());
  const controller = new TaskWorkspaceController({ ledger, workspaces });
  const contract = new ExecutionContract({ ledger, workspaces });
  const workers = [];
  // Controlled test double for deterministic scheduling; real worker tests exist separately.
  const queue = new ProjectValidationQueue({ contract, concurrency, workerFactory() {
    const worker = { stopped: false, payload: null,
      postMessage(payload) { this.payload = payload; },
      terminate() { this.stopped = true; },
      finish(status = 'passed') {
        this.onmessage?.({ data: { requestHash: this.payload.requestHash,
          checks: STATIC_CHECK_IDS.map(id => ({ id, status })) } });
      } };
    workers.push(worker);
    return worker;
  } });
  async function make(n, workspaceId = 'project-' + n) {
    let snapshot = await workspaces.read(workspaceId);
    if (!snapshot) snapshot = await workspaces.create(workspaceId, { 'main.js': 'export const n = ' + n + ';' });
    const taskId = 'task-' + n;
    await ledger.create({ id: taskId, title: 'Queue fixture', baseCommit: 'a'.repeat(40) });
    const { task } = await controller.begin({ taskId, taskRevision: 0,
      workspace: { id: snapshot.id, revision: snapshot.revision, checksum: snapshot.checksum } });
    const request = await contract.prepare({ taskId, taskRevision: task.revision, runToken: task.runToken, suite: 'workspace-static', timeoutMs: 5000 });
    return { request, runToken: task.runToken };
  }
  const approve = job => queue.approve({ id: job.id, approvalHash: job.review.approvalHash });
  return { queue, workers, make, approve, workspaces };
}
async function until(predicate) {
  const deadline = performance.now() + 2000;
  while (!predicate()) {
    if (performance.now() >= deadline) throw new Error('Fixture deadline');
    await new Promise(resolve => setTimeout(resolve, 2));
  }
}
test('review never dispatches before explicit matching approval', async () => {
  const c = await setup();
  const job = await c.queue.prepare(await c.make(1));
  assert.equal(c.workers.length, 0);
  assert.equal(c.queue.list()[0].status, 'awaiting-approval');
  assert.throws(() => c.queue.approve({ id: job.id, approvalHash: 'wrong' }), /Invalid/);
  assert.equal(c.workers.length, 0);
  const done = c.approve(job);
  await until(() => c.workers.length === 1 && c.workers[0].payload);
  c.workers[0].finish();
  assert.equal((await done).status, 'passed');
  assert.equal(c.workers[0].stopped, true);
  assert.throws(() => c.approve(job), /Invalid/);
});
test('two projects run concurrently and third waits for a free slot', async () => {
  const c = await setup();
  const jobs = [];
  for (let n = 1; n <= 3; n++) jobs.push(await c.queue.prepare(await c.make(n)));
  const done = jobs.map(c.approve);
  await until(() => c.workers.length === 2 && c.workers.every(w => w.payload));
  assert.equal(c.queue.list().filter(j => j.status === 'running').length, 2);
  assert.equal(c.queue.list()[2].status, 'queued');
  c.workers[0].finish();
  assert.equal((await done[0]).status, 'passed');
  await until(() => c.workers.length === 3 && c.workers[2].payload);
  c.workers[1].finish('failed');
  c.workers[2].finish();
  assert.deepEqual((await Promise.all(done)).map(r => r.status), ['passed', 'failed', 'passed']);
});
test('same project cannot be reserved twice even during review preparation', async () => {
  const c = await setup();
  const a = await c.make(1), b = await c.make(2, 'project-1');
  const results = await Promise.allSettled([c.queue.prepare(a), c.queue.prepare(b)]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.match(String(results.find(r => r.status === 'rejected').reason), /reserved/);
  c.queue.cancel(results.find(r => r.status === 'fulfilled').value.id);
  assert.equal((await c.queue.prepare(a)).status, 'awaiting-approval');
});
test('queued cancellation never creates a worker and releases reservation', async () => {
  const c = await setup(1);
  const a = await c.queue.prepare(await c.make(1)), b = await c.queue.prepare(await c.make(2));
  const first = c.approve(a), second = c.approve(b);
  assert.equal(c.queue.cancel(b.id), true);
  assert.equal((await second).status, 'cancelled');
  await until(() => c.workers.length === 1 && c.workers[0].payload);
  c.workers[0].finish();
  await first;
  assert.equal(c.workers.length, 1);
  assert.equal(c.queue.forget(b.id), true);
});
test('active cancellation retains project reservation until dispatch settles', async () => {
  const c = await setup();
  const a = await c.queue.prepare(await c.make(1));
  const b = await c.make(2, 'project-1');
  const done = c.approve(a);
  await until(() => c.workers[0]?.payload);
  assert.equal(c.queue.cancel(a.id), true);
  assert.equal((await done).status, 'cancelled');
  assert.equal(c.workers[0].stopped, true);
  assert.equal((await c.queue.prepare(b)).status, 'awaiting-approval');
});
test('stale queued workspace fails closed without automatic retry', async () => {
  const c = await setup(1);
  const a = await c.queue.prepare(await c.make(1)), b = await c.queue.prepare(await c.make(2));
  const first = c.approve(a), second = c.approve(b);
  const rejected = assert.rejects(second, /new review required/);
  await c.workspaces.edit('project-2', 0, { 'main.js': 'new' });
  await until(() => c.workers[0]?.payload);
  c.workers[0].finish();
  await first;
  await rejected;
  assert.equal(c.workers.length, 1);
  assert.equal(c.queue.list()[1].status, 'error');
});
test('unknown environment releases reservation without fallback', async () => {
  const c = await setup();
  const args = await c.make(1);
  await assert.rejects(c.queue.prepare({ ...args, environmentId: 'github-actions' }), /unavailable/);
  assert.equal(c.workers.length, 0);
  assert.equal((await c.queue.prepare(args)).status, 'awaiting-approval');
});
test('queue views exclude approval hashes, run tokens and source', async () => {
  const c = await setup();
  const args = await c.make(1);
  const job = await c.queue.prepare(args);
  assert.deepEqual(Object.keys(c.queue.list()[0]).sort(), ['id', 'status', 'taskId', 'workspaceId']);
  assert.equal(c.queue.forget(job.id), false);
  c.queue.cancel(job.id);
  assert.equal(c.queue.forget(job.id), true);
  assert.equal(c.queue.list().length, 0);
});
test('queue capacity is bounded and terminal entries may be forgotten', async () => {
  const c = await setup();
  const args = await c.make(1);
  for (let i = 0; i < 24; i++) {
    const job = await c.queue.prepare(args);
    c.queue.cancel(job.id);
  }
  await assert.rejects(c.queue.prepare(args), /capacity/);
  c.queue.forget(c.queue.list()[0].id);
  assert.equal((await c.queue.prepare(args)).status, 'awaiting-approval');
});
