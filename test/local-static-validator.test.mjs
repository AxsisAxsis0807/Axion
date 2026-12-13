import test from 'node:test';
import assert from 'node:assert/strict';
import { TaskCheckpointLedger } from '../src/tasks/task-checkpoint.mjs';
import { WorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';
import { TaskWorkspaceController } from '../src/tasks/task-workspace-controller.mjs';
import { ExecutionContract } from '../src/execution/execution-contract.mjs';
import { LocalStaticValidator, STATIC_CHECK_IDS, STATIC_SUITE_VERSION } from '../src/execution/local-static-validator.mjs';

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
async function setup(files, suite = 'workspace-static') {
  const ledger = new TaskCheckpointLedger(store());
  const workspaces = new WorkspaceSnapshots(store());
  const controller = new TaskWorkspaceController({ ledger, workspaces });
  const contract = new ExecutionContract({ ledger, workspaces });
  const runner = new LocalStaticValidator({ contract });
  await ledger.create({ id: 'task-001', title: 'Check source', baseCommit: 'a'.repeat(40) });
  const snapshot = await workspaces.create('project-001', files);
  const { task } = await controller.begin({ taskId: 'task-001', taskRevision: 0,
    workspace: { id: snapshot.id, revision: snapshot.revision, checksum: snapshot.checksum } });
  const request = await contract.prepare({ taskId: task.id, taskRevision: task.revision, runToken: task.runToken, suite });
  const args = { request, runToken: task.runToken };
  return { ledger, workspaces, task, snapshot, contract, runner, args };
}
const status = (result, id) => result.evidence.checks.find(check => check.id === id).status;
test('fixed local checks run on a saved game workspace and preserve it', async () => {
  const { runner, args, ledger, task, workspaces, snapshot } = await setup({
    'src/game.js': 'export const score = 0;', 'package.json': '{"scripts":{"test":"node --test"}}',
  });
  const result = await runner.run(args);
  assert.equal(result.suiteVersion, STATIC_SUITE_VERSION);
  assert.equal(result.evidence.outcome, 'passed');
  assert.deepEqual(result.evidence.checks.map(c => c.id), STATIC_CHECK_IDS);
  assert.deepEqual(result.evidence.counts, { passed: 4, failed: 0, notRun: 0 });
  assert.equal(result.evidence.trust, 'unverified-runner-claim');
  assert.deepEqual(await ledger.get(task.id), task);
  assert.deepEqual(await workspaces.read(snapshot.id), snapshot);
});
test('empty or documentation-only workspace fails the source presence rule', async () => {
  for (const files of [{}, { 'README.md': 'only documentation' }, { 'src/main.js': ' \n' }]) {
    const { runner, args } = await setup(files);
    const result = await runner.run(args);
    assert.equal(result.evidence.outcome, 'failed');
    assert.equal(status(result, 'source-present'), 'failed');
  }
});
test('malformed strict JSON fails without executing or returning its contents', async () => {
  const { runner, args } = await setup({ 'main.js': 'export const x = 1;', 'config.json': '{"private-marker":' });
  const result = await runner.run(args);
  assert.equal(status(result, 'strict-json'), 'failed');
  assert.equal(result.evidence.outcome, 'failed');
  assert.ok(!JSON.stringify(result).includes('private-marker'));
});
test('NUL-containing source fails its text integrity rule', async () => {
  const { runner, args } = await setup({ 'main.js': 'test\0data' });
  const result = await runner.run(args);
  assert.equal(status(result, 'no-nul-text'), 'failed');
});
test('invalid package shape fails even when JSON syntax is valid', async () => {
  for (const manifest of ['[]', 'null', '{"scripts":[]}', '{"scripts":{"test":42}}']) {
    const { runner, args } = await setup({ 'main.js': 'export {};', 'package.json': manifest });
    const result = await runner.run(args);
    assert.equal(status(result, 'strict-json'), 'passed');
    assert.equal(status(result, 'package-shape'), 'failed');
  }
});
test('workspace JavaScript is never evaluated and syntax is not claimed verified', async () => {
  const { runner, args } = await setup({ 'main.js': 'throw new Error("do not execute"); ! invalid syntax {' });
  const result = await runner.run(args);
  assert.equal(result.evidence.outcome, 'passed');
  assert.equal(result.method, 'fixed-local-text-checks');
});
test('unimplemented game/tool logic suites never substitute a static pass', async () => {
  for (const suite of ['game-logic', 'tool-logic']) {
    const { runner, args } = await setup({ 'main.js': 'export {};'}, suite);
    await assert.rejects(runner.run(args), /not implemented/);
  }
});
test('pre-cancelled run reports all checks not run', async () => {
  const { runner, args } = await setup({ 'main.js': 'export {};' });
  const abort = new AbortController();
  abort.abort();
  const result = await runner.run({ ...args, signal: abort.signal });
  assert.equal(result.evidence.outcome, 'cancelled');
  assert.equal(result.evidence.counts.notRun, STATIC_CHECK_IDS.length);
});
test('stale task or workspace refuses validation before any result', async () => {
  const { runner, args, workspaces } = await setup({ 'main.js': 'export {};' });
  await workspaces.edit('project-001', 0, { 'main.js': 'new' });
  await assert.rejects(runner.run(args), /diverged/);
});
test('task changes during verification cause result rejection', async () => {
  const { contract, ledger, task, args } = await setup({ 'main.js': 'export {};' });
  let reads = 0;
  const runner = new LocalStaticValidator({ contract: {
    async verifyCurrent(request, token) {
      if (++reads === 2) await ledger.pause(task.id, task.revision, task.runToken);
      return contract.verifyCurrent(request, token);
    },
  } });
  await assert.rejects(runner.run(args), /stale task/);
  assert.equal(reads, 2);
});
test('registry is fixed and input cannot omit mandatory checks', async () => {
  const { runner, args } = await setup({ 'main.js': 'x\0y' });
  assert.throws(() => STATIC_CHECK_IDS.pop(), TypeError);
  const result = await runner.run({ ...args, expectedChecks: ['source-present'] });
  assert.equal(result.evidence.checks.length, 4);
  assert.equal(result.evidence.outcome, 'failed');
});
