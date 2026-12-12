# Agent instructions for Axion (Codex / Freebuff / other code agents)

**Read `docs/AXION_AI_EXECUTION_CONTRACT.md` before planning or changing code.**
Read original applicable project design docs for context; treat legacy generic-builder plans as historical when they conflict with later owner decisions. If the requirements cannot be reconciled safely, raise the conflict for the project owner.

## Current milestone
Build and verify a genuinely local, legally licensed open-weight AI **coding model** foundation for **games and practical tools**. Do not build a generic chat model or marketing website generator. Do not treat a fake or deterministic adapter as actual model inference.

## Mandatory operation
1. Inspect the current repository, branch, and existing implementation before planning.
2. State requested scope, acceptance tests, target paths, and cost/privacy implications before modifications.
3. Avoid any paid provider, billing, background cloud job, BYOS, deployment, main merge, or destructive action absent specific owner authorization.
4. Use narrow feature branches and draft PRs. Never silently alter approved scope or substitute a new architecture.
5. Preserve security and source portability. User credentials and source code must not be silently sent for third-party training.
6. Run tests genuinely, list exact commands and results. Distinguish unit tests, emulators, and actual iPhone Safari testing.
7. When stuck, report measured limitations rather than claiming completion or replacing required capabilities with mocks.
8. Include changed files, evidence, unresolved bugs, and next smallest task in PR descriptions.
9. Keep model selection experimental until measured against game/tool tasks. Performance is never guaranteed by parameter count or claimed compatibility.
10. Limit retries, preserve checkpoints, collect reproducible failure traces safely, and do not erase unapproved data.

## Source-of-truth priority
Latest explicit owner decisions > `docs/AXION_AI_EXECUTION_CONTRACT.md` (for present AI scope) > legacy proposals. Any ambiguity must be surfaced, not guessed.
