/**
 * Model-independent local validation request/evidence contract.
 * Does not execute code, dispatch jobs, authenticate a runner or grant approval.
 * The trusted controller must verify freshness immediately before execution
 * and again before using evidence; these reads are not a transactional lock.
 */
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/;
const HASH = /^[a-f0-9]{64}$/;
const SUITES = Object.freeze(['workspace-static', 'game-logic', 'tool-logic']);
const OUTCOMES = new Set(['passed', 'failed', 'timed-out', 'cancelled', 'error']);
const CHECK_STATES = new Set(['passed', 'failed', 'not-run']);

function id(value, name) {
  if (typeof value !== 'string' || !ID.test(value)) throw new Error('Invalid ' + name);
  return value;
}
function integer(value, min, max, name) {
  if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error('Invalid ' + name);
  return value;
}
function hashValue(value) {
  if (typeof value !== 'string' || !HASH.test(value)) throw new Error('Invalid checksum');
  return value;
}
function exactKeys(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value)) ||
      Object.keys(value).length !== keys.length || !keys.every(k => Object.hasOwn(value, k))) {
    throw new Error('Unexpected contract fields');
  }
}
function workspaceRef(value) {
  exactKeys(value, ['id', 'revision', 'checksum']);
  return { id: id(value.id, 'workspace id'), revision: integer(value.revision, 0, Number.MAX_SAFE_INTEGER - 1, 'workspace revision'), checksum: hashValue(value.checksum) };
}
function same(a, b) {
  return a?.id === b?.id && a?.revision === b?.revision && a?.checksum === b?.checksum;
}
function reference(snapshot) {
  return workspaceRef({ id: snapshot.id, revision: snapshot.revision, checksum: snapshot.checksum });
}
async function digest(payload) {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto unavailable');
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(payload)));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}
function payload(value) {
  exactKeys(value, ['schemaVersion', 'requestId', 'taskId', 'taskRevision', 'attempt', 'workspace', 'suite', 'timeoutMs', 'execution', 'network', 'spending']);
  if (value.schemaVersion !== 1 || value.execution !== 'local' || value.network !== 'denied' || value.spending !== 'denied') throw new Error('Unsupported execution policy');
  if (!SUITES.includes(value.suite)) throw new Error('Unknown validation suite');
  return {
    schemaVersion: 1, requestId: id(value.requestId, 'request id'),
    taskId: id(value.taskId, 'task id'),
    taskRevision: integer(value.taskRevision, 0, Number.MAX_SAFE_INTEGER - 1, 'task revision'),
    attempt: integer(value.attempt, 1, 5, 'attempt'),
    workspace: workspaceRef(value.workspace), suite: value.suite,
    timeoutMs: integer(value.timeoutMs, 100, 120_000, 'timeout'),
    execution: 'local', network: 'denied', spending: 'denied',
  };
}
export async function verifyRequest(request) {
  exactKeys(request, ['payload', 'requestHash']);
  const normalized = payload(request.payload);
  if (hashValue(request.requestHash) !== await digest(normalized)) throw new Error('Execution request hash mismatch');
  return { payload: normalized, requestHash: request.requestHash };
}

export class ExecutionContract {
  #ledger;
  #workspaces;
  constructor({ ledger, workspaces } = {}) {
    if (typeof ledger?.get !== 'function' || typeof workspaces?.read !== 'function') throw new Error('Task and workspace readers required');
    this.#ledger = ledger;
    this.#workspaces = workspaces;
  }
  async #active(taskId, taskRevision, runToken) {
    id(taskId, 'task id');
    const task = await this.#ledger.get(taskId);
    if (!task || task.revision !== taskRevision || task.status !== 'running' ||
        typeof runToken !== 'string' || task.runToken !== runToken) throw new Error('Inactive or stale task');
    const bound = task.checkpoint?.workspace;
    if (!bound) throw new Error('Workspace binding required');
    const snapshot = await this.#workspaces.read(bound.id);
    if (!snapshot || !same(reference(snapshot), bound)) throw new Error('Workspace diverged');
    const latest = await this.#ledger.get(taskId);
    if (!latest || latest.revision !== task.revision || latest.runToken !== runToken || latest.status !== 'running' ||
        !same(latest.checkpoint?.workspace, bound)) throw new Error('Inactive or stale task');
    return { task, snapshot };
  }
  async prepare({ taskId, taskRevision, runToken, suite, timeoutMs = 30_000 }) {
    const { task, snapshot } = await this.#active(taskId, taskRevision, runToken);
    if (!globalThis.crypto?.randomUUID) throw new Error('Secure random UUID unavailable');
    const request = payload({ schemaVersion: 1, requestId: globalThis.crypto.randomUUID(), taskId,
      taskRevision, attempt: task.attempts, workspace: reference(snapshot), suite, timeoutMs,
      execution: 'local', network: 'denied', spending: 'denied' });
    return { payload: request, requestHash: await digest(request) };
  }
  async verifyCurrent(request, runToken) {
    const verified = await verifyRequest(request);
    const p = verified.payload;
    const { task, snapshot } = await this.#active(p.taskId, p.taskRevision, runToken);
    if (p.attempt !== task.attempts || !same(reference(snapshot), p.workspace)) throw new Error('Execution request is stale');
    return { request: verified, snapshot };
  }
}

// Validates the shape and request binding of an external claim, not its truth.
// No stdout, source code, credentials or arbitrary diagnostic text are retained.
// Expected check IDs come from a trusted, versioned suite registry (future).
export async function validateExecutionEvidence(request, evidence, expectedChecks) {
  const verified = await verifyRequest(request);
  if (!Array.isArray(expectedChecks) || expectedChecks.length < 1 || expectedChecks.length > 100) throw new Error('Expected checks required');
  const expected = expectedChecks.map(value => id(value, 'check id'));
  if (new Set(expected).size !== expected.length) throw new Error('Duplicate expected check');
  exactKeys(evidence, ['schemaVersion', 'requestHash', 'outcome', 'durationMs', 'checks']);
  if (evidence.schemaVersion !== 1 || evidence.requestHash !== verified.requestHash) throw new Error('Evidence request mismatch');
  if (!OUTCOMES.has(evidence.outcome)) throw new Error('Invalid outcome');
  const durationMs = integer(evidence.durationMs, 0, 86_400_000, 'duration');
  if ((evidence.outcome === 'passed' || evidence.outcome === 'failed') && durationMs > verified.payload.timeoutMs) throw new Error('Result exceeds timeout budget');
  if (!Array.isArray(evidence.checks) || evidence.checks.length !== expected.length) throw new Error('Incomplete check evidence');
  const seen = new Map();
  for (const check of evidence.checks) {
    exactKeys(check, ['id', 'status']);
    const checkId = id(check.id, 'check id');
    if (!expected.includes(checkId) || seen.has(checkId) || !CHECK_STATES.has(check.status)) throw new Error('Invalid check evidence');
    seen.set(checkId, check.status);
  }
  const checks = expected.map(id => ({ id, status: seen.get(id) }));
  const passed = checks.filter(c => c.status === 'passed').length;
  const failed = checks.filter(c => c.status === 'failed').length;
  const notRun = checks.length - passed - failed;
  if (evidence.outcome === 'passed' && passed !== checks.length) throw new Error('Passing outcome requires all checks passed');
  if (evidence.outcome === 'failed' && (failed === 0 || notRun !== 0)) throw new Error('Failed outcome requires completed checks and a failure');
  return { schemaVersion: 1, requestHash: verified.requestHash, outcome: evidence.outcome,
    durationMs, checks, counts: { passed, failed, notRun }, trust: 'unverified-runner-claim' };
}
