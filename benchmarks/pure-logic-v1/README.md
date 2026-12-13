# Axion synthetic pure-logic benchmark calibration v1

Status: authored test fixtures, not actual AI evaluation or Phase 4 runtime implementation. Base design branch 74130e5dddd8302e25fc19343dd6aa6cdc742455. No foundation files, workflow, model or package dependency changes. No new PR/Actions invocation: private Actions free quota and overage protection remain unverified.

Run from repository root: `node --test benchmarks/pure-logic-v1/verify-fixtures.mjs`. Uses fixed authored imports; no candidate evaluation, model download, external services or generated-code execution. The tests check reference correctness and intentionally flawed baseline classification. 29 distinct scenarios x 2 = 58 tests. G01 6 (2 expected baseline mismatches), G02 7 (3), T01 6 (3), T02 10 (3). Reference 29/29 expected pass; baseline 18/29 correct, 11/29 deliberately incorrect. A passing classification test means the known flaw was observed, NOT that baseline is correct. Actual locally executed fixture verification on Node v22.16.0: 58 pass, 0 fail, 0 skip. SHA-256 of locally tested files:

- baseline.mjs: 70ca3c40743c5796f01b6dc16c0a1a3a6a41c43f23fbfc77fea353f0f09712d3
- reference.mjs: 27bf6615a8ca2d9eb41a4c00a599c03c4d9d32e2a9030b1e3c56813cf64d76c4
- verify-fixtures.mjs: 2604aba074ba16ee63d1b3a375a8ea1b35c6249a320957afcfd39c67fb23b8a4

No independent reviewer yet. No model, generated-code sandbox, browser/device, full game/tool behavior, RAG evaluation, 163 foundation regression or semantic model benchmark claim. TASKS.md specifies prompt boundary. Future actual runner must isolate candidate, bind exact candidate and fixture revision, deny access to reference/oracles and record actual inference/semantic evidence separately. Do not simply import arbitrary model-produced code into Node or host browser. Public/repository-visible material cannot be claimed as held-out. U01/X01/X02/X03 remain next fixture plans, subject to capability and audited foundation gates.
