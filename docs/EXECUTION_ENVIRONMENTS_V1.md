# Execution environments v1

Base PR #15 at 25d84983603a0e77ebed6c8271346069c2609525. PR #5/#12 unchanged.

Fixed application-owned registry: local-worker-static is the only implemented candidate, with preliminary Worker API availability (or trusted injected test factory). local-isolated-code, github-actions, and byos are nonselectable placeholders. Listing availability does not certify a device, sandbox, external service, or account billing. Unknown/unavailable selections fail closed without fallback. No external credentials, URL, command, adapter loading, paid API or remote dispatch.

Permission gate includes environment ID and policy version in the review hash, retains the selected ID with the pending entry, rejects mismatched dispatch and rechecks availability before invoking the existing fixed static worker. For backward compatibility, omitted ID means local-worker-static only; it never chooses a different runner. Results record the environment ID and policy version. The existing trusted injection seam is not an AI/user plugin system. No generated code execution, automatic approval, cross-tab guarantee or actual UI selector is implemented.

Six additional Node tests cover registry state/copy isolation, unavailable and unknown environments, explicit identity binding, redirect rejection, missing native Worker and availability recheck. Existing worker tests include real Node threads; injected test adapters are not evidence of browser availability. PR #14 Chromium checks remain separate. Independent audit, PR #12 persistence repair, PR #5 real-model validation, iPhone and actual sandbox remain gates. No main merge.

Next: explicit project-level queue and bounded parallel scheduling of fixed validation only; durable scheduling awaits verified persistence. External adapter connection requires separate approval and actual privacy/cost/security verification.
