# Axion Phase 4: workspace UI/UX design v1

Status: proposed interaction design, not implemented. 2026-12-13. Base design PR #21. Browser-first, initial owner use on iPhone Safari with responsive PC support. Existing MVP React/TypeScript/Vite direction retained as a candidate implementation stack, subject to audited foundation. No generic website-builder scope expansion or full Design Studio in this phase.

## 1. Core UX principles

Make active project, task, saved revision, candidate revision, actual AI model/runtime, execution tier and current step understandable at all times. Never mix demo, planned and observed results. Keep approval, cancellation, error recovery and save status visible. Preserve unsaved edits on failure. Prioritize the primary task on small screens instead of squeezing desktop panels into a phone.

A working editor with AI unavailable is valid; fake model output is not. UI does not grant authority merely because a button is shown. All critical checks live in trusted application logic. Avoid requiring a PC for ordinary owner workflow.

## 2. Information architecture (proposed)

| Screen | Primary purpose |
|---|---|
| Projects | Create/open local project, inspect saved status, task count, blocked reason and last confirmed revision; future import/export through reviewed workflow |
| Workspace / Chat | User request, requirement questions, plan and task activity; show model availability and explicit user instructions |
| Files | File tree, text editor, save state, revision and conflict resolution; candidate diff distinct from saved source |
| Preview | Safe supported preview or explicit blocked reason; candidate identity, execution tier and stop control |
| Quality | Required checks, observed result, environment, evidence, replay and repair candidates; distinguish static vs actual runtime |
| Activity / Tasks | Project-specific queue, attempt budget, waiting/active/paused/error state, cancellation and checkpoint recovery |
| Knowledge | Reviewed experience search, source/revision/evidence, candidate vs verified vs revoked; no automatic promotion |
| Settings | Local model/device availability, data/privacy, resource budget, authorized connections; future external options visibly disabled until approved |

Names/navigation are provisional; final visual style, branding and exact layout require owner review. No payment or subscription UI in current scope.

## 3. Phone-first layout

Top bar: project switcher, current task state and save indicator. Main area: one active workspace view with scroll containment. Proposed bottom navigation: Chat / Files / Preview / Quality; project list and Activity/Knowledge/Settings reached through workspace menu. Approval and active-task controls accessible from any workspace view, not hidden behind a modal-only flow.

Keyboard-aware editor and composer: preserve caret, selection, unsaved edits, and scroll; keep controls reachable when software keyboard appears. Respect safe area and zoom, viewport resize, portrait/landscape per requirements, touch input and focus. Target accessible control sizing (proposed 44 CSS px where feasible; verify actual layout and accessibility). No hover-only action, drag-only essential operation or color-only state distinction. Large diff/log lists use bounded or virtualized rendering after measurement.

Desktop: proposed project/file sidebar, main editor or preview, optional AI/task inspector. Resizable/collapsible panels with keyboard-accessible alternatives. Preserve same navigation concepts and authority rules as mobile. Panel layouts are not a claim of existing UI.

## 4. Primary development journey

1. Open/create project; show durable storage availability and actual saved state.
2. Enter request; show scope/questions and plan before starting. Required ambiguity blocks instead of guessing.
3. User reviews requirement version, planned changes and protected paths. Show actual chosen local model; download only after separate explicit consent where necessary.
4. Generate candidate with progress based on actual stage/metrics. No fake percentage or ETA. Cancel/pause according to actual capability.
5. Show candidate diff, affected files, exact base and review state. Original saved source remains distinct.
6. Review test execution manifest (environment, scope, permissions, limits, cost policy). User explicitly approves supported checks.
7. Show observed checks with pass/fail/not-run/blocked and exact evidence. Failed candidate can be repaired within budget; show attempt count and unresolved reasons.
8. Independent review summarizes required checks and known gaps. Separate final apply approval shows exact tested diff; stale candidate invalidates both reviews.
9. Save via verified revision-checked persistence; confirm only after successful write/readback as required. Partial checkpoint failure shows saved source with recovery action, not generic success.
10. Show final evidence, remaining limitations and learning candidates; no automatic main merge or deployment.

## 5. State language

| State | User-facing meaning / action |
|---|---|
| Unsaved | Local edits not yet confirmed durable; preserve buffer |
| Saving | Persistence in progress; risky operations blocked where required |
| Saved | Exact revision confirmed persisted; browser eviction remains possible |
| Save failed | Keep edits; explain failure and retry/export options if supported |
| Saved, checkpoint unconfirmed | Source preserved; inspect and explicitly reconcile |
| Candidate | Proposed changes not applied; review or discard |
| Awaiting approval | Exact current request, no automatic acceptance |
| Approval expired/stale | Re-review required; no silent rerun |
| Queued | Approved job waiting; show expiry/limits |
| Running | Actual started job; stop control as supported |
| Cancelling / cleanup unconfirmed | Stop requested, not proof of termination |
| Paused/interrupted | Checkpoint available if confirmed; explicit recovery |
| Blocked | Missing model, isolation, evidence, permissions or other prerequisite |
| Passed checks | Named checks passed in named environment, not full task completion |
| Completed | All mandatory accepted checks and required durable apply/approval completed |
| Not run / unverified | Evidence absent; never green status by default |

Display task/model/adapter failures separately from application defects. No unmeasured aggregate completion percentage. Model-generated natural-language progress cannot replace trusted state. Show actual measured usage and limits where available, otherwise unknown.

## 6. Approval screens

Distinct plan review, execution review and final apply review. Show project, exact revision/checksum reference (expandable full value), affected paths, requested capability, environment/model identity, denied/allowed permissions, expiry and applicable budget, risks and actual evidence. No generic blanket approval, prechecked consent, hidden auto-approve, or approval by chat text generated by model. Expiration, changed base, changed candidate or settings changes invalidate approval; require explicit re-review. Confirm destructive operations separately when implemented. Review state is not identity authentication.

## 7. Recovery and accessibility

On storage failure retain unsaved buffer and block unsafe apply. On reload inspect persisted state and report what was restored; do not restore in-memory approvals or claim old worker stopped. Show exact reconciliation diff; preserve current/previous snapshots, never silently choose rollback. Browser storage may be evicted; portable export/backup is planned, not yet available.

Keyboard navigation, visible focus, accessible labels, contrast, screen reader status announcements and reduced motion. Avoid announcing every rapid token/event; summarize actual progress. Modal focus/escape behavior and touch dismissal must not accidentally accept. Preserve navigation state per project without mixing source or credentials. UI receives sanitized bounded result data; do not render arbitrary candidate HTML in trusted workspace.

## 8. Proposed acceptance checks (not run)

UX-01 Phone layout at representative viewport widths and keyboard/safe-area conditions; controls visible and reachable.
UX-02 Desktop panel layout and keyboard navigation; no required hover/drag-only action.
UX-03 Switch projects during work; exact task/source/approval context remains isolated.
UX-04 Save success/failure/partial checkpoint states accurately displayed; no unsaved loss.
UX-05 Candidate vs saved source visually and semantically distinct; discard does not mutate source.
UX-06 Separate execution/apply review; disabled unsupported capabilities, stale approval rejection.
UX-07 Real status/attempt limits/blocked reasons shown; no fake AI progress, ETA or pass.
UX-08 Cancel and cleanup-unknown states distinguish request from confirmed termination.
UX-09 Reload recovery and explicit reconciliation; old approval unavailable.
UX-10 Preview denied when sandbox absent; no untrusted source execution in trusted origin.
UX-11 Actual test evidence level/environment and not-run visible; static checks not labeled full gameplay validation.
UX-12 Accessible focus, labels, status and contrast; real screen reader/keyboard checks as available.
UX-13 Large source/diff/log views bounded and responsive under measured representative workloads.
UX-14 Physical iPhone Safari validation, including touch/keyboard/reload; desktop emulation separate.
UX-15 Model download, local inference and future external connections clearly distinguished; no secret disclosure or automatic spending.

## 9. Implementation order

After Phase 2/3 approval: reconcile current scaffold and audited APIs, create responsive shell and project/file state views, then request/plan flow and truthful model status, diff/review/approval, quality/evidence and recovery. Preview remains blocked until corresponding isolation gate. Implement interaction tests first with clearly labeled synthetic fixtures, then real device and actual model evidence. Full UI Studio and future service tiers remain out of scope.
