# Axion Phase 4: integration and implementation gate v1

Status: proposed planning checkpoint, not a GO decision. 2026-12-13.

## Current design inventory

PR #20: agent architecture, 29 requirement acceptance rows, 8 benchmark tasks and evidence learning.
PR #21: game/tool quality catalogue (20 requirement families), 15 Monkey Testing acceptance checks and device evidence.
Current branch: isolated execution and workspace UI (15 ISO + 15 UX proposed acceptance checks).

These are design/acceptance inventories, not test execution counts or measured completion percentages. Original game-development PDF full-text reconciliation, owner review and actual implementation remain pending.

## Parallel work boundary

Codex owns foundation repair and its integrated audit. ChatGPT design branch changes only new docs/phase4 documents. Do not merge design branches into repair branch while it is active or edit its source. Before Phase 4 runtime changes inspect actual final repair SHA, compare interfaces and requirements, reconcile relevant design docs, and create new implementation Draft PR from accepted foundation. Do not blindly stack runtime on historical PR #19.

## Mandatory gates

G0: Codex reports exact baseline/head, repair evidence, ten distinct audit rounds, remaining issue severity and complete required tests. ChatGPT/owner independently reviews. Foundation completion around 80% is a planning threshold, not an established score. No unresolved critical data loss or security defect.
G1: Resolve original PR #12 persistence failure and rerun all eight checkpoints; retain PR #14 real Worker and PR #19 integrated Chromium evidence plus required WebKit/device/build checks. Distinguish blocked/unavailable from pass.
G2: PR #5 real-model feasibility and semantic benchmark acceptance, license/revision/backend/device/resource evidence, no mock or paid fallback. Model-independent work may only advance per owner-approved milestone scope.
G3: Candidate staging and scope/approval separation accepted before applying AI changes. Existing saved-workspace-only execution contract cannot test unsaved candidates by pretending they are saved.
G4: Actual isolation/security/resource gate for each execution tier before generated-code runtime, browser preview or Monkey Testing. Inert/static checks are separate.
G5: Actual gameplay/tool functionality, UI and device evidence; independent review and explicit apply/release approval. No automatic deployment or main merge.

## Proposed implementation backlog

A1: requirement/plan version and deterministic validation (SP/PL).
A2: context/token accounting and actual model adapter contract (CT/MD).
A3: immutable candidate workspace, exact base and separate approval (CP/SV).
A4: quality evidence and bounded repair/independent review (QA/RP/RV).
A5: isolation feasibility spike and manifest admission, tier-specific acceptance (ISO).
A6: game/tool profile and trusted regression suites (GQ/TQ).
A7: seeded Monkey Testing and replay/minimization (MT).
A8: evidence learning and retrieval quality (LR).
A9: responsive workspace UI shell, approvals, recovery and quality evidence (UX); safe editor/shell can be implemented before preview if approved and audited APIs allow.
A10: actual device integration/performance, end-to-end task acceptance and final regression.

Ordering is a dependency-aware proposal, not authorization to implement future features ahead of gates. Privacy/cost requirements PV apply across all stages. For each PR record exact scope, acceptance IDs, test environment, commits, unresolved gaps and user decisions. No new runtime code in this design branch.
