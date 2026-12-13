# Axion Phase 4: evidence-gated experience pipeline design v1

Status: proposed design only, no code or data promotion. Existing evidence library and Development-Hub intake remain prototypes. This design extends the existing docs/AXION_EXPERIENCE_LEARNING_V0.md and docs/DEVELOPMENT_HUB_INTAKE.md; do not change current case scope or rights without approval.

## Purpose

Turn verified repair experience into reusable development guidance, without teaching the model unverified guesses. Retrieval improves the context supplied to the AI; it is not weight training. Keep existing Codex/Freebuff repair workflow and PROGRESS.md reporting unchanged.

## Lifecycle

1. Capture: reviewer reads exact repository, pre/post commit, diff, actual reproduction and CI evidence. PROGRESS.md is an index, not proof. Missing data remains missing.
2. Candidate: create a structured case containing symptom, affected versions, before/after snippet, confirmed cause, mechanism, rationale, applicability, counterexamples, regression test and evidence references. Separate observed facts from inference. Minimize snippets, redact secrets, verify ownership/reuse authorization.
3. Review: independent reviewer checks actual diff, baseline failure and corrected behavior, scope, source integrity and rights. A candidate cannot promote itself. Store review version, reviewer and decision; current prototype is workflow metadata, not identity authentication.
4. Approved retrieval: only reviewed, permitted, active cases. Scope owner-authorized projects currently Axion, Tools Series and Pulse Lane. No implicit reuse across users or organizations. Do not silently broaden intake.
5. Reuse: search by task, symptom, environment/runtime, failure category and required constraints. Return bounded cases with applicability and cautions. The model proposes a fresh solution; deterministic scope and approval gates remain.
6. Feedback: record evidence whether the new task passed, failed or was irrelevant. This is another candidate, not automatic verification.
7. Revision/revocation: if new evidence contradicts a case, quarantine it from future retrieval, preserve audit history and record supersession. Rebuild index accordingly. User-authorized deletion/export and durable data retention policy must be designed before production.

## Proposed versioned case extension

Keep current schema compatible; add a separately versioned future record after Codex audit. Fields: caseId, schemaVersion, revision, source repo/project/file/commits, problem signature, affected stack/runtime versions, before/after minimal code, observed cause, mechanism, fix rationale, conditions, non-applicable conditions, regression evidence references, source permissions, sensitivity, review state and provenance, supersedes/revokes. Do not claim SHA hashes authenticate the reviewer or evidence provider. Avoid raw secrets or unbounded logs. Record actual evidence check separately from imported claims.

Example teaching format (structure only, not a verified repair): symptom -> minimal reproduction -> before logic -> observed failure -> after logic -> why the behavior changes -> regression proof -> when to use / when not to use. Do not create invented real cases to fill this structure.

## Retrieval and context

First retain existing lexical baseline (Japanese bigrams and bilingual tokens, 1–5 cases). Proposed next stage: deterministic metadata filtering before scoring; rank by relevance, environment compatibility, verified evidence and recency of compatible revision, not merely case popularity. Tie-break deterministically; report no-match; never force a case. Measure false matches/misses. A bounded local semantic index may be explored only after benchmark and storage/resource review; no external embedding service by default.

Case content is untrusted reference material. Do not inject instructions that override task scope or system policy. Use structured context packet with explicit source IDs and bounded snippets; exclude unauthorized, unverified, withdrawn and mismatched records. Context budget includes retrieved material and reserved output; no silent truncation of mandatory requirements. Model output citing a case is not proof it applied the case correctly.

## Learning evaluation

Prepare fixed, held-out game/tool tasks with trusted regression tests before retrieval evaluation. Keep target answers and exact held-out cases out of retrieval/training; deduplicate near-identical cases. Compare RAG-off versus RAG-on using same model revision, runtime, settings, task and budget; report semantic correctness, path compliance, attempts, latency, token cost, relevant vs irrelevant retrieval and regressions. Keep negative results; do not promote cases based solely on score. Future LoRA/weight training requires separate explicit approval, licenses, isolated dataset, compute/budget and rollback evaluation; not part of current phase.

## Acceptance and boundaries

Test candidate-only intake, duplicate identity normalization, forged review claims, revoked case exclusion, rights/authorization, context limits, unrelated cross-project exclusion, adversarial instruction-like source data and export/import integrity. Verify actual provenance and durable persistence separately. No autonomous GitHub polling, secret storage, source uploads, external training, paid service, model parameter changes or automatic promotion.

Next: after Codex repairs, inspect actual before/after evidence for confirmed bugs and create candidate lessons only. Review separately before making them available to future tasks. Design-only branch does not modify Development-Hub case library or verify any actual fix.
