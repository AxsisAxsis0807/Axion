# Qwen3.5-2B browser-local feasibility spike

**Status: UNVERIFIED real inference.** This is a gated experiment, not a production AI integration or successful device benchmark.

## Choice and origins
- Original open-weight model: https://huggingface.co/Qwen/Qwen3.5-2B (Apache 2.0).
- Browser-specific ONNX conversion (third party, not the upstream official weight repository): https://huggingface.co/huggingworld/Qwen3.5-2B-ONNX . Check the exact conversion's license, integrity, and file revisions before production use.
- Client runtime: Hugging Face `@huggingface/transformers` v4, WebGPU. Model and runtime downloads come from public hosts, but user project source code must not be sent to a remote inference API.

## How to test
1. Install with `npm install` using a current supported Node.js version.
2. Run `npm run model:dev` on a computer, and open `http://localhost:5173/examples/qwen35-browser.html` from that same computer.
3. In a secure context with working WebGPU, manually press **モデルを端末に読み込む**. This is the **first model download trigger** and may consume significant data, RAM, cache storage, and GPU memory. Stop if the browser becomes unstable.
4. Press **修正案を生成する**. Review the generated proposed edit. No real files are written and there is no fabricated demo output.
5. Measure the cold-load time, final memory usage if available, generation time, valid-JSON rate, and correctness. Record browser/OS/device. Repeat against candidate models separately.

## Critical limits
- **No model weights are committed** to GitHub, and none are pre-downloaded on install. This preserves repository size and keeps GitHub's normal file limits out of the flow.
- A browser may fail from unsupported GPU operators, out-of-memory, network failures, or text-generation formatting. `npm test` exercises deterministic mocks and contracts; **it is not evidence that Qwen3.5 actually runs**.
- iPhone Safari WebGPU must be checked on a **real iPhone** using **HTTPS**; opening a computer's plain HTTP LAN address may fail the secure-context check. No iPhone or Freebuff environment result has been established.
- This is a **text-only demonstration**, even though the source model supports images. The ONNX conversion is community-maintained.
- The response format may be wrong or truncated; the adapter rejects invalid JSON and `AxionEngine` rejects out-of-scope changes. There is no automated apply/release, cloud provider API billing, or persistent training.
- The first generation request after a successful load is executed locally in the browser via WebGPU. Fetching model artifacts does contact Hugging Face. No private workspace contents should be used until privacy/network behavior is independently audited.

## Go/no-go
Accept only after successful real inference and at least one genuine game bug-fix benchmark, one tool feature, and a documented device-performance assessment. Keep this branch/PR draft until independent review.
