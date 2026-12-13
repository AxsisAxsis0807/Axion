# Workspace snapshots v1

Experimental, model-independent. Base PR #6, 9a2c46aa4392e89eccd6a4074c40d3dfb5abd277. No existing files or PR #5 model files changed.

- Per-project local text snapshots, atomic revision compare-and-set via the existing IndexedDB adapter in a separate database.
- Each accepted edit call persists all current text files before reporting success. Callers must await it, retain unsaved user input on errors, and handle stale revisions rather than silently retrying. UI/controller wiring is not included.
- Read current or previous revision after reload. Explicit restore creates a new revision, retaining the old current version as the previous snapshot. No ordinary deletion API, no external filesystem writes.
- SHA-256 detects payload corruption; it is not authentication, encryption, or protection from an attacker who can rewrite same-origin storage. Previous snapshot can be read after current payload corruption but automatic overwrite/recovery of a corrupt record is prohibited.
- Limits: 200 text files, 100,000 UTF-16 code units per file, 2,000,000 total code units. Only current and immediately previous snapshots retained. Binary assets, full Git history, export/backup, secrets storage, approval restoration, remote synchronization, and project listing are not implemented.
- Path checks reject traversal, sensitive path names and case/file-directory collisions. Do not store secrets in source content; path checks do not detect all sensitive content. No new dependencies, network calls, model inference, deployment, or automatic spending.
- Run npm test on Node 22. Unit tests use a deterministic atomic storage double. Real browser IndexedDB transaction, reload, cross-tab, storage eviction and iPhone Safari tests remain required; no claim of crash-proof storage.
- Next: browser-backed tests and task/workspace controller integration with explicit approval handling. Codex independently reviews and repairs defects. Keep Draft, no main merge.
