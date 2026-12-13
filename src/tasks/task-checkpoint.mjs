/**
 * Local task ledger. Records progress only; never executes commands, approves
 * edits, or resumes an external job. Storage must provide atomic compareAndSet.
 */
const ID = /^[a-zA-Z0-9][a-zA-Z0-9_-]{2,63}$/;
const SHA = /^[a-f0-9]{40}$/i;
const STATUSES = new Set(['queued', 'running', 'paused', 'failed', 'completed', 'cancelled']);
const FINAL = new Set(['completed', 'cancelled']);
const copy = value => JSON.parse(JSON.stringify(value));
function requireId(id) {
  if (typeof id !== 'string' || !ID.test(id)) throw new TypeError('Invalid task id');
  return id;
}
function text(value, label, max, allowEmpty = false) {
  if (typeof value !== 'string' || value.length > max || (!allowEmpty && !value.trim())) throw new TypeError('Invalid ' + label);
  return value;
}
function revision(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value >= Number.MAX_SAFE_INTEGER) throw new TypeError('Invalid revision');
  return value;
}
function workspaceRef(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid workspace reference');
  const { id, revision: rev, checksum } = value;
  requireId(id);
  revision(rev);
  if (typeof checksum !== 'string' || !/^[a-f0-9]{64}$/.test(checksum)) throw new Error('Invalid workspace checksum');
  return { id, revision: rev, checksum };
}
function makeCheckpoint(value) {
  if (!value || typeof value !== 'object') throw new Error('Invalid checkpoint');
  const { note, commit, workspace } = value;
  return workspace === undefined ? { note, commit } : { note, commit, workspace: workspaceRef(workspace) };
}
function validate(record, id) {
  if (!record || record.schemaVersion !== 1 || record.id !== id || !STATUSES.has(record.status)) throw new Error('Invalid stored task');
  requireId(record.id);
  revision(record.revision);
  text(record.title, 'title', 160);
  if (typeof record.baseCommit !== 'string' || !SHA.test(record.baseCommit)) throw new Error('Invalid base commit');
  if (!Number.isSafeInteger(record.maxAttempts) || record.maxAttempts < 1 || record.maxAttempts > 5 ||
      !Number.isSafeInteger(record.attempts) || record.attempts < 0 || record.attempts > record.maxAttempts) throw new Error('Invalid attempt counters');
  if (record.status === 'queued' && record.attempts !== 0 || record.status !== 'queued' && record.status !== 'cancelled' && record.attempts === 0) throw new Error('Invalid task state');
  if (record.status === 'running') text(record.runToken, 'run token', 80);
  else if (record.runToken !== null) throw new Error('Unexpected run token');
  if (record.checkpoint !== null) {
    if (!record.checkpoint || typeof record.checkpoint !== 'object') throw new Error('Invalid checkpoint');
    text(record.checkpoint.note, 'checkpoint note', 2000);
    if (typeof record.checkpoint.commit !== 'string' || !SHA.test(record.checkpoint.commit)) throw new Error('Invalid checkpoint commit');
    if (record.checkpoint.workspace !== undefined) workspaceRef(record.checkpoint.workspace);
  }
  text(record.reason, 'reason', 500, true);
  return record;
}

export class TaskCheckpointLedger {
  #storage;
  constructor(storage) {
    if (typeof storage?.get !== 'function' || typeof storage?.compareAndSet !== 'function') throw new TypeError('Atomic task storage required');
    this.#storage = storage;
  }
  async get(id) {
    requireId(id);
    const record = await this.#storage.get(id);
    return record == null ? null : copy(validate(record, id));
  }
  async create({ id, title, baseCommit, maxAttempts = 3 }) {
    requireId(id);
    const record = validate({ schemaVersion: 1, id, title, baseCommit, maxAttempts, attempts: 0,
      revision: 0, status: 'queued', runToken: null, checkpoint: null, reason: '' }, id);
    if (!await this.#storage.compareAndSet(id, null, copy(record))) throw new Error('Task already exists');
    return copy(record);
  }
  async #change(id, expectedRevision, update) {
    revision(expectedRevision);
    const current = await this.get(id);
    if (!current || current.revision !== expectedRevision) throw new Error('Task revision conflict');
    if (FINAL.has(current.status)) throw new Error('Task is terminal');
    const next = validate({ ...update(current), revision: current.revision + 1 }, id);
    if (!await this.#storage.compareAndSet(id, expectedRevision, copy(next))) throw new Error('Task revision conflict');
    return copy(next);
  }
  start(id, expectedRevision, { checkpoint } = {}) {
    const initial = checkpoint === undefined ? undefined : makeCheckpoint(checkpoint);
    return this.#change(id, expectedRevision, current => {
      if (!['queued', 'paused', 'failed'].includes(current.status)) throw new Error('Task is not startable');
      if (initial !== undefined && (current.status !== 'queued' || current.checkpoint !== null)) throw new Error('Initial checkpoint only on first start');
      if (current.attempts >= current.maxAttempts) throw new Error('Attempt budget exhausted');
      if (!globalThis.crypto?.randomUUID) throw new Error('Secure random UUID unavailable');
      return { ...current, status: 'running', attempts: current.attempts + 1, runToken: globalThis.crypto.randomUUID(), reason: '', checkpoint: initial ?? current.checkpoint };
    });
  }
  #running(current, token) {
    if (current.status !== 'running' || typeof token !== 'string' || current.runToken !== token) throw new Error('Stale or inactive run');
  }
  checkpoint(id, expectedRevision, token, value) {
    const next = makeCheckpoint(value);
    return this.#change(id, expectedRevision, current => {
      this.#running(current, token);
      const previous = current.checkpoint?.workspace;
      if (previous && (!next.workspace || next.workspace.id !== previous.id ||
          next.workspace.revision < previous.revision ||
          (next.workspace.revision === previous.revision && next.workspace.checksum !== previous.checksum))) {
        throw new Error('Workspace binding conflict');
      }
      return { ...current, checkpoint: next };
    });
  }
  // Metadata-only transition for an explicitly reviewed reconciliation.
  // Caller is the trusted controller; this is not an authentication boundary.
  reconcileWorkspace(id, expectedRevision, { from, to, reviewHash }) {
    const oldRef = workspaceRef(from), newRef = workspaceRef(to);
    if (typeof reviewHash !== 'string' || !/^[a-f0-9]{64}$/.test(reviewHash)) throw new Error('Invalid reconciliation review hash');
    return this.#change(id, expectedRevision, current => {
      const previous = current.checkpoint?.workspace;
      if (!['paused', 'failed'].includes(current.status)) throw new Error('Task must be paused or failed');
      if (!previous || previous.id !== oldRef.id || previous.revision !== oldRef.revision ||
          previous.checksum !== oldRef.checksum || newRef.id !== oldRef.id ||
          newRef.revision <= oldRef.revision) throw new Error('Workspace reconciliation conflict');
      return { ...current, checkpoint: { ...current.checkpoint, workspace: newRef },
        lastReconciliation: { from: oldRef, to: newRef, reviewHash, taskRevision: current.revision } };
    });
  }
  #endRun(id, expectedRevision, token, status, reason) {
    return this.#change(id, expectedRevision, current => {
      this.#running(current, token);
      return { ...current, status, runToken: null, reason };
    });
  }
  pause(id, expectedRevision, token, reason = 'Paused by caller') {
    return this.#endRun(id, expectedRevision, token, 'paused', reason);
  }
  fail(id, expectedRevision, token, reason) {
    return this.#endRun(id, expectedRevision, token, 'failed', text(reason, 'failure reason', 500));
  }
  complete(id, expectedRevision, token) {
    return this.#endRun(id, expectedRevision, token, 'completed', '');
  }
  // Explicit operator recovery only. Does not stop a real worker or replay work.
  // Caller must reconcile any outstanding job before restarting it.
  recoverInterrupted(id, expectedRevision, reason) {
    return this.#change(id, expectedRevision, current => {
      if (current.status !== 'running') throw new Error('No interrupted run to recover');
      return { ...current, status: 'paused', runToken: null, reason: text(reason, 'recovery reason', 500) };
    });
  }
  cancel(id, expectedRevision, reason) {
    return this.#change(id, expectedRevision, current => {
      if (current.status === 'running') throw new Error('Pause or reconcile the running task first');
      return { ...current, status: 'cancelled', runToken: null, reason: text(reason, 'cancel reason', 500) };
    });
  }
}
