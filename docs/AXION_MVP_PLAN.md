# Axion MVP implementation contract

Status: planning and implementation specification. This document does not imply functionality is implemented.

## Product
Axion is a browser-first AI development platform, initially owner-operated on iPhone Safari, with responsive desktop support. It creates new apps and edits existing GitHub repositories. Design for eventual Free (local-first), Pro (managed cloud), and BYOS (user-owned execution server), but do not implement paid tiers in MVP.

## Immutable Core Rules
1. Never incur charges, enable paid APIs, or deploy to production without explicit user approval.
2. Auto-save project files and task state. Confirm durable writes; if save fails, stop risky operations and report the failure. Browser storage is not guaranteed permanent.
3. Preserve checkpoints and allow recovery after interruption; do not promise background execution when Safari is closed.
4. Enforce approval gates in application logic, including user-specified natural-language checkpoints. Approval applies to the exact reviewed change; invalidate approval if it changes.
5. Never expose credentials in client bundles, repositories, logs, or exports. No production secrets in preview code.
6. No automatic main-branch merges, production releases, or destructive changes. Use task branches and PRs.
7. Isolate untrusted code previews and builds. Do not execute arbitrary project scripts in the application origin.
8. Track actual tests performed and their results. Never report unexecuted tests as passed.
9. Bound retries, runtime, token consumption, and API use; stop safely if exhausted. No silent model substitution in Manual mode.
10. Use scoped GitHub authorization and conflict detection; never overwrite remote changes blindly.
11. Log significant AI edits, approvals, and external actions; keep owner-only learning data separate from project secrets.
12. Preserve project portability: standard source files and export, not proprietary lock-in.

## Initial MVP P0
- React + TypeScript + Vite, mobile-first layout (tabbed phone, split desktop), accessible controls.
- New local project, file tree, editor, create/rename/delete files with safe confirmation, IndexedDB auto-save and reload/recovery.
- Import/export portable ZIP (exclude secrets and local tokens).
- Lightweight, sandboxed HTML/CSS/JS preview; explicitly document unsupported build environments.
- AI provider adapter interface; integrate one provider only after checking applicable age eligibility, terms, actual free quota, and secret-handling requirements. If no eligible provider is available, keep a working local editor and clearly mark AI as not connected; do not fake AI output.
- Structured proposed edits with per-file base revision/hash, diff preview, validation, atomic application/checkpoint.
- GitHub repository import and task-branch commit/PR, subject to secure authentication and approval gates. Never push to main automatically.
- Basic task planner, relevant-file context selection, bounded repair (max 3 attempts), test reporting, task status, and resource budget controls.

## Future roadmap (architectural interfaces only in P0)
Smart Auto/Priority/Manual model routing, owner-only learning, independent reviewer, advanced Smart Context, Specification Guardian, Regression Hunter, Project Intelligence Map, Issue-to-PR, Visual-to-Code, Screenshot-to-Fix, Branch Lab, Design Studio, Error Detective, Test Generator, Preview Matrix, Security Sentinel, Release Guardian, Extension Hub, Flight Recorder, Axion Builds Axion, managed cloud Pro and BYOS execution, background job queue.

## Implementation sequence
A. Establish scaffold, responsive UI, local storage and file operations; verify npm install/build and persistence.
B. Add safe preview, import/export and edit-diff transaction engine; add automated tests.
C. Implement AI provider interface and only a verified compliant provider, with a secure key boundary; validate real AI editing.
D. Add scoped GitHub import/branch/commit/PR and explicit approval; test failure and conflict paths.
E. Run regression and security checks; verify on real iPhone Safari, report limitations.

## Acceptance and reporting
For each phase report changed files, commands actually run, pass/fail, security issues, and remaining work. Never claim a feature is complete based on mock data alone. Work exclusively on feat/axion-mvp-foundation or a derived feature branch. Create PR for review; do not merge or deploy without owner approval.
