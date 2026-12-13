# Local static validation v1

Experimental, model-independent. Base PR #10 at 6bce9af8e03303c6a8900ff7baf218b927e6b655. Codex PR #5 untouched. No existing paths modified, no new dependencies.

The fixed workspace-static-v1 suite actually inspects saved text, never executes or imports project code. Rules: at least one nonblank recognized source file, no NUL in text, strict JSON parse for .json files (JSONC/comments not supported), and root package.json object/scripts shape when present. JSON and package checks pass when not applicable; source presence is mandatory. No JavaScript syntax parser, semantic game/tool tests, malware detector, or sandbox. A passing result means only these four checks passed; game-logic and tool-logic requests are explicitly unsupported.

The runner uses the existing execution contract to verify task/workspace freshness before and after checks, measures check-loop elapsed time, yields between fixed checks and observes cancellation and deadline between checks. A synchronous check cannot be preempted; this is not a hard timeout or external process termination. Storage verification is outside the measured check-loop budget. No task state changes, automatic approval or file edits. Results contain fixed check IDs/statuses, counts, suite version and request hash, no raw source, arbitrary logs or run token. The evidence retains unverified-runner-claim; the local method label is descriptive, not cryptographic attestation.

Node tests use real check functions and task/workspace logic with deterministic memory storage. No actual browser/iPhone, worker sandbox, external execution, model inference or independent audit is claimed. No paid services, remote dispatch, network calls, BYOS or main merge.

Next: browser-backed persistence checks and isolated execution adapter design; verified runner provenance and hard timeout are necessary before generated code can run.
