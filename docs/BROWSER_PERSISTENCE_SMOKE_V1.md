# Browser persistence smoke v1

Base PR #11, 2b8d69f9ec297cf6ea50bb01814ca420817065dc. Codex PR #5 untouched. Adds only a test harness and a narrowly triggered GitHub Actions workflow.

Run node scripts/browser-persistence-smoke.mjs with Playwright 1.66.0 and its installed Chromium, or use AXION_PLAYWRIGHT_MODULE to specify the absolute path of playwright/index.mjs. The CI installs only the browser harness in RUNNER_TEMP; no model files or project dependencies are installed. Standard Ubuntu runner, eight-minute job cap, PR-open trigger only, no automatic retry. Account free-minute availability and spending settings are not established by the code.

Eight checkpoints: real IndexedDB creation and project isolation; two-tab task-start conflict; two-tab workspace-write conflict with previous revision; page reload; browser process restart with the same disposable persistent profile; explicit interrupted-task recovery with revoked token; fixed local text checks; rollback with stale request/resume rejection. Synthetic fixtures only. The local HTTP server is loopback-only and serves a fixed allowlist. The test deletes only its own newly created temporary profile on exit.

This exercises actual desktop Chromium IndexedDB and Web Crypto, not a memory storage double. It does not test iPhone Safari, WebKit, eviction, quota exhaustion, abrupt OS/power loss, long-term durability, generated code execution, or sandbox isolation. Browser restart is orderly and profile-local, not crash recovery. No new app runtime dependencies, remote project-code execution, paid service, BYOS, or main merge. CI results must be checked before claiming success. Independent Codex audit pending.
