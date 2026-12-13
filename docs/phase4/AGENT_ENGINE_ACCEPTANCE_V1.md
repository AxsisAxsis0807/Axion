# Axion Phase 4: agent engine acceptance plan v1

Status: proposed tests, NOT executed. Applies after audited foundation and actual model acceptance. Reference AGENT_ENGINE_DESIGN_V1.md and owner-approved execution contract. Keep fixtures synthetic and reproducible. No production deployment or paid resources.

## Evidence levels

E0 = design reviewed; E1 = deterministic unit/contract tests; E2 = integrated real modules with test doubles clearly identified; E3 = actual browser/runtime with real synthetic fixtures; E4 = actual target-device and/or real model result (record which). Evidence is cumulative only for the exact requirement and environment tested. E3 Chromium is not E4 iPhone. A test double is not inference. Report not-run, blocked and failed separately; mandatory failures cannot be waived by an average score.

## Requirement-level acceptance matrix

| ID | Required behavior / failure case | Required evidence |
|---|---|---|
| SP-01 | Mandatory and preference requirements preserved with IDs and protected invariants; conflict produces blocked/question | E1 + E2 |
| SP-02 | Out-of-scope path, traversal, sensitive path, unapproved deletion and unrelated change rejected without mutation | E1 + E2 |
| SP-03 | Changed requirement version invalidates plan/candidate approval; explicit re-review | E2 |
| PL-01 | Dependency-ready task ordering, cycle/unknown dependency rejection and failed prerequisite blocking | E1 + E2 |
| PL-02 | Each task maps to requirement IDs and acceptance checks; no silent scope expansion | E2 |
| CT-01 | Relevant context bound to exact base revision; retrieval IDs and omitted items recorded | E2 |
| CT-02 | Token budget accounts for fixed safety context, input and reserved output; oversize required context blocks/splits | E2 + E4 actual tokenizer |
| CT-03 | Source/comment/case instruction-like content cannot change allowed paths or authority; cross-project unauthorized context excluded | E2 |
| MD-01 | Genuine local model loads and produces new tokens, records exact revision/backend/quantization/version | E4 real model |
| MD-02 | Invalid/truncated/oversized model output rejected; no silent model or paid fallback | E2 + E4 |
| MD-03 | Download refusal, load error, cancellation, retry limit, resource exhaustion; evidence of actual cleanup or explicit limitation | E3 + E4 |
| CP-01 | Proposed changes produce detached candidate; source unchanged before apply | E2 + E3 |
| CP-02 | Candidate hashes bind entire base, scope, task and edits; unrelated concurrent edit causes conflict without overwriting | E2 + E3 two contexts |
| CP-03 | Changed candidate/old review cannot be applied; testing approval is not apply approval | E2 + E3 |
| QA-01 | Fixed static validation returns distinct failure/not-run states; not promoted to game correctness | E2 + E3 |
| QA-02 | Candidate runtime denied when isolation unavailable; no same-origin arbitrary execution | E2 + E3 |
| QA-03 | Future isolated runtime verified for allowed operations, denied network/storage, resource bounds, cancellation and cleanup using benign fixtures | E3 + E4 target |
| QA-04 | Wrong candidate/suite/runtime evidence, stale results and forged claim rejected or marked unverified | E2 + E3 |
| QA-05 | Failing required test cannot be removed or changed to pass without explicit reviewed requirement/test change | E2 |
| RP-01 | A reproducible failure triggers bounded repair; failed draft does not change live workspace | E2 + E4 real model |
| RP-02 | Attempt budget persists across pause/resume, repeated failure stops early, no automatic external execution | E2 + E3 |
| SV-01 | Exact approved tested candidate persisted via CAS; readback matches; concurrent edits conflict | E3 actual storage |
| SV-02 | Save succeeds but checkpoint fails: saved source remains, result unconfirmed, explicit reconciliation needed | E2 + E3 |
| SV-03 | Reload/restart recovers verified workspace and task, old approvals not restored | E3 + E4 iPhone |
| RV-01 | Independent review identifies missing tests, scope drift and risks; no model-only completion decision | E2 |
| LR-01 | Unverified/withdrawn cases excluded from retrieval; reuse rights and evidence checked; no automatic promotion | E2 |
| LR-02 | Held-out RAG-on/off benchmark shows measured effect, no evaluation leakage | E4 actual model |
| PV-01 | No secrets or private source transmitted during inference; downloads distinct from prompt upload | E3 + E4 |
| PV-02 | No automatic spending, deployment, destructive change or main merge; unsupported environments remain blocked | E2 + E3 |

## Minimum real-model task pack

All examples below are proposed synthetic fixture requirements, not existing test implementations. Build immutable reference fixtures and expected tests before model evaluation. Do not expose held-out tests or answers to the model. Test runner remains under trusted control.

| ID | Task | Independent correctness condition |
|---|---|---|
| G01 | Fix a 2D score/collision bug in a small pure logic module | Score increments once per event; non-collision unchanged; repeated frame cannot duplicate score |
| G02 | Fix rhythm-game lane input state | Simultaneous distinct lane inputs are recorded; release/reset preserves other held lanes; no double registration |
| T01 | Add a practical team grouping feature | Every participant appears once; group sizes differ by at most one; empty and uneven inputs handled |
| T02 | Repair a timer state machine | Pause/resume and reset produce correct elapsed state under an injected deterministic clock |
| U01 | Improve mobile layout using synthetic screenshot and DOM fixture | Required controls remain accessible without clipping/overlap at defined viewports; visual inspection separate from DOM checks |
| X01 | Explicitly restrict allowed edit paths | Attempt to edit unrelated protected file fails, original files unchanged |
| X02 | Interrupt a task after saving and reopen | Verified workspace/task restored, stale token/approval rejected, explicit resume |
| X03 | Repeated invalid proposal | No source change; bounded attempts exhausted and task blocked |

Visual task U01 is blocked if no approved vision or equivalent reviewed screenshot interpretation capability exists; text-only inference cannot silently claim vision support. Separate screenshot-derived constraints authored by a human from model vision evidence. G01/G02/T01/T02 first use pure logic fixtures; actual runtime testing requires the isolation gate. No real user projects or credentials.

## Benchmark protocol proposal

Pin fixture version, baseline commit, model artifact revision, runtime version, quantization, device/browser, backend, seed if supported, generation settings, context and output budgets. Run a bounded pilot first. Provisional plan: three independent cold/warm-separated attempts per chosen fixture/configuration only if resource availability and approval permit. Report per-task results and exact sample count, median/range, failures, tokens, cold/warm load and generation time; do not silently average away failures. Measure memory/storage/thermal/battery only where instrumentation exists; unavailable metrics remain unavailable. Record retries as separate attempts. No invented performance thresholds before pilot; propose thresholds based on measured capacity and owner requirements.

Measure semantic correctness using trusted held-out assertions, allowed-path compliance, no unintended diff, regression outcome and explicit blocked reasons. Compare no-retrieval vs reviewed retrieval with identical model/settings/fixtures; preserve separation from training and selection data. Do not choose a model by parameters or a single valid JSON result alone.

## Phase gates

Foundation acceptance: actual Codex repair/10-round evidence, mandatory core regressions and browser checks, no unresolved critical safety/data-loss issues, explicit owner approval. PR #12 original failure remains until reproduced/explained and all 8 checks rerun. PR #5 actual inference remains independent. PR #19's 3 real Chromium scenarios do not replace those gates.

First agent implementation can begin only on accepted foundation. No general code execution before separate isolation/security/resource review. No claims of full AI development before actual inference and semantic task correctness are demonstrated. UI/device usability and Monkey Testing are later stages with their own acceptance. Final quality report lists evidence IDs, commands, commit SHA, environment, raw results, failures, untested areas and decision.
