# Engine validation race: independent takeover repair

Status: locally reproduced and fixed in narrow branch; independent review, full regression, and integration pending. 2026-12-13.
Baseline PR #5 `1657a5a06eb8ba2d05ed7c7b755cbd8abff9c758`; baseline engine blob e7ff8a33157aa6750677e849b34852f3fb99c7e1. Codex local commits 3dfc707 and 3cc0ac1 could not be retrieved; this is an independent reconstruction, not an assertion that the patches match. Do not apply both repairs blindly.

## Observed defect and mechanism
Before: apply copies the whole workspace into candidate, awaits the validator, then only compares the changed paths to their before values. A sync to a different path or another disjoint successful apply can change the live workspace during that await. Replacing the entire workspace with the stale candidate loses those changes. Checking only changed paths is insufficient because the validated object is the full workspace. A temporary edit followed by restoration also escapes content-only comparison.

After: a private Symbol identifies the current mutation epoch. Capture it immediately before creating candidate. Any successful apply or content-changing sync rotates it; identical sync is a no-op. After awaiting successful validation, check the epoch and draft identity synchronously before replacing the workspace. Conflict rejects without overwriting. The prior per-target checks remain. If target paths remain unchanged, a caller can explicitly retry apply with the same exact-change approval and a new validation of the current candidate under the existing Phase 1 contract. This is not the future whole-base approval contract, durable cross-tab CAS, or identity authentication. Do not reuse a stale passing test result.

## Actual local evidence
Node v22.16.0; locally reconstructed original source and original test file Git blob hashes matched remote:
- original engine e7ff8a33157aa6750677e849b34852f3fb99c7e1
- original engine test 2f293c67f130918666ad8f6918310c0a567a5f93
- repaired engine f4f0123ff9b5c902bbdd4182b0fd5fbda04293a7
- new race tests fa50e3871d3906a2644067aa22c735c9d50f8f6b
Commands: node --test test/engine-validation-race.test.mjs (before 2 pass, 4 fail, exit 1; after 6 pass, 0 fail, exit 0); node --test test/*.test.mjs (only the two retrieved/authored Engine files in local working copy; 20 pass, 0 fail, 0 skipped, exit 0); node --check src/core/axion-engine.mjs (exit 0).
Four reproduced failures: unrelated sync, new file, change/restore, disjoint concurrent apply. Same-content sync and target change tests pass both before/after. Existing 14 Engine tests pass after repair. Deterministic model doubles, no actual inference. No Actions invocation, full repository regression, browser/device, build, or 10-round audit performed.

## Reusable lesson candidate (not promoted)
For asynchronous validation followed by full-state replacement, check identity/version of all state included in validation, not just edited fields. Use non-reused mutation identities or durable CAS across storage boundaries. Merging a stale candidate into a newer snapshot without rerunning dependent checks can preserve files yet invalidate test evidence. In-memory epoch only protects this instance's tracked writes; external tabs, other processes, mutable nested objects, and storage transactions require their own authoritative revisions. Record old/new snapshots and reproduce a concurrent mutation using controlled promises, not timing sleeps. Independent review required before retrieval promotion.

## Next
Integrate only after comparison with Codex repair and foundation audit. PR #5 model loading remains unresolved. Existing workflow/billing controls unchanged; no PR opening or Actions until owner confirms allowance and overage protection. Main unchanged.
