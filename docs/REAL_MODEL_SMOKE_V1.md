# Real Qwen model feasibility gate

Base: PR #4 at bacbd45308b20909c3e63bc8e2e5b9e7d845cf0e.
Scope: existing Qwen3.5-2B browser adapter, no model change, no production deployment or automatic edits.
Existing unit tests are not evidence of actual inference.

- Dependency installation and production bundling of the existing example.
- A bounded real Chromium WebGPU attempt with software GPU on a standard Linux Actions runner, synthetic score source only.
- Actual model artifacts fetched only within this explicitly requested experiment. No weights in Git, no inference API, no secrets, no external training.
- One attempt per explicit experiment branch PR opening. Standard runner only; no paid runner or provisioning. Owner must keep billing/overage disabled and have free allowance available.
- Success requires model load and a nonempty in-scope edit proposal. Logs include timing and raw proposal. This is not a semantic correctness benchmark, a security audit, a physical GPU measurement, or iPhone Safari evidence.
- Upstream conversion remains a third-party artifact with Apache-2.0 model-card metadata; exact revision/integrity and independent rights verification remain gates before production use. Do not load private project files.
- If dependency installation, bundling, download, WebGPU, inference, or JSON parsing fails, preserve the actual evidence for Codex. No mock substitution, automatic retries, or claims of compatibility.
- Local reproduction: npm install --no-save --package-lock=false playwright@1.66.0; npx playwright install chromium; node scripts/real-model-smoke.mjs. The test downloads large public weights.
- Production build: node --input-type=module -e "import {build} from 'vite'; await build({build:{rollupOptions:{input:'examples/qwen35-browser.html'},outDir:'dist-model-smoke'}})".
- No main merge. iPhone Safari HTTPS real-device test, task benchmark, independent audit and model selection remain pending.
