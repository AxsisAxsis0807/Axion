# Integrated browser foundation smoke v1

Base PR #18 at fc39f60b9fd5a2ec38aa43e26b3cca1184db9301. PR #5/#12 remain unchanged. Test-only additions; no existing application logic modified.

Three independent Chromium scenarios use real IndexedDB task and workspace stores, the actual FoundationController and default real Web Worker. Synthetic fixtures only, no user data or model files. Scenario 1 covers creation, start, save/checkpoint, explicit approval and static validation, pause/reload/resume, and loss of old in-memory approvals. Scenario 2 reproduces the PR #12 two-tab task-start case with both rejection reasons logged, no mock substitution. Scenario 3 dispatches two distinct projects through one controller, checks different actual worker outcomes and source separation; concurrent submission is tested, not measured simultaneous CPU execution. Each scenario runs in a fresh disposable browser context; failure of one does not skip the others. Test exits nonzero if any scenario fails.

Run node scripts/browser-foundation-smoke.mjs using Playwright 1.66.0 with Chromium installed or AXION_PLAYWRIGHT_MODULE absolute index.mjs path. Fixed loopback allowlist, restrictive test CSP, test-only Playwright installed outside runtime dependencies. Standard Actions Ubuntu runner, 8-minute cap, PR-open trigger only. Free-minute availability/account billing settings unverified. No remote runtime dispatch or paid APIs, no automatic retry or main merge.

No claims of physical iPhone, WebKit, restart beyond page reload, crash durability, authenticated UI, arbitrary-code sandbox, actual AI or production build. See docs/FOUNDATION_CONTROLLER_V1.md for mandatory Codex repair/audit gates. Failure logs must be preserved and passed to Codex before integration acceptance.
