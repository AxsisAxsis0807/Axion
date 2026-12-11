# Axion Phase 1: local-first AI control core

Status: **implementation started, not production-ready**.

## Product target
- Initial specialty: games and practical tools, **not general website generation**.
- First milestone: a safe AI workflow capable of reviewing a proposed code edit, running a validation callback, and applying only approved changes.
- AI inference goal: run an appropriate **locally available open-weight model**, then specialize it using reference implementations, tool orchestration, testing and reusable patterns. This is not training a large language model from scratch.
- User-provided remote AI and BYOS are **future opt-in** integrations, not initial dependencies.

## Current implementation
`src/core/axion-engine.mjs` is a browser-compatible state machine for a **locally executed adapter**:
1. Scope context to explicitly allowed paths.
2. Ask the injected adapter for proposed file contents; no network/paid service is called by the core.
3. Reject out-of-scope, duplicate, sensitive-path, oversized or no-op edits.
4. Return the proposal and its SHA-256 approval hash **without modifying files**.
5. Apply only when approval matches, source files have not changed, and the injected validation callback returns `true`.
6. Log proposals, conflicts, validation failures and successful applications.

The included `examples/demo.mjs` is **deterministic test code, not a language model**. No useful general-purpose code generation is implemented yet. The `execution: 'local'` declaration is only an adapter contract, **not proof of local isolation**; auditing and sandboxing real adapters remains required.

## Deliberate omissions
- No paid APIs, unattended API retries, BYOS, background work, GitHub writes, production deployment, or purchase flow.
- No autonomous model weights, model training, embedding/memory database, regression generation, UI design generation, Playwright/multi-device tests, or real project file writes.
- Test callback alone does not verify sandbox isolation or actual device fidelity. Do not claim production code is safe based solely on these tests.

## Next engineering milestones
1. Select and benchmark a legally usable, truly local open-weight coding model against a small game/tool task suite. iPhone hardware support needs separate measurement; do not assume a large coding model runs well in Safari.
2. Build actual local inference adapter and isolate model tool permissions from the application filesystem.
3. Introduce immutable user-reviewed specifications, bounded repair, safe snapshots/durable storage and audit evidence.
4. Add game-focused UI quality evaluation, Monkey Testing, reproducible failure capture, Playwright profiles and **real-device** validation. Emulation never replaces hardware tests.
5. Only then consider user-facing UI, remote workers/BYOS and public distribution.

## Development controls
Keep changes on a feature branch / draft PR, never auto-merge to `main`. The app may use network providers only after explicit user decision and independently verified billing constraints.
