# Engine proposal cancellation v1

Status: narrow in-memory proposal control-flow repair tested locally. Base 7fd8a05ed812ca614a323a0b3b01c06bdaa45b53. No model adapter, approval/apply implementation, dependencies, UI, storage or CI changes.

## Cause and fix

The adapter supports cooperative cancellation, but AxionEngine.propose previously ignored a supplied signal and could publish a draft after cancellation, including when a model ignores a stop request or a digest is pending. Accept optional same-realm AbortSignal, reject invalid or already aborted signals before adapter invocation, pass the original signal along with scoped file context, and check cancellation before invocation, after the adapter settles, before hashing and immediately after hashing before draft registration. Preserve input shape for existing callers without a signal. Preserve original runtime or cleanup rejection rather than masking it as a clean abort. A cancelled in-flight proposal returns no approval hash or draft and publishes no proposal-created audit entry. The synchronous draft registration remains the completion boundary. No early Promise.race cancellation or automatic retries.

## Evidence

Node v22.16.0. Local working subset /mnt/data/axion-engine-cancel-v1 copied from preceding cancellation subset. Verified Git blob identities: prior Engine f4f0123ff9b5c902bbdd4182b0fd5fbda04293a7; repaired Engine fecd0a17abb2372d089385f6188a9942e394cb34; new tests bd12e04180845e90b0d0fc22a87b9e9fd3c588eb. GitHub readback matches executed repaired files.

- node --test test/*.test.mjs (baseline subset): 51/51 PASS.
- node --test test/engine-cancellation.test.mjs (same new tests before repair): 2 pass, 6 fail, zero cancel/skip, exit 1. After repair: 8/8 PASS, exit 0.
- node --test test/*.test.mjs (repaired subset): 59/59 PASS, fail/cancel/skip zero, exit 0. Includes previous adapter 10, artifact verifier 15, generation guard 8, lifecycle 8, cancellation 10, new Engine cancellation 8. This is not the full repository suite; older Engine-specific 20 tests were not rerun here.
- node --check src/core/axion-engine.mjs: exit 0.

New tests cover pre-aborted/invalid signal, exact forwarding and scope, legacy no-signal approval/apply, late response from cancellation-ignoring adapter, cancellation at the completion of actual WebCrypto digest (wrapped with a deterministic abort hook), original aggregate cleanup error, actual Engine and adapter modules together with controlled runtime doubles. The latter holds generation and disposal promises separately, verifies suppression of output and no new proposal before disposal settles, then checks explicit subsequent reinitialization. No actual GPU or model execution.

## Remaining gates and reusable lesson candidate

Cancellation must propagate across module boundaries and be checked again at every asynchronous result publication boundary. A stop request alone is not proof of stopped work. This patch covers proposal creation only; it does not revoke already published drafts, cancel validation/apply, add UI controls, coordinate tabs, force hung downloads/kernels/disposal to stop, or persist cancellation and recovery state across reload. The engine awaits the adapter; a runtime that does not settle remains pending. Real weights/revision/rights/runtime-byte binding, full repo regression/build, WebKit/iPhone, integration and independent ten-round audit remain unverified. No Actions, new PR, main merge or deployment. Next small task: reviewed cancellation of validation/apply and explicit draft invalidation, then integrate with durable task/workspace recovery. No verified learning promotion.
