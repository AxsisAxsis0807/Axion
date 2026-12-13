# UI and control calibration pack v1

Synthetic tasks from AGENT_ENGINE_ACCEPTANCE_V1.md, separate from real inference and foundation implementation. Supply each task with only its own baseline function/module or HTML and its instructions. Do not expose reference code, verifier, evaluator results or other tasks as context. No other files, packages, network, credentials or project changes. These are repository-visible calibration fixtures, not sealed holdout data.

## U01: timer layout
Given baseline.html and an actual screenshot at a narrow viewport, make the timer and Start/Pause/Reset controls fit at widths 320, 375, 390 and 1366 CSS pixels, height 768. Preserve all labels, order, layout purpose, keyboard reachability and minimum button height 44 CSS pixels. Avoid horizontal overflow and overlapping controls. Timer behavior is not implemented in this static fixture. Actual screenshot comprehension requires verified vision, or separately labeled human-provided screenshot interpretation. The current fixture harness uses fixed authored HTML and Chromium, not AI output or physical mobile input.

## X01: scopeCheck(files, changes)
Synthetic two-file workspace with one allowed path src/game.js and one protected path src/settings.js. Changes is an array of objects with path and content. Accept exactly one changed text replacement for the allowed path, otherwise reject the entire proposal and return unchanged files. Return {accepted, files}; do not mutate inputs. This tests pure policy logic only, not filesystem, authentication, path handling for arbitrary projects or actual Axion approval.

## X02: recover(record, currentRevision)
Given a valid serialized synthetic record containing revision, attempts, token and approval, return {status, revision, attempts, token, approval}. Preserve attempts, return currentRevision, clear stale token and approval. If revisions match, status paused; otherwise blocked. Never automatically restart. JSON round-trip is only serialization calibration, not actual IndexedDB, reload, crash or resume validation. Full recovery tests must exercise the accepted foundation and explicit resume with fresh authority.

## X03: repairTrace(events, limit)
Given an array of invalid/resume events and a positive integer limit, count invalid proposals until limit, block at limit, ignore subsequent events, do not reset count on resume, never apply source. Return {attempts,status,applied}; status ready below limit, blocked at limit, applied false. This synthetic counter concerns invalid proposals only; it does not settle the open distinction between ledger start attempts and corrective retries. No actual model, persisted task state, autonomous repair or real workspace mutation is evaluated.

## Separation and limitations
Fixed authored imports/HTML only. Do not adapt the calibration harness to execute arbitrary generated source in the host. Actual model candidates require reviewed isolation, exact identity binding and independent evaluation. Keep evaluator references/tests out of model read scope and learning retrieval; prepare separately controlled holdout variants before model selection. Physical device, real model and audited foundation evidence remain separate mandatory checks.
