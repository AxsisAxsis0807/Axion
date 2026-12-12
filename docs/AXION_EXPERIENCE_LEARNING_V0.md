# Axion experience learning v0: evidence-gated retrieval

**Status: prototype / draft / NOT autonomous learning.**

## Owner-approved objective
All current and future game/tool projects may contribute *approved* repair lessons. Keep Freebuff/Codex's ordinary development and `PROGRESS.md` workflows unchanged. ChatGPT or an independent reviewer compares actual before/after Git code and test evidence, records root cause and generalizable mechanism, and keeps conjectures separate from confirmed results.

## Implementation
- `src/learning/experience-library.mjs`: in-memory, bounded, browser-compatible structured fix-case catalog. Each case needs problem, original code, corrected code, cause, mechanism, fix rationale, source project/file/commit IDs, reference evidence, and keywords.
- Intake is **candidate only**. A separate explicit review API is required to mark a case verified. Verified cases require test/reproduction evidence and a human acknowledgement that reuse rights are approved. This is a *workflow gate*, not cryptographic proof, license due diligence or actual CI execution.
- Retrieval searches **verified** cases only. It uses simple bilingual lexical token matching and Japanese bigrams, not embeddings, a semantic vector DB, or online search. Limits returned cases to 1–5. False positives and misses are expected; benchmark retrieval relevance before production use.
- `src/learning/knowledge-aware-adapter.mjs`: wraps an existing explicitly local model adapter; injects a bounded JSON packet of relevant evidence as **untrusted reference data** into its instruction. It never changes the allowed edit paths or approval mechanism in `AxionEngine`. No internet lookup, paid API, LoRA training, code writes, or background jobs are executed.
- `exportSnapshot()` produces a JSON-compatible snapshot for a future user-approved storage adapter. It is **not persistent storage itself**. The import API validates structure and review metadata but cannot verify authenticity of a forged JSON snapshot. Production needs provenance/permissions and a durable store.
- The optional demo uses a **fake model and synthetic case** for deterministic checks. Its fake evidence must not be used in real datasets.

## Recommended case pipeline
1. Freebuff/Codex fixes code with its existing workflow; `PROGRESS.md` contains the summary; Git commits and test logs contain inspectable evidence.
2. An independent reviewer obtains before/after commits, diffs and test output. Do not infer root causes from `PROGRESS.md` alone.
3. Reviewer creates a candidate. Store real before/after code sections and source references; exclude credentials and private content without permission.
4. Confirm license/reuse rights and explanations; review only after actual evidence checks. **A passing unit test in this prototype does not validate imported cases.**
5. Retrieve approved cases for future tasks. Compare RAG-off vs RAG-on using held-out game/tool problems. Keep evaluation data out of retrieval/training where appropriate.
6. LoRA examples may be derived from sufficiently verified cases later. Train only with explicit authorization and an approved compute environment. Test candidate models vs prior versions and preserve rollback.

## Commands
Run `node --test` for project tests. Run `node examples/experience-library-demo.mjs` for synthetic behavior only. No external packages are needed by this learning module.

## Limitations and safety
- This keyword-based search is *not* a fully tuned semantic RAG engine or proof of root causes. It is a composable first retrieval layer.
- Source code and case text are untrusted. Prompt injection, licensing, privacy and fabricated evidence require independent review. Basic secret detection catches some recognizable patterns only.
- Data remains local/private unless each project's authorization permits sharing; never send code or lessons to remote model services without explicit permission.
- The prototype has **no automatic observation of GitHub/Freebuff, no persistent database, no model parameter updates, and no real local Qwen inference validated**.
- iPhone Safari, resource usage and live inference remain unfinished validations.
