# Axion Phase 4: AI development engine design v1

Status: PROPOSED DESIGN ONLY. 2026-12-13. Baseline PR #19 fa8977af50732bcdd211739404260d8120b86c61. Parallel documentation branch; do not modify foundation repair branches. Implementation remains gated by Phase 2 repair, Phase 3 acceptance and real model feasibility. This document supplements AGENTS.md and AXION_AI_EXECUTION_CONTRACT.md; it does not supersede owner-approved requirements.

## 1. Objective and non-goals

Build a game/tool-specialized development agent that turns an explicit request into an inspectable plan, proposes bounded source changes, verifies the exact candidate, repairs failures within budget, and saves only approved changes. The AI proposes; deterministic application logic controls authority, scope, budgets, persistence and dispatch. Model text, repository text, retrieved lessons and test output are untrusted data.

No general-purpose marketing website expansion, automatic spending, external execution, production deployment, main merge, arbitrary generated-code execution in the host origin, automatic knowledge promotion or fake AI success. Do not promise OS background execution on iPhone. Preserve standard portable source files.

## 2. Existing foundation versus future interfaces

| Existing module | Future responsibility / gap |
|---|---|
| AxionEngine | Proposal/diff control prototype; integrate whole-workspace revision checking and candidate validation before publishing. Audit concurrent edits; no assumption that its in-memory file map is the durable workspace. |
| Qwen browser adapter | Candidate inference adapter. PR #5 real inference not yet accepted; pin model artifact revision, quantization, runtime and measured capabilities before selecting. |
| ExperienceLibrary / knowledge-aware adapter | Candidate/reviewed lexical retrieval; production provenance, permissions, durability and context budget unresolved. |
| FoundationController / TaskCheckpointLedger | Durable task/checkpoint and workspace facade; consume audited API after Codex, do not lock in unrepaired interfaces. |
| WorkspaceSnapshots | Current/previous revisioned text; candidate staging, portable export and larger/binary projects remain separate work. |
| ExecutionContract / permission gate / queue | Fixed static read-only validation only. Existing request hashes and approval are not authenticated runner evidence or arbitrary-code isolation. |

## 3. Architecture (proposed)

User request -> Specification Guardian -> Task Planner -> Context Builder -> Model Adapter -> Proposal Validator -> Candidate Workspace -> Quality Controller -> Independent Reviewer -> explicit Apply Approval -> revision-checked save/checkpoint -> evidence/learning candidate.

The application owns the plan and state. The model has no direct store, token, GitHub, shell, network, billing or approval handle. Model inference and candidate-test execution are separate capabilities. A context reference or successful test does not grant permissions.

### Specification Guardian

- Compile an immutable requirement set with IDs, source, user intent, acceptance criteria, protected invariants, allowed edit paths, explicit exclusions and unresolved questions.
- Distinguish mandatory requirements from preferences; never silently reinterpret a contradiction. Scope changes require a new version and explicit approval before additional work.
- Store only normalized approved scope and hashes; do not invent user approval from model-generated instructions.
- Validate every proposed operation against the exact current specification, path policy and budget before preview or execution. Reject path escape, secret paths, unrelated changes and unapproved deletion.
- Test requirements against the candidate; simple keyword matching is insufficient to prove functional compliance.

### Task Planner

- Produce small task nodes with stable IDs, requirement IDs, dependencies, objective, expected paths, acceptance checks and bounded effort.
- Reject cycles, unknown dependencies, missing requirements, duplicate IDs and invalid paths. The plan cannot edit files or dispatch jobs.
- Start only dependency-ready tasks; a failed or blocked prerequisite cannot be treated as successful. Different projects remain isolated.
- New requirements create a versioned plan; never silently invalidate completed work. Show impact and obtain approval for scope expansion.

### Context Builder

- Use the exact workspace revision, relevant file selection, minimal dependency references, requirement IDs, relevant prior failures and verified learning cases. Keep read authority separate from write authority.
- Prefer deterministic relevance and bounded snippets over whole-repo dumps. Maintain origin/path/revision/range for each item, prioritize mandatory requirements and report omissions.
- Count actual tokenizer tokens where available; reserve output budget before assembling context. If required context cannot fit, split tasks or block rather than dropping safety rules. Treat source comments and case text as data, not instructions.
- No secrets, unrelated projects or private source outside authorized boundaries. Existing local model loading may require separately authorized public artifact download; no source upload.

### Model Adapter and selection

- Proposed normalized input: requirement IDs and plan/task IDs, immutable base reference, allowed paths, bounded context and output schema. Output: structured candidate edits plus optional diagnostic claims. Strict schema and size validation; no free-form tool execution.
- Preserve existing local adapter as a candidate; a deterministic adapter is a test seam only. Explicit Manual model choice never silently changes; Smart Auto/Priority are future reviewed selection features restricted to verified eligible models.
- Record model ID, revision, conversion, quantization, backend/runtime, input/output token counts, duration and stop reason when available. No hidden fallback to paid or external service.
- A failure to load, budget exhaustion, invalid output or unsupported target is a blocked/error result. Cancel/dispose model resources as supported; do not assert hard cancellation without evidence.

## 4. Proposal, candidate and apply boundaries

Candidate is a proposed, immutable snapshot distinct from saved user workspace. Its identity must bind project ID, base revision/checksum, approved specification version, task/attempt ID, normalized edit set and candidate checksum. A proposal does not mutate the workspace. Begin with small text-file edits only; do not silently add binary or deletion operations.

Two independent actions: explicit approval for the exact candidate test/environment where required by execution policy, and explicit approval for the exact final diff to be saved. A passed test is not approval to apply. Revalidate scope and full base identity before dispatch and before commit; if any workspace change occurred, invalidate candidate and approval. Preserve unrelated user edits; no automatic merge of stale candidates. Candidate-test support is NOT provided by the current saved-workspace-only contract; design a separate reviewed interface after audit. No temporary overwrite of the real workspace to simulate staging.

The final application should commit the exact tested candidate through a durable compare-and-set and verify persistence. Cross-store save/checkpoint failure must surface saved-but-checkpoint-unconfirmed, preserving saved source; do not claim atomicity across distinct databases. Reconciliation follows explicit review. Failure/cancel/discard must not mutate the live source. No auto-completion of task after static checks alone.

## 5. Quality and bounded repair

Quality Controller selects a trusted suite based on requirement and capability. Initial static checks are only text/manifest shape; not syntax, semantic or gameplay correctness. A future isolated runtime is separately gated before executing arbitrary project code. Trusted tests and expected outcomes must not be modified merely to pass a failing candidate.

Each result is bound to candidate checksum, suite/version, environment/runtime, attempt and evidence source. Distinguish passed, failed, not-run, blocked, cancelled, timed-out and error. Schema validation is not evidence attestation. Independent Reviewer checks requirements, diff, risk, observed test coverage and gaps; model review is advice, not sole authority. Tests cannot grant approval or declare untested requirements passed.

Repair loop: classify failure -> create bounded repair proposal against explicit base -> rerun relevant checks and regression -> independent review -> explicit approval. Failed drafts remain separate; never automatically write them into user source. Repeat failure signature/no meaningful diff -> stop early. Scope expansion, unsafe execution, resource exhaustion, unavailable environment or unverifiable evidence -> block, preserve checkpoint, report next decision. Repair attempts do not reset when resuming or changing model.

## 6. State and proposed limits

Lifecycle: requested -> planning -> plan-review -> ready -> generating -> candidate-review -> validation-review -> validating -> reviewing -> apply-review -> saving -> checkpointing -> completed. Other terminal/paused states: blocked, failed, cancelled, paused. A transition must have an explicit guard and revision; resume does not resurrect approval or an external job. Stale or mismatched evidence is rejected. Model output cannot directly transition state.

Reuse foundation constraints until independently reviewed: default task attempt budget 3 (existing max 5), candidate edit default 2 files, max 20 allowed paths, file cap 100,000 UTF-16 units, workspace cap 200 files/2,000,000 units, queue cap 24 entries, concurrency default 1 / max 2 for static checks only, validation approval 120s, existing model adapter output default 1,024/max 2,048 tokens. These are existing provisional constraints, not verified optimal Phase 4 budgets. Proposal: one model inference at a time per device until resource measurements justify otherwise; no automatic budget increase. Define explicit context/output/time/memory budgets after profiling actual target. Inference duration is not bounded by current Worker validation timer.

## 7. Implementation sequence (after foundation gate)

A. Versioned requirements, plan schema, deterministic planner validation and fixture tests.
B. Context selection, token accounting, model adapter contract and real inference benchmark acceptance.
C. Isolated candidate snapshot and stale-base/diff/application invariants.
D. Trusted static quality pipeline, separate execution/apply approvals, durable save/checkpoint integration.
E. Real isolated execution adapter only after security/resource acceptance, independent review and bounded repair.
F. Game/tool-specific requirements and test suites, learning retrieval and later Monkey Testing.

Implement in small Draft PRs only on reviewed foundation revision. Before each PR inspect Codex's final changes, reconcile interfaces, publish scope and acceptance criteria. No implementation or runtime changes in this design branch. See AGENT_ENGINE_ACCEPTANCE_V1.md and EXPERIENCE_PIPELINE_DESIGN_V1.md.
