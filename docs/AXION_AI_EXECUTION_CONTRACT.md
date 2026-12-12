# AXION AI 開発実行契約 v0.1
Status: owner-approved direction; technical choices and model benchmarks remain unverified.
Scope: **AI model/runtime and agent core only**. Do not silently rewrite the entire original PDF or implement other phases.

## 0. What Axion is
- Axion is a **specialized AI developer for games and practical tools**. Great UI/UX, accurate game logic, audio sync, responsive input, performance, and rigorous testing are differentiators.
- General-purpose question answering, generic marketing websites, and unrelated website-building are **not initial targets**.
- Long term, successful game/tool-development experience may support new specialties; this does not authorize building them now.
- Axion is **not** simply a router that repeatedly calls paid third-party APIs.

## 1. AI architecture
1. **Model layer**: select legally usable open-weight coding model(s), run locally where technically viable, and evaluate alternatives using reproducible tests. Initially investigate small quantized models; **do not declare a model selected without real benchmark evidence**.
2. **Agent/controller layer**: requirements/specification guardian, task slicing, scope locking, context retrieval, edit proposal, diff review, bounded repair, and human approval.
3. **Quality layer**: static verification, automated tests, UI visual inspection, game-specific performance/audio/input tests, randomized Monkey Testing, deterministic reproduction (seed/event log), minimization of failures, regression corpus.
4. **Learning layer**: versioned reusable solutions, game components, design patterns, failures and test evidence. Retrieval memory is not equivalent to training or changing model weights; fine-tuning is a later evidence-based optional task.
5. **Execution adapters**: separate model inference and test/compile execution from agent decisions. Device-local by default where supported; BYOS/remote workers are future opt-in, not the initial prerequisite.

## 2. Cost and deployment
- Default policy **zero automatic spending**: no paid API, subscription, inference billing, free-tier spillover, cloud machine provisioning or model download with a fee without separately reviewed authorization.
- Development agents (Freebuff/Codex) are tooling used to **build** Axion, not dependencies that Axion end-users must run or pay for.
- Any available free development-model offering is distinct from Axion's own runtime. Verify current terms/limits and eligible use before integrating any service.
- Device-local inference still uses device RAM, compute, electricity, downloads, and storage. "No API charge" is not "zero resource cost".
- Mobile Safari cannot promise full operating-system background execution; BYOS is future optional path for long-running work.
- No automatic production deployment, main merge, destructive deletion, or release.

## 3. Model selection: mandatory evidence before integration
Candidate examples only, **not a mandated choice**: small instruct/code open-weight models such as Qwen2.5-Coder 0.5B/1.5B variants. Check model and quantization license, browser runtime support, memory, download size, warm/cold load time, output accuracy, battery/thermal impact, tool-call behavior, and security.
Evaluate using at least:
- One simple 2D game bug fix and one practical tool feature
- One UI improvement grounded in screenshots, checked for mobile layout issues
- One explicit wrong-file-edit rejection and one interrupted task recovery path
Record baseline outputs, time, memory, pass/fail, device+browser version. Do not infer iPhone compatibility from desktop emulation.

## 4. Development sequence
- **M0**: repository inventory and specification reconciliation. Identify legacy `docs/AXION_MVP_PLAN.md` statements (old generic product, Free/Pro features) that are historical/future, not current implementation authority. Preserve existing approved safety rules.
- **M1**: compare locally runnable model candidates with a small reproducible task suite. If no model meets requirements on the device, report the blocker, do not secretly substitute a paid API.
- **M2**: integrate one genuine local inference adapter with the existing proposal/diff/approval core. No mock output may be labeled AI inference.
- **M3**: securely persist revisioned work, introduce bounded repair and deterministic test evidence, then attach a game/tool quality suite.
- **M4**: add Monkey Testing and reproducible/minimized failure traces, device profiles plus real-device verification.
- **Later**: advanced self-improvement, UI studio, BYOS, distribution, and business model.

## 5. Safety and change governance
- Specification Guardian: authorized scope recorded per task; ask for approval if requirements conflict, exceed scope, change pricing/privacy architecture, or alter a critical design decision. Never silently weaken a safeguard.
- Independent reviewer examines changes against exact acceptance criteria and original approved requirements.
- Approval binds to the reviewed proposal; invalidate when content changes.
- Test and check the resulting code, not just generated text. Failing cases re-enter the queue with a maximum retry budget. Log failing conditions and replay data while protecting user content.
- Tests under emulation do not count as real iPhone Safari tests.
- No source code, project secrets or user data may be silently used to train external models.
- Preserve users' content and stop execution safely on serious security incidents. Public release remains gated and revocable.

## 6. What the next Freebuff/Codex task must return
For each small task: baseline/head SHA; exact requested paths; implementation plan; changed-file list and diff; evidence of real tests with command/output; model API billing verification when applicable; security findings; unsolved issues; draft PR URL. No unsupported claims of success.

### Immediate next task (do not start broader implementation)
**Model feasibility spike** only: research 2-3 legally usable open-weight coding-model/runtime combinations; add an executable reproducible browser/Node benchmark harness; run in an available environment; report iPhone Safari as **unverified until real device testing**. Prefer CPU/WASM fallback only if measured. Do not add a paid provider or invoke BYOS as a shortcut.

## 7. Relationship to other documents
- The original 4-page game-development PDF remains a design reference for the 6-step pipeline and Monkey/endpoint-profile tests.
- This document records **later user corrections** specifically for Axion's AI-core and implementation order: game/tool specialization; owned/open-weight model priority; local-first; default no automatic API spending; BYOS later.
- Existing `docs/AXION_MVP_PLAN.md` is an earlier roadmap and must not override later owner-approved requirements in this contract.
- If two requirements genuinely conflict, record the conflict for owner decision; never silently choose.
