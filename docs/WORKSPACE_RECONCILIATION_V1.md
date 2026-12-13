# Workspace reconciliation v1

Experimental parallel development on PR #8 (2cd8419c57dd917519528e3e5881b2608a8fce79). Codex model PR #5 untouched.

- A paused or failed task whose workspace has advanced by one revision can review exact before/after file contents when its original snapshot is still retained and verified. Review includes additions, changes and removals, exact task revision, both workspace references, and a SHA-256 review hash.
- Approval must explicitly supply the hash of the reviewed payload. Controller recomputes the payload from storage, checks the current snapshot again and applies a task revision CAS. Old approvals, unavailable baselines, wrong hashes and cross-project transitions fail closed.
- Approval changes only task metadata; the previous reference and review hash are retained in lastReconciliation (latest receipt only). It never overwrites workspace files, restarts execution, restores code-edit approval, or resets attempt limits. Resume remains a separate checked operation.
- v1 retains only current and previous workspace snapshots. When the task baseline is no longer retained, reconciliation is blocked; do not guess a diff or discard newer files. A future history/export facility is required to handle older baselines.
- The hash binds content, not identity or authorization. Only the trusted caller may invoke approval after genuine user review; UI and authentication are not implemented. The low-level ledger is not a security boundary. Separate databases are not jointly transactional: a later workspace edit may produce divergence, which resume must detect. No execution-time locking is claimed.
- No network, external runtime, billing, new dependencies, model modifications, or main merge. Node tests use actual task/workspace modules with deterministic memory stores. Actual IndexedDB/browser/iPhone tests and independent Codex audit remain required.

Next: browser-backed persistence tests and a model-independent execution request/evidence contract before external adapters. No remote execution or provisioning without separate authorization.
