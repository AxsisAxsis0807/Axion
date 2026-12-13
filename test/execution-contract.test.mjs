import test from 'node:test';
import assert from 'node:assert/strict';
import { TaskCheckpointLedger } from '../src/tasks/task-checkpoint.mjs';
import { WorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';
import { TaskWorkspaceController } from '../src/tasks/task-workspace-controller.mjs';
import { ExecutionContract, verifyRequest, validateExecutionEvidence } from '../src/execution/execution-contract.mjs';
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
async function setup() {
  const ledger = new TaskCheckpointLedger(store());
  const workspaces = new WorkspaceSnapshots(store());
  const controller = new TaskWorkspaceController({ ledger, workspaces });
  const contract = new ExecutionContract({ ledger, workspaces });
  await ledger.create({ id: 'task-001', title: 'Validate game', baseCommit: 'a'.repeat(40) });
  const snapshot = await workspaces.create('project-001', { 'src/main.js': 'private sample source' });
  const { task } = await controller.begin({ taskId: 'task-001', taskRevision: 0,
    workspace: { id: snapshot.id, revision: snapshot.revision, checksum: snapshot.checksum } });
  const args = { taskId: task.id, taskRevision: task.revision, runToken: task.runToken, suite: 'game-logic' };
  const request = await contract.prepare(args);
  return { ledger, workspaces, contract, task, snapshot, args, request };
}
const checkIds = ['check-001', 'check-002'];
function evidence(request, overrides = {}) {
  return { schemaVersion: 1, requestHash: request.requestHash, outcome: 'passed', durationMs: 100,
    checks: checkIds.map(id => ({ id, status: 'passed' })), ...overrides };
}
test('request binds exact task, attempt, workspace and local-only limits without source or token', async () => {
  const { request, task, snapshot, contract } = await setup();
  assert.equal(request.payload.execution, 'local');
  assert.equal(request.payload.network, 'denied');
  assert.equal(request.payload.spending, 'denied');
  assert.equal(request.payload.workspace.checksum, snapshot.checksum);
  assert.equal(request.payload.attempt, task.attempts);
  assert.ok(!JSON.stringify(request).includes(task.runToken));
  assert.ok(!JSON.stringify(request).includes('private sample source'));
  assert.deepEqual((await contract.verifyCurrent(request, task.runToken)).snapshot, snapshot);
});
test('unknown suite and invalid time budget are rejected', async () => {
  const { contract, args } = await setup();
  await assert.rejects(contract.prepare({ ...args, suite: 'shell' }), /suite/);
  for (const timeoutMs of [0, Infinity, 120001, 100.5]) await assert.rejects(contract.prepare({ ...args, timeoutMs }), /timeout/);
});
test('request mutation and undeclared fields cannot verify', async () => {
  const { request } = await setup();
  const changed = structuredClone(request);
  changed.payload.timeoutMs++;
  await assert.rejects(verifyRequest(changed), /hash mismatch/);
  const extra = structuredClone(request);
  extra.payload.command = 'arbitrary command';
  await assert.rejects(verifyRequest(extra), /fields/);
  const remote = structuredClone(request);
  remote.payload.execution = 'remote';
  await assert.rejects(verifyRequest(remote), /policy/);
});
test('wrong token, paused task and stale revision cannot verify', async () => {
  const { contract, request, ledger, task } = await setup();
  await assert.rejects(contract.verifyCurrent(request, 'wrong'), /stale task/);
  await ledger.pause(task.id, task.revision, task.runToken);
  await assert.rejects(contract.verifyCurrent(request, task.runToken), /stale task/);
});
test('changed workspace invalidates request without overwriting saved files', async () => {
  const { contract, request, task, workspaces } = await setup();
  const saved = await workspaces.edit('project-001', 0, { 'src/main.js': 'changed' });
  await assert.rejects(contract.verifyCurrent(request, task.runToken), /diverged/);
  assert.deepEqual(await workspaces.read('project-001'), saved);
});
test('independent requests have distinct identities and evidence cannot cross requests', async () => {
  const { contract, args, request } = await setup();
  const second = await contract.prepare(args);
  assert.notEqual(request.requestHash, second.requestHash);
  await assert.rejects(validateExecutionEvidence(second, evidence(request), checkIds), /mismatch/);
});
test('complete passing evidence remains explicitly unverified', async () => {
  const { request } = await setup();
  const result = await validateExecutionEvidence(request, evidence(request), checkIds);
  assert.deepEqual(result.counts, { passed: 2, failed: 0, notRun: 0 });
  assert.equal(result.trust, 'unverified-runner-claim');
});
test('passing outcome cannot omit, duplicate or skip required checks', async () => {
  const { request } = await setup();
  for (const checks of [[{ id: checkIds[0], status: 'passed' }], checkIds.map(() => ({ id: checkIds[0], status: 'passed' })),
    [{ id: checkIds[0], status: 'passed' }, { id: checkIds[1], status: 'not-run' }]]) {
    await assert.rejects(validateExecutionEvidence(request, evidence(request, { checks }), checkIds));
  }
  await assert.rejects(validateExecutionEvidence(request, evidence(request), []), /Expected/);
});
test('failure, timeout and cancellation are not transformed into passing evidence', async () => {
  const { request } = await setup();
  const failed = await validateExecutionEvidence(request, evidence(request, { outcome: 'failed', checks: [{ id: checkIds[0], status: 'passed' }, { id: checkIds[1], status: 'failed' }] }), checkIds);
  assert.equal(failed.outcome, 'failed');
  assert.equal(failed.counts.failed, 1);
  for (const outcome of ['timed-out', 'cancelled', 'error']) {
    const result = await validateExecutionEvidence(request, evidence(request, { outcome, checks: checkIds.map(id => ({ id, status: 'not-run' })) }), checkIds);
    assert.equal(result.outcome, outcome);
    assert.equal(result.counts.notRun, 2);
  }
});
test('result exceeding approved timeout cannot claim completed pass or fail', async () => {
  const { request } = await setup();
  await assert.rejects(validateExecutionEvidence(request, evidence(request, { durationMs: request.payload.timeoutMs + 1 }), checkIds), /timeout/);
});
test('raw logs and unexpected diagnostic data are refused', async () => {
  const { request } = await setup();
  await assert.rejects(validateExecutionEvidence(request, evidence(request, { stdout: 'private source' }), checkIds), /fields/);
  await assert.rejects(validateExecutionEvidence(request, evidence(request, { checks: [{ id: checkIds[0], status: 'passed', message: 'secret' }, { id: checkIds[1], status: 'passed' }] }), checkIds), /fields/);
});
test('a claimed failure without a failed check is rejected', async () => {
  const { request } = await setup();
  await assert.rejects(validateExecutionEvidence(request, evidence(request, { outcome: 'failed' }), checkIds), /failure/);
});
