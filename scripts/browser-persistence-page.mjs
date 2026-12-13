// Trusted test fixture. All data is synthetic and stored in a disposable browser profile.
import { openTaskStorage } from '../src/tasks/indexeddb-task-storage.mjs';
import { TaskCheckpointLedger } from '../src/tasks/task-checkpoint.mjs';
import { openWorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';
import { TaskWorkspaceController } from '../src/tasks/task-workspace-controller.mjs';
import { ExecutionContract } from '../src/execution/execution-contract.mjs';
import { LocalStaticValidator } from '../src/execution/local-static-validator.mjs';

const taskId = 'browser-task-001', workspaceId = 'browser-project-001';
const commit = 'a'.repeat(40);
const ref = s => ({ id: s.id, revision: s.revision, checksum: s.checksum });

export async function perform(action, args = {}) {
  const store = await openTaskStorage();
  let workspaceStorage;
  try {
    workspaceStorage = await openWorkspaceSnapshots();
    const workspaces = workspaceStorage.snapshots;
    const ledger = new TaskCheckpointLedger(store);
    const controller = new TaskWorkspaceController({ ledger, workspaces });
    const contract = new ExecutionContract({ ledger, workspaces });
    switch (action) {
      case 'initialize': {
        const snapshot = await workspaces.create(workspaceId, { 'src/main.js': 'export const score = 0;', 'config.json': '{"enabled":true}', 'README.md': '日本語' });
        await workspaces.create('browser-project-002', { 'src/main.js': 'export const score = 99;' });
        const task = await ledger.create({ id: taskId, title: 'Browser persistence fixture', baseCommit: commit });
        return { snapshot, task };
      }
      case 'begin':
        return controller.begin({ taskId, taskRevision: 0, workspace: args.workspace });
      case 'edit':
        return workspaces.edit(workspaceId, args.revision, { 'src/main.js': args.source });
      case 'read':
        return { task: await ledger.get(taskId), snapshot: await workspaces.read(workspaceId),
          previous: await workspaces.readPrevious(workspaceId), other: await workspaces.read('browser-project-002'),
          inspection: await controller.inspect(taskId) };
      case 'checkpoint':
        return controller.record({ taskId, taskRevision: args.taskRevision, runToken: args.runToken,
          workspace: args.workspace, note: 'Browser fixture saved', commit });
      case 'recover':
        return ledger.recoverInterrupted(taskId, args.taskRevision, 'Synthetic worker reconciled');
      case 'resume':
        return controller.resume({ taskId, taskRevision: args.taskRevision });
      case 'pause':
        return ledger.pause(taskId, args.taskRevision, args.runToken);
      case 'prepare':
        return contract.prepare({ taskId, taskRevision: args.taskRevision, runToken: args.runToken, suite: 'workspace-static' });
      case 'validate':
        return new LocalStaticValidator({ contract }).run({ request: args.request, runToken: args.runToken });
      case 'restore':
        return workspaces.restorePrevious(workspaceId, args.revision);
      default:
        throw new Error('Unknown fixture action');
    }
  } finally {
    workspaceStorage?.close();
    store.close();
  }
}
