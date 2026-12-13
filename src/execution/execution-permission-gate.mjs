import { WorkerStaticValidator } from './worker-static-validator.mjs';
import { STATIC_SUITE_VERSION, STATIC_CHECK_IDS } from './static-rules.mjs';
import { verifyRequest } from './execution-contract.mjs';

const TTL_MS = 120_000;
const MAX_PENDING = 16;
const POLICY_VERSION = 'static-only-v1';

async function hashReview(review) {
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(review)));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}

function assertAllowed(request) {
  const p = request.payload;
  if (p.suite !== 'workspace-static' || p.execution !== 'local' ||
      p.network !== 'denied' || p.spending !== 'denied') {
    throw new Error('Execution denied: only fixed local static checks supported');
  }
}

// Trusted application/controller only. Not a sandbox or user authentication.
// Approval is a one-use in-memory review binding, never a code-edit approval.
export class ExecutionPermissionGate {
  #contract;
  #validator;
  #pending = new Map();
  #active = false;

  constructor({ contract, workerFactory } = {}) {
    if (typeof contract?.verifyCurrent !== 'function') throw new Error('Execution contract required');
    this.#contract = contract;
    this.#validator = new WorkerStaticValidator({ contract, workerFactory });
  }

  #prune() {
    for (const [id, entry] of this.#pending) {
      if (performance.now() >= entry.deadline) this.#pending.delete(id);
    }
  }

  async prepareReview({ request, runToken } = {}) {
    const canonical = await verifyRequest(request);
    assertAllowed(canonical);
    await this.#contract.verifyCurrent(canonical, runToken);
    const review = {
      policyVersion: POLICY_VERSION,
      reviewId: globalThis.crypto.randomUUID(),
      requestHash: canonical.requestHash,
      taskId: canonical.payload.taskId,
      taskRevision: canonical.payload.taskRevision,
      attempt: canonical.payload.attempt,
      workspace: canonical.payload.workspace,
      suiteVersion: STATIC_SUITE_VERSION,
      checkIds: [...STATIC_CHECK_IDS],
      timeoutMs: canonical.payload.timeoutMs,
      permission: {
        readWorkspaceText: true, executeGeneratedCode: false,
        writeWorkspace: false, network: false, spending: false,
        externalExecution: false,
      },
      validityMs: TTL_MS,
    };
    const approvalHash = await hashReview(review);
    this.#prune();
    if (this.#pending.size >= MAX_PENDING) throw new Error('Pending review limit');
    const deadline = performance.now() + TTL_MS;
    this.#pending.set(review.reviewId, { canonical, approvalHash, deadline });
    return { ...structuredClone(review), approvalHash };
  }

  revoke(reviewId) {
    this.#prune();
    return this.#pending.delete(reviewId);
  }

  revokeAll() {
    const count = this.#pending.size;
    this.#pending.clear();
    return count;
  }

  async runApproved({ reviewId, approvalHash, runToken, signal } = {}) {
    this.#prune();
    const entry = this.#pending.get(reviewId);
    if (!entry || typeof approvalHash !== 'string' || approvalHash !== entry.approvalHash) {
      throw new Error('Missing, expired or invalid execution approval');
    }
    if (this.#active) throw new Error('Approved validation already active');
    // Consume before any await. A failed or cancelled dispatch needs new review.
    this.#pending.delete(reviewId);
    this.#active = true;
    try {
      assertAllowed(entry.canonical);
      await this.#contract.verifyCurrent(entry.canonical, runToken);
      if (performance.now() >= entry.deadline) throw new Error('Execution approval expired');
      const result = await this.#validator.run({ request: entry.canonical, runToken, signal });
      return { reviewId, approvalHash: entry.approvalHash, policyVersion: POLICY_VERSION, result };
    } finally {
      this.#active = false;
    }
  }
}
