# Qwen3.5 single-generation guard v1

Status: locally tested narrow concurrency repair candidate; actual model/GPU/device and independent audit not verified.
Base `1bb733d6274cf74a465c4ee5c58a70fbda0df766`. No dependencies, CI, model selection, permission or Engine changes.

## Reproduction and fix

The loader deduplicates initialization but the old proposal path did not reserve a generation slot. Multiple overlapping propose calls could await one load, then tokenize and call generate on the same model concurrently. This is a reproduced control-flow defect with controlled runtime doubles; no claim of actual GPU corruption.

A per-adapter private closure flag is checked and acquired synchronously before the first await in propose. The entire load/tokenization/generation/decoding/JSON parsing sequence is inside try/finally. A rejected overlapping caller cannot release the active caller's slot. Explicit load retains its existing single-flight behavior. The slot is released when the proposal settles, not before. This does not queue, automatically retry, or apply a proposal.

## Evidence

Node v22.16.0, local reconstructed source exact Git blob match. Before adapter d05f5614c507b650f4bfb548ec4a4f7f4c962c27; after 16c79523f8de3bb9bc3c51390f93272a3b331df3; new test 279b7b009adfa6234101297b3b17844b9f1c5720. The two modified/added code blobs match the locally executed files.

- node --test test/qwen35-generation-guard.test.mjs: before 5 pass, 3 fail, exit 1; after 8 pass, 0 fail, exit 0. All three overlapping cold/warm/tokenization tests detect the original defect. Other cases cover load failure, tokenization failure, generation rejection, invalid JSON and shared initialization.
- node --check src/models/qwen35-browser-adapter.mjs: exit 0.
- node --test test/*.test.mjs in retrieved local subset: 33/33 pass, zero fail/cancel/skip. Includes 8 new, 10 prior adapter, 15 artifact verifier tests. Prior adapter test blob 7c7c37bcde698a29b5eff840d7190483be270f33; Engine source f4f0123ff9b5c902bbdd4182b0fd5fbda04293a7; verifier and its tests 0a53d1cf52118482a3f8d3c8d81e804a046005b3 and 0af0395297b523af81d29032e11edc258f895f5c; all match remote base. Engine-specific 20 tests and whole repository regression not rerun in this task.

## Limitations and reusable lesson candidate

Acquire ownership before the first asynchronous suspension and release only from the owner in finally. A shared initialization promise does not make later inference calls exclusive. Separate instances, other tabs, direct use of the model returned by existing load(), and real device resource contention are outside this guard. A hung promise keeps its slot; no termination or timeout is claimed. Generation rejection tests show the JS reservation is released, not that the model is safe to reuse. Actual GPU session disposal, poisoned-model invalidation, cleanup failure handling, cancellation, resource bounds, artifact pinning and inference remain gates. Next small task: explicit model lifecycle and failed-generation disposal with controlled doubles; do not equate disposal promise completion with measured GPU memory recovery.

No actual model downloads, external inference, Actions invocation, deployment, main merge or PR opening. Keep the experimental branch separate until full regression and reviewed integration. No learning-case promotion before independent review.
