# Task/workspace binding v1

Status: experimental parallel development, base PR #7 at 370b7ade7e613a93809a8f429a0c93a7b53ef084. Model PR #5 unchanged.

- Task checkpoint now optionally includes workspace ID, revision and SHA-256 checksum. Legacy checkpoints remain readable.
- First start through TaskWorkspaceController verifies an explicitly selected snapshot and atomically records its reference in the task store. A task binding cannot be erased, moved to another project, or moved backward by the checkpoint API.
- Save workspace edits through WorkspaceSnapshots first, then explicitly record a verified snapshot with the active task token/revision. A checkpoint failure must not discard saved work. Inspect reports divergence; no silent rebinding or rollback.
- Explicitly paused/failed tasks resume only when the saved workspace reference exactly matches a verified current snapshot. Interrupted workers must first be reconciled by the operator. No execution or approvals are restored.
- Separate IndexedDB databases are NOT jointly transactional. Snapshot verification is at read time, not a lock against later edits. Returned copies are detached. Future execution/approval integration must bind to exact content and revalidate at commit time. A workspace rollback creates a new revision and does not implicitly reauthorize a task; divergent paused tasks need a future explicit reconciliation workflow.
- Git commit is caller-supplied provenance, not evidence that local files match Git. Checksums detect corruption, not hostile storage changes. No private data transmission, paid services, network calls, or new dependencies.
- Node tests exercise actual ledger/snapshot code with deterministic atomic memory stores; actual browser storage and iPhone Safari remain unverified. No main merge; Codex owns independent audit and repairs.
