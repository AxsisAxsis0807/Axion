import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { TaskCheckpointLedger } from '../src/tasks/task-checkpoint.mjs';
import { WorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';
import { TaskWorkspaceController } from '../src/tasks/task-workspace-controller.mjs';
import { ExecutionContract } from '../src/execution/execution-contract.mjs';
import { ExecutionPermissionGate } from '../src/execution/execution-permission-gate.mjs';

function store() {
  const records = new Map();
  return {
    async get(id) { return structuredClone(records.get(id) ?? null); },
    async compareAndSet(id, expected, next) {
      if ((records.get(id)?.revision ?? null) !== expected) return false;
      records.set(id, structuredClone(next)); return true;
    },
  };
}
async function setup(suite = 'workspace-static') {
  const ledger = new TaskCheckpointLedger(store()), workspaces = new WorkspaceSnapshots(store());
  const controller = new TaskWorkspaceController({ ledger, workspaces });
  const contract = new ExecutionContract({ ledger, workspaces });
  await ledger.create({ id: 'task-001', title: 'Permission fixture', baseCommit: 'a'.repeat(40) });
  const snapshot = await workspaces.create('project-001', { 'main.js': 'throw new Error("never execute fixture");', 'config.json': '{}' });
  const { task } = await controller.begin({ taskId: 'task-001', taskRevision: 0,
    workspace: { id: snapshot.id, revision: snapshot.revision, checksum: snapshot.checksum } });
  const request = await contract.prepare({ taskId: task.id, taskRevision: task.revision, runToken: task.runToken, suite, timeoutMs: 5000 });
  const stats = { started: 0, stopped: 0, exits: [] };
  const gate = new ExecutionPermissionGate({ contract, workerFactory() {
    const thread = new Worker(new URL('../scripts/fixtures/static-worker-node-bridge.mjs', import.meta.url));
    stats.started++;
    stats.exits.push(new Promise(resolve => thread.once('exit', resolve)));
    const adapter = {
      postMessage: value => thread.postMessage(value),
      terminate() { stats.stopped++; void thread.terminate(); },
    };
    thread.on('message', data => adapter.onmessage?.({ data }));
    thread.on('error', error => adapter.onerror?.(error));
    thread.on('messageerror', error => adapter.onmessageerror?.(error));
    return adapter;
  } });
  const prepare = () => gate.prepareReview({ request, runToken: task.runToken });
  const run = review => gate.runApproved({ reviewId: review.reviewId, approvalHash: review.approvalHash, runToken: task.runToken });
  return { ledger, workspaces, task, request, gate, prepare, run, stats, snapshot, contract };
}
test('review is read-only, shows explicit denied permissions and excludes source and tokens', async () => {
  const c = await setup();
  const review = await c.prepare();
  assert.equal(review.permission.executeGeneratedCode, false);
  assert.equal(review.permission.network, false);
  assert.equal(review.permission.spending, false);
  assert.equal(review.permission.writeWorkspace, false);
  assert.equal(review.permission.externalExecution, false);
  assert.equal(review.permission.readWorkspaceText, true);
  assert.equal(review.workspace.checksum, c.snapshot.checksum);
  assert.ok(!JSON.stringify(review).includes(c.task.runToken));
  assert.ok(!JSON.stringify(review).includes('never execute fixture'));
  assert.equal(c.stats.started, 0);
});
test('approved review dispatches real fixed-rule worker and preserves task and files', async () => {
  const c = await setup();
  const review = await c.prepare();
  const result = await c.run(review);
  await Promise.all(c.stats.exits);
  assert.equal(result.result.evidence.outcome, 'passed');
  assert.equal(result.result.evidence.trust, 'unverified-runner-claim');
  assert.equal(c.stats.started, 1);
  assert.equal(c.stats.stopped, 1);
  assert.deepEqual(await c.ledger.get(c.task.id), c.task);
  assert.deepEqual(await c.workspaces.read(c.snapshot.id), c.snapshot);
});
test('unsupported game and tool execution denied before creating a worker', async () => {
  for (const suite of ['game-logic', 'tool-logic']) {
    const c = await setup(suite);
    await assert.rejects(c.prepare(), /Execution denied/);
    assert.equal(c.stats.started, 0);
  }
});
test('missing or wrong approval does not dispatch', async () => {
  const c = await setup();
  const review = await c.prepare();
  await assert.rejects(c.run({ ...review, approvalHash: '0'.repeat(64) }), /invalid execution approval/);
  await assert.rejects(c.run({}), /invalid execution approval/);
  assert.equal(c.stats.started, 0);
});
test('approval is consumed once even with concurrent calls', async () => {
  const c = await setup();
  const review = await c.prepare();
  const results = await Promise.allSettled([c.run(review), c.run(review)]);
  await Promise.all(c.stats.exits);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(c.stats.started, 1);
  await assert.rejects(c.run(review), /invalid execution approval/);
});
test('revocation removes pending review', async () => {
  const c = await setup();
  const review = await c.prepare();
  assert.equal(c.gate.revoke(review.reviewId), true);
  await assert.rejects(c.run(review), /invalid execution approval/);
  assert.equal(c.stats.started, 0);
});
test('stale workspace invalidates approval before dispatch', async () => {
  const c = await setup();
  const review = await c.prepare();
  await c.workspaces.edit(c.snapshot.id, 0, { 'main.js': 'new version' });
  await assert.rejects(c.run(review), /diverged/);
  assert.equal(c.stats.started, 0);
  await assert.rejects(c.run(review), /invalid execution approval/);
});
test('wrong token consumes approved review without dispatch', async () => {
  const c = await setup();
  const review = await c.prepare();
  await assert.rejects(c.gate.runApproved({ reviewId: review.reviewId, approvalHash: review.approvalHash, runToken: 'wrong' }), /stale task/);
  await assert.rejects(c.run(review), /invalid execution approval/);
  assert.equal(c.stats.started, 0);
});
test('pending review limit and revokeAll bound in-memory state', async () => {
  const c = await setup();
  for (let i = 0; i < 16; i++) await c.prepare();
  await assert.rejects(c.prepare(), /Pending review limit/);
  assert.equal(c.gate.revokeAll(), 16);
  assert.ok((await c.prepare()).approvalHash);
});
test('tampered request policy is denied and review copies cannot change dispatch', async () => {
  const c = await setup();
  const changed = structuredClone(c.request);
  changed.payload.network = 'allowed';
  await assert.rejects(c.gate.prepareReview({ request: changed, runToken: c.task.runToken }), /policy/);
  const review = await c.prepare();
  review.permission.executeGeneratedCode = true;
  review.workspace.checksum = '0'.repeat(64);
  const result = await c.run(review);
  await Promise.all(c.stats.exits);
  assert.equal(result.result.evidence.outcome, 'passed');
  assert.equal(c.stats.started, 1);
});

test('environment registry distinguishes implemented candidate from unavailable future adapters', async () => {
  const c = await setup();
  const list = c.gate.environments();
  assert.deepEqual(list.map(e => e.id), ['local-worker-static', 'local-isolated-code', 'github-actions', 'byos']);
  assert.equal(list[0].available, true);
  assert.equal(list[0].status, 'candidate');
  assert.equal(list[0].generatedCode, false);
  assert.ok(list.slice(1).every(e => !e.available && e.status === 'not-implemented'));
  assert.ok(list.every(e => e.spending === 'denied' && e.fallback === false));
  list[1].available = true;
  assert.equal(c.gate.environments()[1].available, false);
});
test('explicit unsupported environment selection never falls back to local worker', async () => {
  const c = await setup();
  for (const environmentId of ['local-isolated-code', 'github-actions', 'byos', 'unknown']) {
    await assert.rejects(c.gate.prepareReview({ request: c.request, runToken: c.task.runToken, environmentId }), /environment/);
  }
  assert.equal(c.stats.started, 0);
});
test('review and dispatch bind exact selected environment and policy version', async () => {
  const c = await setup();
  const review = await c.gate.prepareReview({ request: c.request, runToken: c.task.runToken, environmentId: 'local-worker-static' });
  assert.equal(review.environmentId, 'local-worker-static');
  assert.equal(review.environmentPolicyVersion, 'execution-environments-v1');
  const result = await c.gate.runApproved({ reviewId: review.reviewId, approvalHash: review.approvalHash, runToken: c.task.runToken, environmentId: 'local-worker-static' });
  await Promise.all(c.stats.exits);
  assert.equal(result.environmentId, review.environmentId);
  assert.equal(result.environmentPolicyVersion, review.environmentPolicyVersion);
  assert.equal(result.result.evidence.outcome, 'passed');
});
test('approval cannot be redirected to a different environment', async () => {
  const c = await setup();
  const review = await c.prepare();
  await assert.rejects(c.gate.runApproved({ reviewId: review.reviewId, approvalHash: review.approvalHash, runToken: c.task.runToken, environmentId: 'github-actions' }), /environment approval mismatch/);
  assert.equal(c.stats.started, 0);
  await c.run(review);
  await Promise.all(c.stats.exits);
  assert.equal(c.stats.started, 1);
});
test('missing native Worker without injected factory cannot prepare a review', async () => {
  const c = await setup();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  try {
    Object.defineProperty(globalThis, 'Worker', { value: undefined, configurable: true, writable: true });
    const gate = new ExecutionPermissionGate({ contract: c.contract });
    assert.equal(gate.environments()[0].status, 'worker-unavailable');
    await assert.rejects(gate.prepareReview({ request: c.request, runToken: c.task.runToken }), /worker-unavailable/);
  } finally {
    if (original) Object.defineProperty(globalThis, 'Worker', original);
    else delete globalThis.Worker;
  }
});
test('native Worker availability is checked again before approved dispatch', async () => {
  const c = await setup();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  try {
    Object.defineProperty(globalThis, 'Worker', { value: class {}, configurable: true, writable: true });
    const gate = new ExecutionPermissionGate({ contract: c.contract });
    const review = await gate.prepareReview({ request: c.request, runToken: c.task.runToken });
    globalThis.Worker = undefined;
    await assert.rejects(gate.runApproved({ reviewId: review.reviewId, approvalHash: review.approvalHash, runToken: c.task.runToken }), /worker-unavailable/);
  } finally {
    if (original) Object.defineProperty(globalThis, 'Worker', original);
    else delete globalThis.Worker;
  }
});
