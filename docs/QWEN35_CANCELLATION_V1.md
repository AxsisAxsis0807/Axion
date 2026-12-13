# Qwen3.5 cooperative cancellation v1

Status: narrow adapter-only control-flow verification with runtime doubles. Base e267332622cb8f63759b51d5b83bbaea181fa4ab. No dependency, workflow, Engine, artifact manifest or model selection change.

## Contract

propose accepts optional same-realm AbortSignal; pre-aborted requests fail before runtime import. Invalid signals fail closed. Check cancellation after load, before/after tokenization, before generation and before returning parsed output. Loading and tokenization are not forcibly interrupted: the existing exclusive reservation stays held until pending work settles. A successfully loaded but unused model can be reused after pre-generation cancellation. The runtime's StoppingCriteria subclass observes the signal per generated step; if a supplied signal cannot be supported because the runtime API is absent, reject before generation. If generate returns after cancellation, discard even valid JSON and dispose the model using the existing failed-generation lifecycle path. No early release via Promise.race. Failed cleanup blocks the adapter and preserves both errors. If runtime generation itself rejects during cancellation, retain that failure rather than mislabel it as a clean cancellation. Cancellation after normal generation during synchronous decode suppresses the proposal. No automatic retry.

Verified upstream Transformers.js 4.3.2 source: packages/transformers/src/generation/stopping_criteria.js blob 55b2b77288801b5b8b7ea8db733e07ca44772265 defines StoppingCriteria and its per-sequence boolean contract, packages/transformers/src/transformers.js blob e92689ee13645dfbf9d7acbf8b7d372816216183 exports it, packages/transformers/src/models/modeling_utils.js blob 6973b627ca1b4a46b6d2b36ac040c26543886fe3 passes stopping criteria to generation loop and breaks on all-sequence stop. Actual runtime not executed.

## Local evidence

Node v22.16.0; working subset /mnt/data/axion-cancel-v1. All copied files' Git blob hashes checked against preceding known evidence. Prior adapter 562c785e64e11a33b68b0ce26bee4de429c16257; repaired adapter 075bcdc6f37da157b2ff6d9d18af3ac9c8b73dc7; new tests 2ccb05b4978c4e3ed10d554f7414d446c653dba6; repaired code and tests match remote readback.

- node --test test/*.test.mjs on baseline subset before new tests: 41/41 PASS.
- node --test test/qwen35-cancellation.test.mjs on old adapter: 2 pass, 8 fail, zero cancel/skip. Same tests on repaired adapter: 10/10 PASS.
- node --test test/*.test.mjs on repaired subset: 51/51 PASS, zero fail/cancel/skip (10 adapter, 15 artifact, 8 generation guard, 8 lifecycle, 10 cancellation).
- node --check src/models/qwen35-browser-adapter.mjs: exit 0.
- Synthetic test promises control ordering; runtime stopping criterion is a double exercised directly. No real GPU or model execution.

## Limits and next task

This is cooperative cancellation, not guaranteed immediate interruption. A download, model initialization, tokenization, kernel, or disposal promise that stalls may hold the slot indefinitely. No claim of GPU memory reclamation. Direct adapter API only; AxionEngine and UI do not yet forward a signal. Durable task checkpoint, OS suspension/reload, cross-tab coordination and stale approval invalidation require separate integration and recovery tests. Raw load() model access remains a bypass for trusted callers. Actual graph/revision/weights/license and exact runtime bytes still unverified. Full repository regression, Engine-specific 20 tests, real model, WebKit/iPhone and independent 10-round audit pending. No Actions, new PR, deployment, merge or model download. Next: cancellation propagation through Engine without stale draft publication, then durable recovery/integration gates. Lesson candidate, not promoted.
