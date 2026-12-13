import { TaskCheckpointLedger } from '../tasks/task-checkpoint.mjs';
import { WorkspaceSnapshots } from '../workspaces/workspace-snapshots.mjs';
import { TaskWorkspaceController } from '../tasks/task-workspace-controller.mjs';
import { ExecutionContract } from '../execution/execution-contract.mjs';
import { ProjectValidationQueue } from '../execution/project-validation-queue.mjs';
import { DEFAULT_ENVIRONMENT } from '../execution/execution-environments.mjs';

const ref = s => ({ id: s.id, revision: s.revision, checksum: s.checksum });
const same = (a, b) => !!a && !!b && a.id === b.id && a.revision === b.revision && a.checksum === b.checksum;
const BUSY = new Set(['preparing', 'awaiting-approval', 'queued', 'running', 'cancelling']);

// Trusted foreground facade. No model inference, generated code execution,
// authentication, cross-tab locking, automatic task completion or deployment.
export class FoundationController {
  #ledger;
  #workspaces;
  #binding;
  #contract;
  #queue;
  #locks = new Set();

  constructor({ taskStorage, workspaceStorage, workerFactory, concurrency = 1 } = {}) {
    this.#ledger = new TaskCheckpointLedger(taskStorage);
    this.#workspaces = new WorkspaceSnapshots(workspaceStorage);
    this.#binding = new TaskWorkspaceController({ ledger: this.#ledger, workspaces: this.#workspaces });
    this.#contract = new ExecutionContract({ ledger: this.#ledger, workspaces: this.#workspaces });
    this.#queue = new ProjectValidationQueue({ contract: this.#contract, workerFactory, concurrency });
  }
  createWorkspace(id, files) { return this.#workspaces.create(id, files); }
  createTask(args) { return this.#ledger.create(args); }
  inspect(taskId) { return this.#binding.inspect(taskId); }
  validationJobs() { return this.#queue.list(); }
  cancelValidation(id) { return this.#queue.cancel(id); }
  forgetValidation(id) { return this.#queue.forget(id); }
  approveValidation(args) { return this.#queue.approve(args); }

  async #withProject(id, operation) {
    if (this.#locks.has(id)) throw new Error('Project operation already active');
    this.#locks.add(id);
    try {
      if (this.#queue.list().some(job => job.workspaceId === id && BUSY.has(job.status))) {
        throw new Error('Cancel or finish project validation first');
      }
      return await operation();
    } finally { this.#locks.delete(id); }
  }
  async #taskAt(taskId, taskRevision, runToken) {
    const task = await this.#ledger.get(taskId);
    if (!task || task.revision !== taskRevision || task.status !== 'running' ||
        typeof runToken !== 'string' || task.runToken !== runToken) throw new Error('Stale or inactive task');
    if (!task.checkpoint?.workspace) throw new Error('Workspace binding required');
    return task;
  }
  begin(args) {
    return this.#withProject(args.workspace?.id, () => this.#binding.begin(args));
  }

  // Explicit caller edit. Save first and checkpoint second; a checkpoint CAS
  // failure must never discard a successful workspace save.
  async saveAndCheckpoint({ taskId, taskRevision, runToken, changes, note, commit }) {
    if (typeof note !== 'string' || !note.trim() || note.length > 2000 ||
        typeof commit !== 'string' || !/^[a-f0-9]{40}$/i.test(commit)) throw new Error('Invalid checkpoint metadata');
    const task = await this.#taskAt(taskId, taskRevision, runToken);
    const expected = task.checkpoint.workspace;
    return this.#withProject(expected.id, async () => {
      const currentTask = await this.#taskAt(taskId, taskRevision, runToken);
      if (!same(currentTask.checkpoint.workspace, expected)) throw new Error('Task binding conflict');
      const current = await this.#workspaces.read(expected.id);
      if (!current || !same(ref(current), expected)) throw new Error('Workspace diverged');
      const saved = await this.#workspaces.edit(expected.id, expected.revision, changes);
      try {
        const recorded = await this.#binding.record({ taskId, taskRevision, runToken, workspace: ref(saved), note, commit });
        return { status: 'saved-and-checkpointed', task: recorded.task, snapshot: recorded.snapshot };
      } catch {
        return { status: 'saved-checkpoint-unconfirmed', snapshot: saved };
      }
    });
  }
  async prepareValidation({ taskId, taskRevision, runToken, timeoutMs = 30_000, environmentId = DEFAULT_ENVIRONMENT }) {
    const task = await this.#taskAt(taskId, taskRevision, runToken);
    return this.#withProject(task.checkpoint.workspace.id, async () => {
      const request = await this.#contract.prepare({ taskId, taskRevision, runToken, suite: 'workspace-static', timeoutMs });
      return this.#queue.prepare({ request, runToken, environmentId });
    });
  }
  async pause({ taskId, taskRevision, runToken, reason }) {
    const task = await this.#taskAt(taskId, taskRevision, runToken);
    return this.#withProject(task.checkpoint.workspace.id, () => this.#ledger.pause(taskId, taskRevision, runToken, reason));
  }
  async resume(args) {
    const task = await this.#ledger.get(args.taskId);
    if (!task?.checkpoint?.workspace) throw new Error('Workspace binding required');
    return this.#withProject(task.checkpoint.workspace.id, () => this.#binding.resume(args));
  }
  reviewReconciliation(args) { return this.#binding.reviewReconciliation(args); }
  async approveReconciliation(args) {
    const task = await this.#ledger.get(args.taskId);
    if (!task?.checkpoint?.workspace) throw new Error('Workspace binding required');
    return this.#withProject(task.checkpoint.workspace.id, () => this.#binding.approveReconciliation(args));
  }
}
