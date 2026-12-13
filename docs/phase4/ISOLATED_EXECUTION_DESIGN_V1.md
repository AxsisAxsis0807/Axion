# Axion Phase 4: isolated execution design v1

Status: proposed design, not implemented or security-certified. 2026-12-13. Base design PR #21 at 8eb5e34ca71fd41ba9831960037155221ba73b50. Extends EXECUTION_PERMISSION_GATE_V1.md, AGENT_ENGINE_DESIGN_V1.md and GAME_TOOL_QUALITY_V1.md. Existing runtime code and Codex repair branches remain unchanged.

## 1. Boundary and threat model

Treat generated source, project dependencies, project assets, logs, model suggestions, retrieved examples and candidate-produced results as untrusted. Protect the trusted Axion origin, project storage, credentials, GitHub authorization, approval state, other projects, device availability and user cost. The agent may propose tests but cannot select unrestricted execution privileges or approve itself.

The current Web Worker runs fixed trusted static checks. It is not a general untrusted-code sandbox. A sandboxed iframe, separate origin, CSP or Web Worker alone does not prove hard memory/CPU limits, network denial or reliable termination. No host-origin eval, arbitrary shell, dynamic model-selected commands, unreviewed package installation or credentials in project runtime.

## 2. Capability tiers (proposed)

| Tier | Allowed capability | Admission status |
|---|---|---|
| S0 | Fixed trusted static text checks on approved snapshot | Existing candidate; foundation audit required |
| S1 | Render inert source/assets without executing project scripts | Proposed; verify passive content cannot fetch or navigate externally |
| S2 | Bounded isolated pure logic execution with trusted test harness | Blocked until actual isolation and limits verified |
| S3 | Isolated interactive browser preview/test for supported game/tool features | Blocked until browser isolation, network and cleanup gates verified |
| S4 | External build/runtime or BYOS | Future separate opt-in; no adapter enabled |

Evaluate local isolation candidates in a later feasibility spike. A capability-limited interpreter/VM with explicitly bounded host interfaces is one candidate for S2. A distinct, credential-free browser execution boundary is one candidate for S3. Neither is selected; browser support, resource behavior, dependency licensing and actual isolation need experiments. Do not choose a weaker boundary to meet a schedule. If local browser cannot enforce required capabilities, report blocked and keep static/inert modes available. No automatic external fallback.

## 3. Immutable execution manifest

Trusted controller assembles a normalized manifest with schema version, request ID, project/task/attempt IDs, exact base revision and full candidate checksum, requirements version, suite and fixture revisions, adapter identity/version, runtime/device profile, capability tier, requested permissions, resource budgets, expiry and output schema. Bind approval to all relevant fields. Caller must review the actual candidate scope and capability manifest; any relevant change invalidates approval.

Permissions default deny: external network, persistent host storage, credentials, camera/microphone, location, clipboard, downloads, popups/navigation, package install, host filesystem, billing, deployment and other-project access. Allow only the capability needed by a reviewed suite (such as isolated ephemeral input/state). Model cannot add permissions. Any optional capability expansion requires separate review and acceptance. Approval is one-use and time-limited; persisted task recovery does not restore approval. Actual trusted identity and atomic consumption remain requirements, not guarantees of a hash.

## 4. Trusted control flow

1. Receive immutable candidate and approved requirement/profile versions; do not overwrite live source for test staging.
2. Resolve a trusted registered adapter. Check measured capabilities for exact environment and policy version. Missing evidence or unavailable adapter => blocked, not passed.
3. Generate review manifest, display scope, limitations, requested permissions, estimated resource budget and cost policy. Obtain explicit approval.
4. Revalidate current base, candidate, task, approval and adapter availability immediately before dispatch. Reserve bounded execution slot. Transfer only needed synthetic/authorized candidate data, never credentials.
5. Run bounded trusted test harness at the approved isolation boundary. Record observed outcomes separately from untrusted project messages.
6. Cancel on user request, deadline, unexpected capability, resource limit, stale identity or serious safety fault. Revoke authority, reject late messages, initiate verified cleanup.
7. Report result and actual cleanup state. Release slot only when adapter has reached the required terminal condition; if unknown, mark cleanup-unconfirmed and block reuse pending recovery.
8. Recheck candidate/base and evidence. Independent review plus separate apply approval is required before durable revision-checked save.

No adapter may grant itself permission to mutate live workspace or invoke model tools. A preview is not deployment. A test pass is not apply authorization.

## 5. Communication and evidence

Use narrow typed messages, correlation IDs and bounded payloads; reject unknown messages, unexpected source, duplicate terminal results and stale request/candidate identities. Validate actual channel ownership, not merely an origin string or claimed ID. Never inject raw project output as trusted HTML or executable content in Axion. Render diagnostics as text with redaction and bounds.

Keep runner claims distinct from trusted observations. Bind observed check results to exact candidate, profile, suite/version, runtime, environment and attempt. Record start/end, elapsed time, executed checks and evidence source; do not report not-run as pass. A hash provides binding/integrity, not proof of test execution or reviewer identity.

## 6. Resource policy

Budgets must be explicit for elapsed time, instructions/CPU where enforceable, memory, input/output, message frequency, storage, concurrent jobs and retries. Start with one untrusted execution at a time per device, only after profiling; this is a provisional proposal, not a measured safe maximum. Existing static Worker limits remain separate. No claim that JS host timers enforce wall-clock deadlines while suspended. No hidden browser-background or OS-background execution. Stop on resource pressure. If the environment cannot enforce a mandatory budget or confirm cleanup, the corresponding capability is unavailable.

No automatic spending, dependency download with a fee, external execution or persistent permission. Model artifact downloads are separate reviewed actions. Do not treat free service availability as authorization.

## 7. Acceptance checks (proposed, not run)

| ID | Required evidence on harmless synthetic fixtures |
|---|---|
| ISO-01 | Unverified or unavailable adapter cannot dispatch; no silent fallback |
| ISO-02 | Candidate cannot access host storage, credentials or other projects |
| ISO-03 | Network, external navigation and unapproved permissions remain denied for supported execution mode |
| ISO-04 | Separate test/apply approvals; stale or changed manifest blocked |
| ISO-05 | Invalid, duplicate, wrong-channel or late messages rejected |
| ISO-06 | Trusted oracle cannot be overridden by candidate self-reported success |
| ISO-07 | Time/CPU/instruction budgets enforced as required; unsupported enforcement blocks tier |
| ISO-08 | Memory, output, message and storage caps observed/enforced; no incomplete pass |
| ISO-09 | User cancellation and timeout initiate actual termination; cleanup confirmation or explicit blocked state |
| ISO-10 | No source mutation or approval restoration after failure/reload |
| ISO-11 | Two-project synthetic sessions remain isolated |
| ISO-12 | Output safely rendered as text; private information excluded from logs |
| ISO-13 | Actual Chromium and WebKit evidence; real iPhone separate, suspension limitations documented |
| ISO-14 | No implicit package install, paid calls, external runtime or deployment |
| ISO-15 | Independent threat-model review and regression evidence before any untrusted execution enabled |

Tests require independently reviewed runner instrumentation and observable denied capabilities. A simulated runner can validate the control contract only, not actual isolation. Feasibility results must report exact browser/device/runtime, unsupported capabilities and residual risk.

## 8. Next implementation steps after gates

Review foundation audit and actual inference acceptance. Build model-independent manifest/adapter admission contracts with deterministic synthetic tests. Evaluate passive preview and bounded pure-logic isolation candidates independently. Only then consider an isolated interactive runtime and game/tool/Monkey Testing integration. Preserve a safe blocked state until mandatory checks are satisfied. No implementation or deployment in this branch.
