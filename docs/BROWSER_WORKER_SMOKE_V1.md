# Browser worker smoke v1

Base PR #13 at 101b55f9940a8f813238c6fa41f43aab848d99c6. PR #5 and failing PR #12 are independent and unchanged.

Runs the production static Worker module in actual desktop Chromium with synthetic in-memory stores to isolate the worker from the known unresolved IndexedDB task-start issue. Four checkpoints: production module and all four rules; malformed JSON; timeout on a fixed fixture that acknowledges receipt but withholds a result; abort after acknowledgment. Last two verify invocation of actual Web Worker terminate(), not OS-level process-exit attestation. Project code remains text; no generated source is evaluated. Test harness uses a loopback allowlist and restrictive CSP; it is not proof of production sandbox isolation.

Run node scripts/browser-worker-smoke.mjs with Playwright 1.66.0 and Chromium, optionally AXION_PLAYWRIGHT_MODULE absolute index.mjs path. CI installs test-only dependency outside app, standard Ubuntu runner, 8-minute cap, PR-open only, no auto retry. Account free-minute availability unverified. No model downloads, paid APIs, external execution or new runtime dependencies.

No IndexedDB recovery, WebKit/iPhone, browser suspension, actual generated code execution or independent audit claim. Results must be verified from CI. No main merge. Before general generated code execution: separately reviewed security boundary, network/storage isolation, resource limits and trusted evidence; PR #12 and model integration gates remain unresolved.
