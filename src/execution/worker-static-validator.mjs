import { STATIC_CHECK_IDS, STATIC_SUITE_VERSION } from './static-rules.mjs';
import { validateExecutionEvidence } from './execution-contract.mjs';

const createWorker = () => new Worker(new URL('./static-worker.mjs', import.meta.url), { type: 'module' });
const notRun = () => STATIC_CHECK_IDS.map(id => ({ id, status: 'not-run' }));

export class WorkerStaticValidator {
  #contract;
  #workerFactory;
  #active = false;
  constructor({ contract, workerFactory = createWorker } = {}) {
    if (typeof contract?.verifyCurrent !== 'function' || typeof workerFactory !== 'function') throw new Error('Invalid worker validator dependencies');
    this.#contract = contract;
    this.#workerFactory = workerFactory;
  }
  async run({ request, runToken, signal } = {}) {
    if (this.#active) throw new Error('Validation already active');
    this.#active = true;
    try {
      const { request: canonical, snapshot } = await this.#contract.verifyCurrent(request, runToken);
      if (canonical.payload.suite !== 'workspace-static') throw new Error('Validation suite not implemented');
      const start = performance.now();
      const elapsed = () => Math.max(0, Math.ceil(performance.now() - start));
      const timeout = canonical.payload.timeoutMs;
      const result = await new Promise((resolve, reject) => {
        let worker, timer, settled = false;
        const finish = (outcome, checks = notRun()) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          signal?.removeEventListener('abort', cancel);
          try {
            if (worker) {
              worker.onmessage = worker.onerror = worker.onmessageerror = null;
              worker.terminate();
            }
          } catch {
            reject(new Error('Worker termination failed'));
            return;
          }
          resolve({ outcome, checks, durationMs: elapsed() });
        };
        const cancel = () => finish('cancelled');
        if (signal?.aborted) { cancel(); return; }
        try {
          worker = this.#workerFactory();
          worker.onmessage = ({ data }) => {
            if (elapsed() > timeout) { finish('timed-out'); return; }
            if (signal?.aborted) { cancel(); return; }
            if (!data || data.requestHash !== canonical.requestHash || data.error ||
                !Array.isArray(data.checks)) { finish('error'); return; }
            finish(data.checks.every(check => check?.status === 'passed') ? 'passed' : 'failed', data.checks);
          };
          worker.onerror = event => { event?.preventDefault?.(); finish('error'); };
          worker.onmessageerror = () => finish('error');
          signal?.addEventListener('abort', cancel, { once: true });
          if (signal?.aborted) { cancel(); return; }
          const remaining = timeout - elapsed();
          if (remaining <= 0) { finish('timed-out'); return; }
          timer = setTimeout(() => finish('timed-out'), remaining);
          worker.postMessage({ requestHash: canonical.requestHash, files: snapshot.files });
        } catch {
          finish('error');
        }
      });
      // Worker startup/transfer/check time is measured; storage checks are outside this budget.
      if ((result.outcome === 'passed' || result.outcome === 'failed') && result.durationMs > timeout) {
        result.outcome = 'timed-out';
        result.checks = notRun();
      }
      await this.#contract.verifyCurrent(canonical, runToken);
      const evidence = await validateExecutionEvidence(canonical, { schemaVersion: 1,
        requestHash: canonical.requestHash, ...result }, STATIC_CHECK_IDS);
      return { suiteVersion: STATIC_SUITE_VERSION, method: 'fixed-worker-text-checks', evidence };
    } finally {
      this.#active = false;
    }
  }
}
