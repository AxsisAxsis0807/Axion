# Worker static validation v1

Sibling of PR #12; base PR #11 at 2b8d69f9ec297cf6ea50bb01814ca420817065dc. PR #5 and failing browser persistence PR #12 are unchanged; no integration until persistence is repaired.

Shared fixed rule module preserves the four existing static checks. The browser adapter constructs a dedicated module Web Worker, transfers only the verified text snapshot and request hash, checks the response, and terminates the worker on completion, cancellation, timeout or reported error. No generated source is evaluated/imported. The default worker is trusted application code; the injectable factory is a trusted testing seam, not a user or model extension point. A worker shares origin privileges and is not a security sandbox for arbitrary code. Browser module assets need normal same-origin loading; no external API or model is called.

The deadline covers worker startup, message transfer and processing, not storage verification. The host timer may be delayed by suspension or event-loop stalls, so this is termination when the host can act, not a guaranteed wall-clock deadline. On timeout or cancel incomplete results are discarded. Final task/workspace recheck and existing evidence validation apply; no evidence attestation, task writes, automatic approval, or execution of generated code. No global concurrency/replay prevention is implied by the per-instance active guard.

Tests use actual Node worker threads via a browser-message bridge, including a synthetic stalled worker; tests also exercise wrong responses via a test double. Browser Web Worker execution, WebKit/iPhone, CSP/security isolation and crash recovery remain unverified. No new dependencies, paid services, remote execution or main merge. Independent Codex audit pending.

Next: real browser worker test and dedicated sandbox design before any generated code execution. Keep PR #12 failure visible.
