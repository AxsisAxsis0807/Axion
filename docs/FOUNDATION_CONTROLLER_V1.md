# Foundation controller v1

Base PR #17 at 0784e8891768854ce9292ce7eaee00adae476385. PR #5/#12 untouched. Adds a trusted programmatic foreground facade over the existing task ledger, revisioned snapshots, binding/reconciliation, execution contract and permission-gated validation queue. No UI, model inference, arbitrary code runtime, external execution, paid provider, deployment or new dependencies.

The facade receives explicit task and workspace stores; no implicit IndexedDB initialization. Caller creates workspace/task separately, begins with an exact reference, saves explicit edits and checkpoints, prepares a fixed static validation review, then separately approves it. Validation never completes the task or certifies source correctness. Per-instance project locks protect overlapping facade operations; pending/queued/active validation blocks same-project edits and pause/resume through this facade until cancelled or settled. Default concurrency one (optional two); underlying queue capacity unchanged.

Save and checkpoint are separate store operations. Validate checkpoint metadata before saving; if saving succeeds but checkpoint cannot be confirmed, return saved-checkpoint-unconfirmed and keep saved source. Explicit inspect/pause/review/approve/resume permits reconciliation only against an available exact baseline. No rollback, automatic reconciliation or automatic execution. These checks are not atomic across stores, tabs or bypassing callers. Approvals and queue remain in memory, lost on recreation; this does not stop an outstanding worker in another instance. Actual interrupted-worker recovery remains a separate operator responsibility.

Eight integration tests use real controller/ledger/workspace/approval/queue modules with memory stores and an actual Node worker-thread bridge for the successful validation path. Not IndexedDB, iPhone, WebKit or real model evidence. No new runtime dependencies.

## Codex handoff acceptance gates

- Preserve exact baseline and head SHAs, separate Draft PRs, known failing evidence and original requirements. Do not main-merge or silently waive failures.
- Repair PR #12 actual IndexedDB two-tab task start failure (zero successful starts rather than one); inspect both rejection reasons first. Integrate only verified compatible changes. Run all eight persistence checkpoints, including reload/restart, recovery and rollback. Test actual WebKit and iPhone separately; lack of hardware must be reported.
- Inspect save/checkpoint partial success, cross-tab conflicts, stale authorization, queue expiry/cancellation, worker cleanup, approval provenance, bounded attempts and storage limits. Reproduce before repair, retain diffs and regression tests; record learning evidence in Development-Hub after verification.
- Run complete Node regressions and genuine browser integration; add real two-project worker scheduling, application workflow and production build evidence. Existing four Chromium worker checks are separate from storage. Do not promote synthetic fixtures to actual device/model evidence.
- Audit ten distinct rounds covering specifications, state machines, storage/transaction boundaries, concurrency, approval/security, execution/cleanup, error recovery, privacy/cost, browser/device and final regression/integration. Fix and re-run affected tests; record exact commands, results, commits, unresolved gaps and severity. No fabricated round counts.
- PR #5 real-model feasibility is an independent gate before claiming actual AI development. Retain no-spending/no-fallback requirements. Arbitrary-code sandbox, authenticated UI and full development features remain outside this facade.
- Foundation approximately 80% is a planning target, not a measured score. Mandatory evidence and zero unresolved critical data-loss/security defects gate transition. Codex handoff is not itself an approval or launch decision.

Next: integrated browser test of this facade, then explicit handoff to Codex for combined repairs and audit, with any remaining foundation gaps tracked.
