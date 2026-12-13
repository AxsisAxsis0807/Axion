/**
 * Fixed, read-only local text checks. Never imports, evaluates, executes or
 * sends workspace code. This is not a JavaScript parser or runtime sandbox.
 */
import { validateExecutionEvidence } from './execution-contract.mjs';

const SOURCE = /\.(?:[cm]?[jt]sx?|html|css|lua|luau|py|gd|cs)$/i;
const RULES = Object.freeze([
  Object.freeze({ id: 'source-present', test: entries => entries.some(([path, content]) => SOURCE.test(path) && content.trim().length > 0) }),
  Object.freeze({ id: 'no-nul-text', test: entries => entries.every(([, content]) => !content.includes('\0')) }),
  Object.freeze({ id: 'strict-json', test: entries => entries.every(([path, content]) => {
    if (!/\.json$/i.test(path)) return true;
    try { JSON.parse(content); return true; } catch { return false; }
  }) }),
  Object.freeze({ id: 'package-shape', test: entries => {
    const manifest = entries.find(([path]) => path === 'package.json');
    if (!manifest) return true;
    try {
      const value = JSON.parse(manifest[1]);
      if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
      if (Object.hasOwn(value, 'scripts')) {
        if (!value.scripts || typeof value.scripts !== 'object' || Array.isArray(value.scripts) ||
            !Object.values(value.scripts).every(script => typeof script === 'string')) return false;
      }
      return true;
    } catch { return false; }
  } }),
]);
export const STATIC_SUITE_VERSION = 'workspace-static-v1';
export const STATIC_CHECK_IDS = Object.freeze(RULES.map(rule => rule.id));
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
