# Phase 4 source reconciliation and cross-design review v1

Status: design audit and proposed clarifications, NOT an implementation, formal approval or independent ten-round foundation audit. 2026-12-13. Base PR #22 ac5c647b135471f6c4b12d2a6dcb5907a77da2e2. Preserve Codex repair branches.

## Sources reviewed

- Owner source: Axion開発詳細メモ.pdf, all 4 pages, retrieved full parsed text.
- Revision: Axion_AI設計改訂_v1.1.pdf, all 4 pages, dated 2026-12-11, retrieved full parsed text.
- Repository: AGENTS.md, AXION_AI_EXECUTION_CONTRACT.md, and nine docs/phase4 design documents introduced by PR #20–22.
- Latest owner-approved Phase 2/3 transition in PROJECT_VALIDATION_QUEUE_V1.md and prior repair handoff.
- PR #5 current remote head 1657a5a06eb8ba2d05ed7c7b755cbd8abff9c758; owner supplied Codex report of local 3dfc707bf60932302ac15a199fed27c0764c6520, 53/53 local tests, HF proxy 403. Local diff/log not available to this review. Treat as reported repair candidate, not verified fix or actual inference.

Priority: later explicit owner decisions and current execution contract govern changed AI/cost/runtime/approval scope. v1.1 expressly preserves original features not replaced. Original ambitions of zero defects, zero costs and autonomous updates are not proven guarantees or authority for automatic release. Free/Pro/BYOS commercial terms remain future decisions. No source PDFs rewritten. The supplemental document specifies proposed carry-forward details; conflicts needing owner decision remain explicitly open.

## Traceability: original six-stage pipeline

| ID | Original source | Current design mapping | Review finding and proposed action |
|---|---|---|---|
| R01 | Original p2 step 1: research before coding, similarities and contradictions | Agent Planner/Context | Partial. Add source-backed research and offline/denied-network blocked state. No silent remote source upload. |
| R02 | Original p2 step 2 and revision p1: four questions, three important decisions plus unique additions | Guardian, UX plan review | Gap. Preserve four-question initial planning format; do not force unrelated questions for small unambiguous maintenance without owner policy decision. |
| R03 | Original p2 step 3: consolidate same-file queued instructions | Planner, project queue | Gap. Merge compatible unstarted requests only; preserve requirement IDs; conflicts and changed scope require explicit review. Existing validation queue is not a development-request queue. |
| R04 | Original p2 step 3: small tasks, lock 1–2 files and short change description | Guardian, candidate | Partial. Retain 1–2 files per edit task and three-line summary as target; approved extra scope only as separate reviewed task. Read scope versus old absolute access prohibition needs resolution (D03). |
| R05 | Original p3 step 4, revision pp2–3: scoped execution and game stack | Adapter, game profiles | Partial. Task-local context, Canvas/PixiJS/Phaser direction, Web Audio API for rhythm timing and UI/logic separation must be carried forward. No unconditional dependency installation. |
| R06 | Original p3 step 4 and revision p3: licensed free assets, replaceable assets folder | Game quality | Gap. Preserve license/provenance, asset manifest and replacement; binary storage not implemented. External search/download separately approved. |
| R07 | Original p3 step 5: Diff police | Candidate/quality | Partial. Compare actual whole candidate diff to locked change scope; reject without touching live source. Never use destructive Git reset on user work. |
| R08 | Original p3 step 5: three simulated profiles, mandatory adverse actions | Monkey/device | Partial. Add exact historical A/B/C profile targets and fixed stress sequence, distinct from seeded exploration and actual physical devices. |
| R09 | Original p3 step 5: same reviewer rechecks, three repairs, quarantine and next task | Quality/repair | Partial. Preserve original failing oracle, max three repairs, quarantine, independent ready tasks only; resolve attempt-count semantics D01. |
| R10 | Original pp3–4 step 6: batched approvals, completion evidence and urgent SOS | UX/approval | Gap. Add report and approval inbox; independent tasks may advance without bypassing dependency/authorization gates. External notification not authorized. |
| R11 | Original p4 section 4 and revision p3: experience recipes | Experience pipeline | Covered direction; verified reuse only, no automatic promotion. Data provenance and rights remain implementation gates. |
| R12 | Original p4 section 4: three designs for important screens | UX, visual assessment | Gap. Preserve as later optional comparison design; do not require concurrent inference or select solely by AI taste. |
| R13 | Revision p2: replaceable inference/control/experience layers, Capability Manager, Cost Guard | Agent, isolation | Covered direction. Add unified capability and budget decision reference; actual measured eligibility required. |
| R14 | Revision p2 section 2.3: technology adoption with rights, comparisons and rollback | Learning, model acceptance | Partial. Apply to dependencies and adapters, record license/redistribution/update risk and baseline comparison. |
| R15 | Revision pp3–4: UI channel undecided, staged expansion and commercial decisions | UX and integration | Preserved by later browser-first direction. Do not make Discord, BYOS, paid API or publication prerequisite. |

## Cross-document audit findings (design, not confirmed runtime bugs)

| ID | Finding | Proposed resolution / status |
|---|---|---|
| D01 | Original specifies up to three corrective retries; ledger default maxAttempts=3 counts starts/resumes, not separate corrective proposals. | Do not change ledger limits. Define distinct persisted attempt, generation and repair budgets in Phase 4; retry ceiling three and no reset on resume. Owner review needed for exact accounting of initial generation versus repairs and maximum ledger attempts. |
| D02 | Agent lifecycle treats blocked/failed/paused together as other states; UI also distinguishes saving/checkpoint-unconfirmed and cancelling/cleanup unknown. | Separate task phase, task outcome, save state, approval state and execution cleanup; recovery is explicit and cannot revive stale authority. State vocabulary mapping before code. |
| D03 | Original plan lock prohibits access beyond locked files, while current context distinguishes read from write authority. | Default narrow context; read-only dependency expansion explicitly reviewed separately, never implies write rights. Owner decision required before widening original access policy. |
| D04 | E4 conflates real model with real device. | Record evidence dimensions independently: actual inference, browser engine, physical device, storage, isolation, oracle correctness. E4 label alone cannot satisfy any other dimension. |
| D05 | Real-model semantic benchmark needs candidate execution but G2 precedes isolation G4. | Split inference/format gate from semantic execution acceptance. Trusted fixture preparation and model output inspection can proceed independently; generated-code execution remains blocked until suitable isolation. Do not waive semantic correctness. |
| D06 | Existing S0 reads saved snapshots; Phase 4 must validate unsaved candidate. | Candidate-specific read-only contract with immutable base/candidate IDs, separate approval and no live staging overwrite; no runtime implementation until accepted foundation. |
| D07 | Test result, scope approval, execution approval, apply approval and Git commit have different authority. | Independent actions with exact bindings, expiry and current-state recheck; no inferred approval from successful check. Original automatic Git commit applies only after current approved save/commit rules, not before review. |
| D08 | Monkey testing maximum events and time can conflict, especially Deep 25 seeds x 90s vs 30 min total. | Overall cap wins; distinguish planned completion from partial timeout. Minimizer/replay charged to same total budget. Defaults not performance guarantees. |
| D09 | Source says required repeated actions, new random explorer alone may miss them. | Fixed adverse sequence plus seeded exploration; mandatory action coverage and observed assertions separately recorded. |
| D10 | Visual benchmark and UI tournament conflict with text-only Qwen repair candidate. | Vision-dependent task blocked until verified vision or explicitly human-provided screenshot interpretation with distinct evidence. No silent removal of future visual capability. |
| D11 | Model loading consent differs from project-code execution consent; original network research/assets/notifications are external actions. | Independent network/cost/rights authorization, read-only source collection, no secrets or private source transfer, no automatic fallback. |
| D12 | Current workspace cap/text-only storage and asset/file deletion/export design do not cover binary projects. | Scope first fixtures to text; approved portable asset handling, backup, export and safe deletion separate prerequisites for full product. |
| D13 | Independent review may be model-assisted; current schema/runner result is not identity/authentication/provenance. | Trusted independent oracle/reviewer records and exact evidence verification required; no automatic success on model claim. |
| D14 | Different model, device and job concurrency limits could multiply resource load. | Unified per-device resource admission with actual measurement; existing static queue limits unchanged, one inference/untrusted run provisional, no parallel vision tournament by default. |
| D15 | PR #5 local reported AxionEngine overwrite repair overlaps foundation audit. | Preserve pre/post diff and regression; coordinate Codex repair integration on accepted baseline, avoid duplicate fixes. No knowledge promotion before actual diff/evidence review. |

## Implementation decisions still open

Exact attempt accounting and read scope (D01/D03); reviewed model and runtime; candidate storage and authority implementation; actual sandbox; device thresholds and benchmark budgets; external research/assets and notification authorization; visual comparison strategy; binary assets and export/backup; owner approval of reconciled design. No claim of full original product coverage; additional future features in earlier MVP roadmap remain future.

## Verification / workflow

All nine design files read from PR #22 revision and both four-page source documents' parsed text reviewed. No runtime tests, no actual model execution, no independent security certification. No changes to existing runtime, workflows or Codex branches. See PHASE4_CARRY_FORWARD_V1.md for proposed missing-feature detail and acceptance IDs.

Current Codex report raised uncertainty about private Actions free quota and overage protection. Existing core workflow runs for all pull requests; therefore this design branch is committed without opening a new PR or triggering CI. Confirm billing protection before any further Actions run. Existing draft PRs unchanged.
