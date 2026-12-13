/**
 * Fixed, read-only local text checks. Never imports, evaluates, executes or
 * sends workspace code. This is not a JavaScript parser or runtime sandbox.
 */
import { validateExecutionEvidence } from './execution-contract.mjs';

import { RULES, STATIC_SUITE_VERSION, STATIC_CHECK_IDS } from './static-rules.mjs';
export { STATIC_SUITE_VERSION, STATIC_CHECK_IDS } from './static-rules.mjs';
const yieldTurn = () => new Promise(resolve => setTimeout(resolve, 0));

export class LocalStaticValidator {
  #contract;
  constructor({ contract } = {}) {
    if (typeof contract?.verifyCurrent !== 'function') throw new Error('Execution contract required');
    this.#contract = contract;
  }
  async run({ request, runToken, signal } = {}) {
    const verified = await this.#contract.verifyCurrent(request, runToken);
    const canonical = verified.request;
    if (canonical.payload.suite !== 'workspace-static') throw new Error('Validation suite not implemented');
    const entries = Object.entries(verified.snapshot.files);
    const checks = STATIC_CHECK_IDS.map(id => ({ id, status: 'not-run' }));
    const start = performance.now();
    const elapsed = () => Math.max(0, Math.ceil(performance.now() - start));
    const interrupted = () => signal?.aborted ? 'cancelled' :
      elapsed() > canonical.payload.timeoutMs ? 'timed-out' : null;
    let outcome = interrupted();
    for (let i = 0; i < RULES.length && !outcome; i++) {
      // Yield between bounded checks so a foreground UI can signal cancellation.
      // A synchronous check is not preemptible; no hard deadline is claimed.
      await yieldTurn();
      outcome = interrupted();
      if (outcome) break;
      checks[i].status = RULES[i].test(entries) ? 'passed' : 'failed';
      outcome = interrupted();
    }
    const durationMs = elapsed();
    outcome ??= durationMs > canonical.payload.timeoutMs ? 'timed-out' :
      checks.every(check => check.status === 'passed') ? 'passed' : 'failed';
    // Detect a changed task or workspace before returning any evidence.
    // This remains read-time verification, not a cross-store lock.
    await this.#contract.verifyCurrent(canonical, runToken);
    const evidence = await validateExecutionEvidence(canonical, {
      schemaVersion: 1, requestHash: canonical.requestHash, outcome, durationMs, checks,
    }, STATIC_CHECK_IDS);
    return { suiteVersion: STATIC_SUITE_VERSION, method: 'fixed-local-text-checks', evidence };
  }
}
