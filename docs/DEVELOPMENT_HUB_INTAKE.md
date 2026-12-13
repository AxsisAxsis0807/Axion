# Development-Hub intake for Axion (review-first prototype)

**Status: candidate intake only. Not live GitHub synchronization or autonomous learning.**

## Goal

Stages repair cases from the private owner-controlled Development-Hub into an in-memory Axion ExperienceLibrary for independent review. It cannot silently trust review metadata from a remote file. Learning from a fix remains an explicit gated step.

## Input contract

The caller supplies JSON-compatible data *after* it has obtained the content through an authorized GitHub or local-file mechanism. No token, URL, network fetch, automatic polling, or writes occur in this module:

~~~js
{
  schemaVersion: 1,
  source: {
    repository: 'AxsisAxsis0807/Development-Hub',
    commit: '<full 40-character Git SHA>'
  },
  cases: [
    // Each item follows ExperienceLibrary.addCandidate()'s documented structure.
  ]
}
~~~

Allowed source projects: "Axion", "Tools Series", "Pulse Lane". Maximum 50 cases per batch, with an overall library limit of 10,000. All-or-nothing preflight catches invalid cases and duplicates before any records are added. A case must contain *real* before/after snippets, source Git revisions, root cause, mechanism, rationale and test/reproduction evidence per the library validation rules.

## Review gate

The supplied repository/commit pair is **a claim, not an authenticated GitHub attestation**. The caller or reviewer must verify the exact source commit and original code diff, test logs, rights, and case provenance independently.

All cases enter as **candidate**, even if JSON includes status="verified", reviewedBy or rightsApproved. They do **not** appear in RAG search until the existing review API marks them verified and rights approved. Current review is an administrative gate, not cryptographic proof of an independent audit. No automatic approval is implemented.

## Data flow

1. Review the correct source repositories (Axion, Tools Series, Pulse Lane) and their exact commits/PRs.
2. Record a repair and its evidence in Development-Hub; no evidence is invented to fill gaps.
3. An authorized caller constructs a conformant manifest from reviewed original data.
4. Call \`stageDevelopmentHubCases(library, manifest)\` in the same isolated environment.
5. Independently verify the record before \`library.review(id, {decision: 'verified', reviewedBy, rightsApproved: true})\`.
6. The existing knowledge-aware adapter may retrieve relevant verified cases as untrusted reference data only.

## Explicit non-goals

- No private-repository auto-fetching or cross-repository write permissions.
- No persistence, background tasks, embeddings, LoRA parameter training, paid API, model download, or cloud execution.
- No proof of iPhone Safari compatibility or real Qwen model inference.
- No claim that synthetic tests correspond to actual repairs.

Run \`npm test\` (Node.js 22) to test the import/review boundary. The suite uses deterministic fixtures; production evidence still requires separate verification.
