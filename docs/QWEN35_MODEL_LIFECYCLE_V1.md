# Qwen3.5 failed-generation lifecycle v1

Status: locally verified narrow adapter control-flow repair, not actual GPU cleanup or inference acceptance. Base cb14a34f1252a71ff802b9831f16b0be9d12e158. No dependency, workflow, Engine, model choice or artifact verification changes.

## Cause and fix

A rejected model.generate previously left the cached model available for reuse. Its runtime state after a failure is unknown. The generation guard only reserved a JS slot. Before releasing that slot, invalidate the cached model and await its dispose method. During disposal, explicit load rejects and competing propose remains rejected by the existing guard. Only after successful disposal may an explicit subsequent load/propose create a new model. A missing dispose method or rejected disposal permanently blocks the same adapter instance, preserving the original generation error and disposal error in AggregateError. No automatic retry. Errors before generate and malformed decoded JSON after a completed generate retain existing behavior; they do not trigger this specific failure cleanup path.

Upstream Transformers.js 4.3.2 packages/transformers/src/models/modeling_utils.js (blob 6973b627ca1b4a46b6d2b36ac040c26543886fe3, lines 244–258) defines dispose() as calling session.release where available and awaiting Promise.all. This verifies the API contract exists, not actual memory reclamation, completeness of release hooks, or GPU recovery.

## Evidence

Node v22.16.0. Local working copy /mnt/data/axion-model-lifecycle derived from previous verified subset. Before adapter blob 16c79523f8de3bb9bc3c51390f93272a3b331df3. New adapter 562c785e64e11a33b68b0ce26bee4de429c16257, updated existing guard tests 23b1cdd5b91e64f11798485162c350d5290f7801, new lifecycle tests 3aa07a3ca93cfd4b85a50e5ac03ca7b6c3932bce: all match actual local execution and GitHub readback.

- node --test test/qwen35-model-lifecycle.test.mjs: before 3 pass, 5 fail, exit 1; after 8 pass, 0 fail, exit 0. No cancellations/skips.
- node --test test/*.test.mjs: retrieved subset 41/41 PASS, zero fail/cancel/skip, exit 0 (10 adapter + 8 guard + 15 artifact + 8 lifecycle).
- node --check src/models/qwen35-browser-adapter.mjs: exit 0.

New tests exercise asynchronous and synchronous generation failure, new model identity on explicit retry, held cleanup barrier, missing/failed disposal, preservation of both errors, healthy reuse, and no unnecessary disposal for tokenization failure or invalid JSON. Existing guard test double now implements dispose and asserts fresh initialization after generation rejection. Model and disposal doubles only; no actual ONNX session was created. No whole repository regression, Engine-specific 20 tests, build, physical device, real inference, or independent audit in this task.

## Remaining gates / lesson candidate

Invalidate a failed cached resource before cleanup awaits; hold ownership through settlement; fail closed when release is unknown; retain distinct failure causes. Successful dispose promise is not a measurement of available GPU memory. Stalled generation/disposal, partial allocation during failed initial model load, tensor lifetime management, direct access to raw model from existing load(), separate adapters/tabs, OS suspension and durable checkpoint recovery are outside this patch. Do not claim guaranteed recovery or reset a blocked adapter to bypass cleanup. Actual runtime/OS resource measurements and a reviewed cancellation contract remain required. Artifact pinning and runtime-byte binding remain open. No Actions, new PR, main merge or deployment. Next: interruption/cancellation contract with explicit cleanup evidence, then integration/real-model gates. Learning candidate only, no verified case promotion.
