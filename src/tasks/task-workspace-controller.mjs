/**
 * Coordinates task metadata with verified, revisioned workspace snapshots.
 * Separate stores: no cross-database transaction or execution authorization.
 * A returned snapshot is a detached, verified-at-read copy, not a live lock.
 */
function reference(snapshot) {
  return { id: snapshot.id, revision: snapshot.revision, checksum: snapshot.checksum };
}
function same(a, b) {
  return !!a && !!b && a.id === b.id && a.revision === b.revision && a.checksum === b.checksum;
}
export class TaskWorkspaceController {
  #ledger;
  #workspaces;
  constructor({ ledger, workspaces } = {}) {
    if (!ledger || typeof ledger.get !== 'function' || typeof ledger.start !== 'function' ||
        typeof ledger.checkpoint !== 'function' || !workspaces || typeof workspaces.read !== 'function') {
      throw new TypeError('Task ledger and workspace snapshots required');
    }
    this.#ledger = ledger;
    this.#workspaces = workspaces;
  }
  async #task(id, revision) {
    const task = await this.#ledger.get(id);
    if (!task || task.revision !== revision) throw new Error('Task revision conflict');
    return task;
  }
  async #snapshot(expected) {
    if (!expected || typeof expected.id !== 'string') throw new Error('Workspace reference required');
    const snapshot = await this.#workspaces.read(expected.id);
    if (!snapshot || !same(reference(snapshot), expected)) throw new Error('Workspace revision or checksum conflict');
    return snapshot;
  }
  // First start records the exact workspace reference in the same task CAS.
  async begin({ taskId, taskRevision, workspace, note = 'Initial workspace checkpoint' }) {
    const task = await this.#task(taskId, taskRevision);
    if (task.status !== 'queued' || task.checkpoint !== null) throw new Error('Task is not awaiting first start');
    const snapshot = await this.#snapshot(workspace);
    const started = await this.#ledger.start(taskId, taskRevision, {
      checkpoint: { note, commit: task.baseCommit, workspace: reference(snapshot) },
    });
    return { task: started, snapshot };
  }
  // Call only after an explicit workspace save has succeeded. A failed task CAS
  // never rolls back the saved files; the caller must reconcile independently.
  async record({ taskId, taskRevision, runToken, workspace, note, commit }) {
    const task = await this.#task(taskId, taskRevision);
    if (task.status !== 'running' || task.runToken !== runToken) throw new Error('Stale or inactive run');
    if (!task.checkpoint?.workspace || task.checkpoint.workspace.id !== workspace?.id) throw new Error('Workspace binding conflict');
    const snapshot = await this.#snapshot(workspace);
    const updated = await this.#ledger.checkpoint(taskId, taskRevision, runToken, {
      note, commit, workspace: reference(snapshot),
    });
    return { task: updated, snapshot };
  }
  // Does not change either store. A missing or corrupt workspace never counts
  // as a match; storage errors are surfaced rather than converted into success.
  async inspect(taskId) {
    const task = await this.#ledger.get(taskId);
    if (!task) return { status: 'missing-task' };
    const expected = task.checkpoint?.workspace;
    if (!expected) return { status: 'unbound', task };
    const snapshot = await this.#workspaces.read(expected.id);
    if (!snapshot) return { status: 'missing-workspace', task, expected };
    return { status: same(expected, reference(snapshot)) ? 'matched' : 'diverged', task, expected, actual: reference(snapshot) };
  }
  // Only explicitly paused/failed tasks may resume, after exact checkpoint
  // matching. No execution, approval restoration or automatic retry occurs.
  async resume({ taskId, taskRevision }) {
    const task = await this.#task(taskId, taskRevision);
    if (!['paused', 'failed'].includes(task.status)) throw new Error('Task is not resumable');
    const snapshot = await this.#snapshot(task.checkpoint?.workspace);
    const started = await this.#ledger.start(taskId, taskRevision);
    return { task: started, snapshot };
  }
}
