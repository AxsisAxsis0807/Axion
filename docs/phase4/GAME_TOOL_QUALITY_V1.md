# Axion Phase 4: game/tool quality architecture v1

Status: PROPOSED DESIGN ONLY, 2026-12-13. Base design PR #20 at d89bd8c78c72392ebe5ce4c808f39640b1a349a5. Extends the execution contract and agent engine design; no runtime changes, no scope expansion, no claim of implementation. Original game development PDF remains a reference and must be reconciled before implementation; its full text was not reviewed for this draft.

## 1. Objective

Axion should distinguish compiling, passing deterministic logic checks, actually functioning in a browser, being playable/usable and meeting performance targets. Each game/tool gets a versioned quality profile derived from approved requirements. No single aggregate score may override a failed mandatory requirement. Tests are not a substitute for independent review or user approval.

## 2. Quality profile contract (proposed)

A trusted, versioned profile contains project type, requirements version, approved capabilities, required and optional check IDs, fixture revisions, oracle versions, supported devices/input modes, performance targets (explicitly reviewed), and test budgets. The planner suggests a profile; the trusted controller validates it and a human reviews changes. No arbitrary test commands or runtime endpoints accepted from model output. A check may be not-applicable only with reason and approval; unavailable mandatory checks block acceptance.

Results bind the exact immutable candidate checksum, full base workspace revision, requirement/profile version, suite/fixture revision, runtime/device profile and attempt. Preserve pass, fail, blocked, not-run, cancelled, timed-out, infrastructure-error and unverified separately. Do not promote untrusted project-produced claims to verified evidence.

## 3. Test layers

L0 Scope and source integrity: allowed paths, exact base, candidate isolation, syntax/manifest checks where a real parser is available. Existing fixed text rules are not syntax checking.

L1 Pure logic: trusted fixtures, deterministic input, clocks and random sources where applicable. Run generated code only after isolation gate; known benign test fixtures may validate harness separately. Compare to independent expected state or reference model, not assertions generated solely by the candidate.

L2 Interaction and integration: rendered UI, pointer/keyboard/touch, navigation, lifecycle, state persistence, resize and accessible controls. Actual browser execution under reviewed isolation; synthetic events and physical input evidence are distinct.

L3 Game/tool-specific quality: functional invariants, timing, scoring, accessibility, layout and failure handling. Actual audio/visual inspection where required; no claim of vision or audio evaluation from text-only inference.

L4 Stress and exploratory testing: seeded Monkey Testing, repeated sessions, interruption/reload, bounded resource checks, device-specific regressions. Requires prior deterministic baseline and reviewed runtime. No destructive tests on user projects.

L5 Independent acceptance: mandatory evidence at applicable device levels; compare exact diff and original requirements, report uncovered behavior. No auto-approval, publish or main merge.

## 4. Game profile catalogue

| ID | Requirement family | Independent oracle / observed behavior |
|---|---|---|
| GQ-01 | Rules/scoring | score changes only on valid events, no duplicate reward on repeated frame; explicit expected terminal states |
| GQ-02 | Movement/collision | deterministic fixture positions, collision boundaries, invalid coordinates rejected or handled per spec |
| GQ-03 | Input | simultaneous keys/touches retain independent state, cancellation/release clears only intended input, focus loss resets according to requirements |
| GQ-04 | Rhythm timing | chart time, audio clock and judgment offsets share declared reference; pause/resume/seek do not duplicate or lose notes; verify input judgments at boundary values |
| GQ-05 | State/lifecycle | start/restart/pause/resume/finish, no stale timers or duplicated handlers, progress recovery when supported |
| GQ-06 | UI/layout | playfield and controls stay visible, readable and reachable across approved screen sizes and orientation; safe-area/zoom/keyboard effects reviewed |
| GQ-07 | Frame pacing | record frame intervals and missed-frame proxies using supported instrumentation; compare approved target under repeatable fixture, not average FPS alone |
| GQ-08 | Audio | start/stop, resume after gesture, declared volume and mute behavior; synchronization measured with appropriate clock/device evidence |
| GQ-09 | Persistence | saved settings/progress match correct project/revision; corrupt/stale records handled without overwriting valid state |
| GQ-10 | Regressions | previous verified failures replay with same oracle; no change to unrelated approved behavior |

Example profile: a four-lane rhythm game may require four distinct simultaneous lane inputs, no duplicate key repeat, pause/resume timing and configurable judgment windows. These are examples, not a change to any existing game's approved rules. Timing windows and input semantics must come from that game's requirements.

## 5. Practical tool profile catalogue

| ID | Requirement family | Independent oracle / observed behavior |
|---|---|---|
| TQ-01 | Correct transformations | outputs satisfy reference cases and invariants, including boundary inputs |
| TQ-02 | Team grouping | no missing/duplicate participants; size difference at most one if balanced grouping required; deterministic when seeded mode specified |
| TQ-03 | Timer/state | injected clock verifies elapsed time, pause/resume/reset and no duplicate completion; real browser throttling separate |
| TQ-04 | Random selection | only eligible items selected; specified replacement/weight policy; no statistical fairness claim from a few samples |
| TQ-05 | Validation | empty/invalid/oversized input yields explicit safe feedback and no destructive partial operation |
| TQ-06 | Persistence/export | durable write/readback, schema compatibility, explicit handling of invalid import, no secret leakage; portable output where supported |
| TQ-07 | Usability/accessibility | visible feedback, keyboard focus, touch targets, labels, no overlap or unintended horizontal overflow |
| TQ-08 | Concurrency/recovery | multiple actions cannot corrupt state; cancellation and interrupted operations leave clear result |
| TQ-09 | Performance | representative input sizes, repeatable measurements, bounded memory/output; user-defined targets |
| TQ-10 | Regressions | verified prior defects and unchanged requirements pass independently |

Additional profiles (3D, multiplayer, heavy media, external services) are future scope; unsupported checks remain explicitly blocked, not silently replaced by simple fixtures.

## 6. Quality Controller and Regression Hunter

Build a check manifest from approved requirements and known regression corpus. Select required checks plus affected dependency checks; full regression is mandatory at integration/release gates. Record selection rationale and uncovered requirements. If dependency impact is unknown, broaden tests within approved budget or block. AI-generated tests are candidate tests; independent reviewer approves their expected behavior before they can be mandatory or verify a fix. Do not modify, skip or weaken a failing test merely to pass.

Failure record: observed symptom, expected/actual, check ID, first failing candidate and base, environment, evidence artifact reference, reproducibility status and severity. Root cause is unconfirmed until supported by investigation. Fix candidate stays separate. Retest original failure, relevant regressions and required checks; no auto-apply. A repeated failure or exhausted budget stops safely.

Only independently verified and permission-cleared cases may enter experience retrieval. Link actual before/after Git revisions and replay evidence. No automatic learning promotion, cross-project source sharing or external uploads.

## 7. Implementation order after gates

1. Profile schemas and deterministic validation, synthetic trusted oracles and requirement mapping.
2. Candidate-specific test evidence contract and Regression Hunter selection.
3. Pure logic game/tool fixture suites after isolation acceptance; then actual interaction tests.
4. Device/performance profiles and seeded exploration (see MONKEY_TESTING_DESIGN_V1.md).
5. Integrated quality workflow, independent review, explicit save and evidence capture.

Phase 2 Codex repairs, Phase 3 acceptance, actual model feasibility and safe execution gate remain independent prerequisites. New design does not alter current PR #5/#12/#19 or existing static validation policy.
