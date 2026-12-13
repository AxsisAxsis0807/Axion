import { FoundationController } from '../src/core/foundation-controller.mjs';
import { openTaskStorage } from '../src/tasks/indexeddb-task-storage.mjs';
import { WorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';

const commit = 'a'.repeat(40);
const ref = snapshot => ({ id: snapshot.id, revision: snapshot.revision, checksum: snapshot.checksum });
const argsFor = task => ({ taskId: task.id, taskRevision: task.revision, runToken: task.runToken });
let session;
export async function perform(action, args = {}) {
  if (action === 'open') {
    if (session) throw new Error('Fixture already open');
    const taskStorage = await openTaskStorage();
    let workspaceStorage;
    try {
      workspaceStorage = await openTaskStorage({ name: 'axion-workspace-snapshots-v1' });
      const app = new FoundationController({ taskStorage, workspaceStorage, concurrency: 2 });
      session = { taskStorage, workspaceStorage, app, snapshots: new WorkspaceSnapshots(workspaceStorage) };
      return true;
    } catch (error) {
      workspaceStorage?.close();
      taskStorage.close();
      throw error;
    }
  }
  if (!session) throw new Error('Fixture not open');
  const { app, snapshots, taskStorage, workspaceStorage } = session;
  switch (action) {
    case 'create': {
      const snapshot = await app.createWorkspace(args.workspaceId, { 'main.js': 'export const score = 0;', 'config.json': '{}' });
      const task = await app.createTask({ id: args.taskId, title: 'Synthetic foundation fixture', baseCommit: commit });
      return { snapshot, task };
    }
    case 'begin': return app.begin({ taskId: args.taskId, taskRevision: 0, workspace: args.workspace });
    case 'save': return app.saveAndCheckpoint({ ...argsFor(args.task), changes: args.changes, note: 'Fixture save', commit });
    case 'inspect': return app.inspect(args.taskId);
    case 'read': return snapshots.read(args.workspaceId);
    case 'prepare': return app.prepareValidation({ ...argsFor(args.task), timeoutMs: 10000 });
    case 'approve': return app.approveValidation({ id: args.id, approvalHash: args.approvalHash });
    case 'jobs': return app.validationJobs();
    case 'cancel': return app.cancelValidation(args.id);
    case 'pause': return app.pause(argsFor(args.task));
    case 'resume': return app.resume({ taskId: args.taskId, taskRevision: args.taskRevision });
    case 'close': {
      taskStorage.close(); workspaceStorage.close(); session = null;
      return true;
    }
    default: throw new Error('Unknown fixture action');
  }
}
