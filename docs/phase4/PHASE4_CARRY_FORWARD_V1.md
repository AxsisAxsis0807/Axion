# Phase 4 carry-forward requirements and acceptance additions v1

Status: proposed design addendum, not a rewrite of prior approved sources. Base design PR #22. See PHASE4_SOURCE_RECONCILIATION_V1.md for source mapping and open decisions. No implementation, paid services, network access, user data, deployment or execution of untrusted code.

## 1. Research and four-question planning (R01/R02)

For a new game/tool design, prepare a source-linked research digest: observed common behavior, meaningful differences, technical constraints, unresolved choices and relevant rights. Distinguish observations from proposal. External research is separately authorized; offline use may rely on explicitly provided sources and label unavailable research. No external transmission of private project content. Do not begin generation with unresolved mandatory decisions.

Preserve original four-question structure for applicable new project planning: first three questions address material design branches from research; fourth asks about unique desired features. Include owner-selectable defaults only when safe, no invented answers. Small unambiguous maintenance policy remains open; do not ask irrelevant questions or weaken mandatory requirements. Record answers in versioned specification and require re-review if answers change.

## 2. Smart Queue, plan lock and Diff police (R03/R04/R07)

A future development request queue is separate from the existing static validation queue. Group only unstarted compatible requests with same authorized project/base and intersecting file scope. Preserve original requirement IDs and acceptance conditions. If conflict, dependency or scope uncertainty exists, keep separate and request a decision. Never silently merge active work, change approvals, broaden rights or drop a request.

Lock each small task to one or two changed files and concise three-line change intent, per original design. The existing maximum allowed-path list is not permission to edit all listed files. Additional changes require a new reviewed task. Read-only dependency context may be considered only under separately approved policy (open D03). Reset task-local model context between tasks; retain approved specifications, checkpoints and reviewed experience as explicit data, not uncontrolled chat memory.

Diff police evaluates actual candidate path list, change counts and protected invariants against lock, not just AI's declaration. Unexpected paths or unauthorized changes => reject candidate and keep live source untouched. No destructive reset, force push, or silent removal of user edits. Exact reviewed candidate and passing mandatory evidence are necessary but not sufficient for final apply. Git commits only according to explicit owner-approved policy.

## 3. Game architecture and assets (R05/R06/R14)

For supported game profiles, preserve original graphics direction (Canvas/PixiJS/Phaser), Web Audio API for timing-critical audio, and separation of game loop/judgment from presentation/UI. Choose exact technology per approved project, capability and measured performance; no unreviewed packages or guarantees of millisecond accuracy. DOM may be used for menus and appropriate tools; game rendering must meet approved requirements. Independent checks for deterministic logic, audio clock, and input boundaries.

Asset engine is a future separately reviewed module. Search only authorized sources; record exact asset/source URL, creator/license/version, attribution, commercial-use/redistribution requirements, hash and provenance. A free download is not proof of permission. Unknown rights => block inclusion. Preserve portable assets/ layout and explicit mapping from asset ID to file; verify safe replacement without rewriting unrelated code. Never download or publish automatically without approval. Current text workspace cannot store full binary asset sets; design portable asset storage/export first. Dependency and model adoption likewise record license, redistribution, version/update risk, benchmark comparison and rollback.

## 4. Historical endpoint profiles and fixed adverse suite (R08)

These are simulated workloads carried forward from original p3, not real-device equivalence. Run only after appropriate isolation/security/resource gate and review of cost. Browser instrumentation capabilities must be verified for each profile.

| Profile | Historical target | Qualification |
|---|---|---|
| A | 375px width; 4x CPU slowdown; 4G network condition | Declare remaining viewport dimensions and explicit network parameters before execution; throttling is a simulation, not a physical phone. |
| B | 1366 x 768; 2x CPU slowdown; keyboard multi-key input | Record actual supported throttling and synthetic input limitations. |
| C | 1920 x 1080; high-refresh frame-dependence check | Refresh rate target not numerically defined in original; verify real/simulated timing separately and do not claim hardware refresh rate from viewport. |

Mandatory applicable fixed adverse actions before random exploration: rapid presses at 100ms intervals against eligible controls, four-key simultaneous/held inputs, large synthetic text within approved limits, reload/back during disposable fixture play and simulated communication, frame intervals and runtime error observation. Set finite event/count/time budgets and per-action expected invariants before running. Do not press real payment/destructive/external controls. No live network needed to simulate in-flight work. Record not-applicable with reviewed reason; do not replace mandatory cases with random luck.

## 5. Repair, quarantine and approval inbox (R09/R10)

Keep original failing oracle/version and require it to recheck repaired candidate, plus relevant regressions. Preserve maximum three corrective retries as original product requirement; exact distinction from foundation start/attempt counts remains open D01. Exhaustion => quarantine failed task with three-line diagnostic summary, evidence references and recovery options. Advance only independent, authorized, dependency-ready tasks; never treat a quarantined prerequisite as passed. No automatic scope expansion or paid fallback.

Approval inbox aggregates independent pending decisions and presents one review list, but each action remains individually bound to exact scope/manifest/diff. Never preapprove all merely by opening the list. Block dependent work, allow authorized independent work within limits. Display actual progress and unresolved reasons, not fake estimates.

Completion report includes actual applicable test outcomes, exact saved revision, approved preview link only when available, screenshot only if genuinely captured and authorized, measured resource/cost usage where available, actual repair count and remaining blockers. Urgent SOS for exhausted retries or critical fault; stop unsafe work and preserve checkpoints. Local inbox first; Discord/push/webhook notification delivery and secure key-entry flow are future optional decisions, not enabled by this design. Never send credentials in notifications or logs.

## 6. Important-screen tournament (R12)

Retain future three-option comparison for selected important game screens (modern, simple, high-effect). Use same approved functional requirements, isolated candidates, actual visual and performance evidence, and explicit owner selection. Keep the original source unchanged. A text-only model cannot claim screenshot evaluation. Independent human/verified visual evaluation required. Parallel generation is original concept, not an unconditional resource requirement; sequence candidates when measured limits do not support concurrency. No automatic adoption solely from visual preference; all mandatory usability, accessibility, gameplay and performance checks still apply.

## 7. Acceptance additions (proposed, not run)

| ID | Expected observable behavior |
|---|---|
| CF-01 | Source-linked research identifies actual supported facts versus choices; denied network and unavailable evidence explicitly shown. |
| CF-02 | Applicable new project planning preserves three material decisions plus custom-feature question, records answers, blocks unresolved required decision. |
| CF-03 | Two compatible queued requests consolidate with original IDs/requirements; conflicts, active tasks and unrelated projects do not merge. |
| CF-04 | Plan lock rejects more than allowed edits, unexpected paths and unauthorized access; original source unchanged. |
| CF-05 | Actual candidate diff and protected invariants checked, no destructive reset or accidental overwrite. |
| CF-06 | Task-local context resets while explicit approved scope/checkpoint/experience remain; no cross-project leakage. |
| CF-07 | Game profile checks applicable rendering/audio architecture and game logic/UI separation, not only style keywords. |
| CF-08 | Unknown/incompatible asset or dependency rights block inclusion; verified provenance/attribution and replacement preserved. |
| CF-09 | Profile A/B/C record actual supported viewport/throttling/input conditions and limitations; no physical-device claim. |
| CF-10 | Fixed adverse suite covers applicable 100ms rapid actions, four-key/hold, text bounds and interruption, independent of random seeds. |
| CF-11 | Original failing oracle rechecks fix, retry ceiling enforced, quarantined dependency never marked passed. |
| CF-12 | Batched approval inbox retains distinct exact approvals; denied/expired decisions block only applicable work. |
| CF-13 | Completion/SOS report cites actual evidence, repair count and unknown metrics; no false screenshot/link or external send. |
| CF-14 | Three important-screen candidates share requirements and remain detached; no adoption without visual evidence and reviewed selection. |
| CF-15 | Technology adoption records rights and comparable evaluation; regressions support safe rollback, no automatic update. |

CF checks supplement the 74 previously enumerated acceptance rows (29 agent, 15 Monkey, 15 ISO, 15 UX); the 20 GQ/TQ families remain quality categories. Counts are planning inventory, not executed tests or progress percentages. Trace each check to the corresponding requirement and evidence dimension. Do not implement runtime before applicable Phase 2/3 and isolation/model gates; exact final scope remains owner-reviewed.
