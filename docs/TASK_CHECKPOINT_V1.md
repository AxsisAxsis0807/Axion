# Task checkpoint foundation v1

Status: experimental, model-independent task metadata. Owner authorized parallel work while Codex owns the real-model repair (PR #5). Base: PR #4 at bacbd45308b20909c3e63bc8e2e5b9e7d845cf0e. No model adapter, approval engine, or PR #5 file changes.

## Contract
- Create task with a stable identifier, title, exact source commit and bounded attempts (default 3, maximum 5).
- Explicit start returns a run token. Every checkpoint and state change requires a current revision; writes use atomic compare-and-set. Separate tabs cannot both claim the same revision when sharing the IndexedDB store.
- Checkpoint stores a short progress note and commit reference; not the actual workspace, credentials, approval hash or model context. Callers should avoid putting confidential data in notes.
- Pause/fail/complete revoke the run token. A resumed attempt consumes one attempt from the budget, including a voluntary pause. Completed/cancelled are terminal.
- Restoring the ledger does not automatically change running tasks. Operator must reconcile the prior job and explicitly recover it before restarting. A stale run token cannot update the ledger, but this does not itself stop external jobs or prevent external side effects.
- IndexedDB writes resolve on transaction completion. No silent volatile fallback; browser storage may still be evicted, and hardware/browser crash durability is not guaranteed.
- This is progress bookkeeping, not an authorization or trust boundary. Stored state and commit references must be independently verified before applying changes. No automatic execution, automatic approval, paid API, remote workers or new dependencies.

## Verification
Run npm test (Node 22). Unit tests exercise the ledger against a deterministic atomic storage double, not actual model inference. Real IndexedDB transaction/reload/multiple-tab tests and iPhone Safari storage eviction/recovery remain required. Next: browser integration, revisioned workspace snapshots, task list and controller integration. No main merge until independent review.

## Changed paths
src/tasks/task-checkpoint.mjs; src/tasks/indexeddb-task-storage.mjs; test/task-checkpoint.test.mjs; docs/TASK_CHECKPOINT_V1.md.
