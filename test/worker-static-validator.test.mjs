import test from 'node:test';
import assert from 'node:assert/strict';
import { Worker } from 'node:worker_threads';
import { TaskCheckpointLedger } from '../src/tasks/task-checkpoint.mjs';
import { WorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';
import { TaskWorkspaceController } from '../src/tasks/task-workspace-controller.mjs';
import { ExecutionContract } from '../src/execution/execution-contract.mjs';
import { WorkerStaticValidator } from '../src/execution/worker-static-validator.mjs';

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
function factory(fixture, stats) {
  return () => {
    const thread = new Worker(new URL('../scripts/fixtures/' + fixture, import.meta.url));
    stats.started++;
    stats.exits.push(new Promise(resolve => thread.once('exit', resolve)));
    const adapter = {
      postMessage: value => thread.postMessage(value),
      terminate() { stats.terminated++; void thread.terminate(); },
    };
    thread.on('message', data => adapter.onmessage?.({ data }));
    thread.on('error', error => adapter.onerror?.(error));
    thread.on('messageerror', error => adapter.onmessageerror?.(error));
    return adapter;
  };
}
async function setup(files, { timeoutMs = 5000, suite = 'workspace-static', fixture = 'static-worker-node-bridge.mjs' } = {}) {
  const ledger = new TaskCheckpointLedger(store()), workspaces = new WorkspaceSnapshots(store());
  const controller = new TaskWorkspaceController({ ledger, workspaces });
  const contract = new ExecutionContract({ ledger, workspaces });
  await ledger.create({ id: 'task-001', title: 'Worker validation', baseCommit: 'a'.repeat(40) });
  const snapshot = await workspaces.create('project-001', files);
  const { task } = await controller.begin({ taskId: 'task-001', taskRevision: 0,
    workspace: { id: snapshot.id, revision: snapshot.revision, checksum: snapshot.checksum } });
  const request = await contract.prepare({ taskId: task.id, taskRevision: task.revision, runToken: task.runToken, suite, timeoutMs });
  const stats = { started: 0, terminated: 0, exits: [] };
  const runner = new WorkerStaticValidator({ contract, workerFactory: factory(fixture, stats) });
  return { runner, ledger, workspaces, task, snapshot, contract, stats, args: { request, runToken: task.runToken } };
}
test('real worker thread runs all four production rules and is terminated', async () => {
  const { runner, args, stats, ledger, workspaces, task, snapshot } = await setup({ 'main.js': 'export const score = 0;', 'package.json': '{}' });
  const result = await runner.run(args);
  await Promise.all(stats.exits);
  assert.equal(result.evidence.outcome, 'passed');
  assert.equal(result.evidence.counts.passed, 4);
  assert.equal(result.evidence.trust, 'unverified-runner-claim');
  assert.equal(stats.started, 1);
  assert.equal(stats.terminated, 1);
  assert.deepEqual(await ledger.get(task.id), task);
  assert.deepEqual(await workspaces.read(snapshot.id), snapshot);
});
test('actual worker detects invalid JSON and does not evaluate source', async () => {
  const { runner, args, stats } = await setup({ 'main.js': 'throw new Error("not executed")', 'config.json': '{' });
  const result = await runner.run(args);
  await Promise.all(stats.exits);
  assert.equal(result.evidence.outcome, 'failed');
  assert.equal(result.evidence.checks.find(c => c.id === 'strict-json').status, 'failed');
});
test('non-returning worker is terminated on timeout and no check is reported passed', async () => {
  const { runner, args, stats } = await setup({ 'main.js': 'export {};'}, { timeoutMs: 150, fixture: 'static-worker-stall.mjs' });
  const result = await runner.run(args);
  await Promise.all(stats.exits);
  assert.equal(result.evidence.outcome, 'timed-out');
  assert.equal(result.evidence.counts.notRun, 4);
  assert.equal(stats.terminated, 1);
});
test('abort during worker activity terminates it', async () => {
  const { runner, args, stats } = await setup({ 'main.js': 'export {};'}, { fixture: 'static-worker-stall.mjs' });
  const abort = new AbortController();
  const pending = runner.run({ ...args, signal: abort.signal });
  // Wait for actual dispatch; bounded test deadline.
  const deadline = performance.now() + 1000;
  while (!stats.started && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5));
  abort.abort();
  const result = await pending;
  await Promise.all(stats.exits);
  assert.equal(stats.started, 1);
  assert.equal(stats.terminated, 1);
  assert.equal(result.evidence.outcome, 'cancelled');
});
test('pre-aborted run never creates a worker', async () => {
  const { runner, args, stats } = await setup({ 'main.js': 'export {};' });
  const abort = new AbortController(); abort.abort();
  assert.equal((await runner.run({ ...args, signal: abort.signal })).evidence.outcome, 'cancelled');
  assert.equal(stats.started, 0);
});
test('stale workspace fails before dispatch', async () => {
  const { runner, args, stats, workspaces } = await setup({ 'main.js': 'export {};' });
  await workspaces.edit('project-001', 0, { 'main.js': 'changed' });
  await assert.rejects(runner.run(args), /diverged/);
  assert.equal(stats.started, 0);
});
test('unimplemented suite fails before dispatch', async () => {
  const { runner, args, stats } = await setup({ 'main.js': 'export {};'}, { suite: 'game-logic' });
  await assert.rejects(runner.run(args), /not implemented/);
  assert.equal(stats.started, 0);
});
test('malformed worker response does not become a successful result', async () => {
  const { contract, args } = await setup({ 'main.js': 'export {};' });
  const runner = new WorkerStaticValidator({ contract, workerFactory: () => ({
    postMessage() { this.onmessage({ data: { requestHash: 'wrong', checks: [] } }); },
    terminate() {},
  }) });
  assert.equal((await runner.run(args)).evidence.outcome, 'error');
});
test('same validator rejects overlapping runs', async () => {
  const { runner, args, stats } = await setup({ 'main.js': 'export {};'}, { timeoutMs: 150, fixture: 'static-worker-stall.mjs' });
  const pending = runner.run(args);
  await assert.rejects(runner.run(args), /already active/);
  assert.equal((await pending).evidence.outcome, 'timed-out');
  await Promise.all(stats.exits);
});
