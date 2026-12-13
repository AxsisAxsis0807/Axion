import { TaskCheckpointLedger } from '../src/tasks/task-checkpoint.mjs';
import { WorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';
import { TaskWorkspaceController } from '../src/tasks/task-workspace-controller.mjs';
import { ExecutionContract } from '../src/execution/execution-contract.mjs';
import { WorkerStaticValidator } from '../src/execution/worker-static-validator.mjs';

// Synthetic storage only: intentionally independent of unresolved PR #12.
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
async function setup(files, timeoutMs = 5000) {
  const ledger = new TaskCheckpointLedger(store()), workspaces = new WorkspaceSnapshots(store());
  const controller = new TaskWorkspaceController({ ledger, workspaces });
  const contract = new ExecutionContract({ ledger, workspaces });
  await ledger.create({ id: 'task-001', title: 'Browser worker fixture', baseCommit: 'a'.repeat(40) });
  const snapshot = await workspaces.create('project-001', files);
  const { task } = await controller.begin({ taskId: 'task-001', taskRevision: 0,
    workspace: { id: snapshot.id, revision: snapshot.revision, checksum: snapshot.checksum } });
  const request = await contract.prepare({ taskId: task.id, taskRevision: task.revision, runToken: task.runToken, suite: 'workspace-static', timeoutMs });
  return { contract, task, ledger, workspaces, args: { request, runToken: task.runToken } };
}
export async function perform(kind) {
  const bad = kind === 'failure';
  const ctx = await setup({ 'main.js': 'throw new Error("fixture must never execute");', 'config.json': bad ? '{' : '{}' }, kind === 'timeout' ? 1200 : 5000);
  if (kind === 'pass' || kind === 'failure') {
    const runner = new WorkerStaticValidator({ contract: ctx.contract });
    return runner.run(ctx.args);
  }
  const abort = new AbortController();
  const stats = { started: 0, terminated: 0, ready: false };
  const runner = new WorkerStaticValidator({ contract: ctx.contract, workerFactory() {
    const worker = new Worker('/scripts/fixtures/browser-worker-stall.mjs', { type: 'module' });
    stats.started++;
    const adapter = {
      postMessage(value) { worker.postMessage(value); },
      terminate() { stats.terminated++; worker.terminate(); },
    };
    worker.onmessage = event => {
      if (event.data?.ready === true) {
        stats.ready = true;
        if (kind === 'cancel') abort.abort();
      } else adapter.onmessage?.(event);
    };
    worker.onerror = event => adapter.onerror?.(event);
    worker.onmessageerror = event => adapter.onmessageerror?.(event);
    return adapter;
  } });
  const result = await runner.run({ ...ctx.args, signal: abort.signal });
  return { result, stats };
}
