# Execution permission gate and sandbox threat model v1

Base PR #14 at 577d0fc6bce0a54ad0ed9def3a137bfbac5c75c9. PR #5 and PR #12 unchanged. This is a review-and-dispatch wrapper for the existing fixed local static validator, not an arbitrary-code runtime. Existing low-level validators remain callable by trusted code; application wiring and authentication are not implemented.

## Current policy

Only workspace-static is supported. The gate binds an explicit review to the task ID/revision/attempt, workspace revision/checksum, request hash, suite version/check IDs, time budget and denied permissions. Review tokens expire after two minutes, are one-use within a gate instance, and can be revoked before dispatch. At most 16 pending reviews; one active validation per instance. The trusted UI must display canonical review details and collect genuine approval. Hashes are not authentication; no cross-tab or persistent approval guarantee. Revocation does not cancel an active worker; the caller uses AbortSignal. No automatic approval or retry. No model output is executed. The gate rechecks task/workspace before dispatch and the worker validator rechecks before/after checks; this is not a transaction lock. Time budget applies to worker processing, not storage verification. Worker asset loading requires normal same-origin serving.

## Threat model for a future generated-code sandbox

Treat project text, dependencies, test output and generated code as untrusted. Protect project content, credentials, approval state, browser storage, other workspaces, host resources and billing. A same-origin Web Worker alone does not enforce this boundary.

Before enabling a generated-code adapter, require an independently reviewed isolation mechanism with no host credentials or application-origin storage access, denied outbound network by default, no arbitrary host shell/filesystem access, no installation or deployment privileges, bounded CPU/memory/output/wall time and observable cleanup. Bind user approval to exact candidate contents, sandbox policy, runtime/version and test suite; stale or mismatched input must fail closed. Runner evidence must not be trusted solely because its schema is valid. Separate test outcomes from code-edit approvals.

Acceptance tests must demonstrate isolation and resource limits on harmless synthetic fixtures, including blocked storage/network access, timeout/cancellation, oversized output, stale result rejection, and no task or workspace mutation. Actual browser/WebKit/iPhone behavior, suspension limitations, authenticated approval UI, runtime evidence provenance, and durable replay controls need separate validation. Do not implement a bypass or substitute a same-origin eval/Worker for isolation. No remote execution, paid services, BYOS or main merge without separate approval.

This PR uses existing real Node worker-thread bridge plus synthetic memory storage for unit/integration tests. No new dependencies. PR #12 failure remains a formal integration blocker; PR #5 real-model feasibility remains unresolved. Independent Codex review pending.
