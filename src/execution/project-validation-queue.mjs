import { ExecutionPermissionGate } from './execution-permission-gate.mjs';
import { verifyRequest } from './execution-contract.mjs';
import { DEFAULT_ENVIRONMENT } from './execution-environments.mjs';

const TERMINAL = new Set(['passed', 'failed', 'timed-out', 'cancelled', 'error']);
const MAX_ENTRIES = 24;

// Trusted single-instance foreground scheduler. No persistence, global locks,
// generated-code execution or external service. A queued approval can expire.
export class ProjectValidationQueue {
  #contract;
  #workerFactory;
  #limit;
  #jobs = new Map();
  #projects = new Set();
  #active = 0;
  constructor({ contract, workerFactory, concurrency = 2 } = {}) {
    if (typeof contract?.verifyCurrent !== 'function' ||
        !Number.isSafeInteger(concurrency) || concurrency < 1 || concurrency > 2) {
      throw new Error('Invalid validation queue configuration');
    }
    this.#contract = contract;
    this.#workerFactory = workerFactory;
    this.#limit = concurrency;
  }
  #view(job) {
    return { id: job.id, workspaceId: job.workspaceId, taskId: job.taskId, status: job.status };
  }
  list() { return Array.from(this.#jobs.values(), job => this.#view(job)); }
  async prepare({ request, runToken, environmentId = DEFAULT_ENVIRONMENT } = {}) {
    const canonical = await verifyRequest(request);
    const p = canonical.payload;
    if (this.#jobs.size >= MAX_ENTRIES) throw new Error('Queue capacity reached; forget terminal entries');
    if (this.#projects.has(p.workspace.id)) throw new Error('Project already reserved');
    const job = {
      id: crypto.randomUUID(), workspaceId: p.workspace.id, taskId: p.taskId,
      status: 'preparing', gate: new ExecutionPermissionGate({ contract: this.#contract, workerFactory: this.#workerFactory }),
      runToken, environmentId,
    };
    this.#projects.add(job.workspaceId);
    this.#jobs.set(job.id, job);
    try {
      const review = await job.gate.prepareReview({ request: canonical, runToken, environmentId });
      if (job.status !== 'preparing') {
        job.gate?.revoke(review.reviewId);
        throw new Error('Preparation cancelled');
      }
      job.reviewId = review.reviewId;
      job.approvalHash = review.approvalHash;
      job.status = 'awaiting-approval';
      return { ...this.#view(job), review };
    } catch (error) {
      if (!TERMINAL.has(job.status)) this.#finish(job, 'error');
      throw error;
    }
  }
  approve({ id, approvalHash } = {}) {
    const job = this.#jobs.get(id);
    if (!job || job.status !== 'awaiting-approval' || typeof approvalHash !== 'string' ||
        approvalHash !== job.approvalHash) throw new Error('Invalid queue approval');
    job.status = 'queued';
    const completion = new Promise((resolve, reject) => { job.resolve = resolve; job.reject = reject; });
    this.#pump();
    return completion;
  }
  cancel(id) {
    const job = this.#jobs.get(id);
    if (!job || TERMINAL.has(job.status) || job.status === 'cancelling') return false;
    if (job.status === 'running') {
      job.status = 'cancelling';
      job.abort.abort();
    } else {
      if (job.reviewId) job.gate.revoke(job.reviewId);
      const resolve = job.resolve;
      this.#finish(job, 'cancelled');
      resolve?.({ status: 'cancelled', result: null });
      this.#pump();
    }
    return true;
  }
  forget(id) {
    const job = this.#jobs.get(id);
    return !!job && TERMINAL.has(job.status) && this.#jobs.delete(id);
  }
  #finish(job, status) {
    job.status = status;
    this.#projects.delete(job.workspaceId);
    job.gate = job.runToken = job.approvalHash = job.abort = job.resolve = job.reject = null;
  }
  #pump() {
    while (this.#active < this.#limit) {
      const job = Array.from(this.#jobs.values()).find(entry => entry.status === 'queued');
      if (!job) return;
      this.#active++;
      job.status = 'running';
      job.abort = new AbortController();
      void this.#dispatch(job);
    }
  }
  async #dispatch(job) {
    const resolve = job.resolve, reject = job.reject;
    try {
      const result = await job.gate.runApproved({
        reviewId: job.reviewId, approvalHash: job.approvalHash,
        runToken: job.runToken, environmentId: job.environmentId, signal: job.abort.signal,
      });
      if (job.status === 'cancelling') {
        this.#finish(job, 'cancelled');
        resolve({ status: 'cancelled', result: null });
      } else {
        const status = result.result.evidence.outcome;
        if (!TERMINAL.has(status)) throw new Error('Invalid validation outcome');
        this.#finish(job, status);
        resolve({ status, result });
      }
    } catch {
      const status = job.status === 'cancelling' ? 'cancelled' : 'error';
      this.#finish(job, status);
      if (status === 'cancelled') resolve({ status, result: null });
      else reject(new Error('Validation dispatch failed; new review required'));
    } finally {
      this.#active--;
      this.#pump();
    }
  }
}
