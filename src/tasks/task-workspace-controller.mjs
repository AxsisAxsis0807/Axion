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
  // Review the exact before/after file contents. Only the retained previous
  // revision is available in v1; never invent a baseline or overwrite files.
  async reviewReconciliation({ taskId, taskRevision }) {
    const task = await this.#task(taskId, taskRevision);
    if (!['paused', 'failed'].includes(task.status)) throw new Error('Task must be paused or failed');
    const from = task.checkpoint?.workspace;
    if (!from) throw new Error('Workspace reference required');
    const current = await this.#workspaces.read(from.id);
    if (!current || current.revision <= from.revision) throw new Error('No newer workspace to reconcile');
    const previous = await this.#workspaces.readPrevious(from.id);
    if (!previous || !same(reference(previous), from) || current.revision !== previous.revision + 1) {
      throw new Error('Exact baseline unavailable; reconciliation blocked');
    }
    const paths = [...new Set([...Object.keys(previous.files), ...Object.keys(current.files)])].sort();
    const changes = paths.flatMap(path => {
      const before = Object.hasOwn(previous.files, path) ? previous.files[path] : null;
      const after = Object.hasOwn(current.files, path) ? current.files[path] : null;
      return before === after ? [] : [{ path, before, after }];
    });
    const payload = { schemaVersion: 1, taskId, taskRevision, from: reference(previous), to: reference(current), changes };
    if (!globalThis.crypto?.subtle) throw new Error('Web Crypto unavailable');
    const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payload)));
    const reviewHash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
    return { ...payload, reviewHash };
  }
  // Caller must supply the hash from a human-reviewed proposal. Recompute
  // from storage, never trust caller-supplied changes. No execution is started.
  async approveReconciliation({ taskId, taskRevision, reviewHash }) {
    if (typeof reviewHash !== 'string' || !/^[a-f0-9]{64}$/.test(reviewHash)) throw new Error('Explicit reconciliation approval required');
    const review = await this.reviewReconciliation({ taskId, taskRevision });
    if (review.reviewHash !== reviewHash) throw new Error('Reconciliation approval mismatch');
    await this.#snapshot(review.to);
    return this.#ledger.reconcileWorkspace(taskId, taskRevision, {
      from: review.from, to: review.to, reviewHash,
    });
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
