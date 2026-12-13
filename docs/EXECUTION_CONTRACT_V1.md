# Execution contract v1

Experimental parallel development; base PR #9 at 265570789f406ef8f83e9b0f97bac974e390cad5. Codex model PR #5 untouched.

- Model-independent local validation requests bind task ID, task revision, attempt, exact saved workspace reference, a unique request ID, suite identifier, 100–120,000 ms requested timeout and local/no-network/no-spending policy. No source or run token in serialized requests.
- Preparation and freshness verification check active task token and verified workspace binding. Request hash covers normalized fields; unknown fields are rejected. No shell strings or arbitrary command arguments.
- Suite identifiers are placeholders for future trusted versioned implementations, not available runners. No execution, dispatch, job queue, actual timeout enforcement, sandbox or network isolation is implemented here. Policy fields are requirements for future runners, not proof of isolation.
- Evidence checks exact request hash, expected check IDs, result consistency and elapsed-time budget. Expected IDs must come from trusted suite registry, not AI output. Evidence is always labeled unverified-runner-claim; a hash is not a signature or proof that anything ran. No raw logs or source are stored in the contract. No automatic code approval or task completion.
- Read-time checks across separate stores are not transactional. Actual execution and acceptance require revalidation and a separately reviewed sandbox/runner, evidence provenance, cancellation and replay controls. No remote services, paid API, BYOS or new dependencies. Future external runner connection requires explicit authorization and verified billing/privacy controls.
- Node tests exercise actual contract, task and workspace modules using deterministic storage doubles. No real model, runtime sandbox, real browser or iPhone test is claimed. Independent Codex audit pending; no main merge.
