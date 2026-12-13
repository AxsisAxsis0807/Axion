# Qwen3.5 text-only route: independent takeover repair candidate

Status: locally tested selection/control-flow repair candidate, not real-model acceptance. Base `93fee7189c3b9409f97320da83941e5e1ab9bc85` (independent Engine race repair on PR #5). Codex's local patches remain unavailable; do not double-apply.

## Evidence and mechanism
Original real smoke CI 49053302518 job 150887197716 failed at load after 1922 ms with WebGPU fp16 unsupported. Original adapter blob 2532617639ee887717c9161b32c3d63d29956512 explicitly selects the multimodal ConditionalGeneration class and an fp16 vision encoder, although its proposal input is text only.

Inspected Transformers.js tag 4.3.2 using GitHub file retrieval:
- packages/transformers/src/models/qwen3_5/modeling_qwen3_5.js (blob c819b89dbf65728761d68e10e4ca45a36373a3ac): Qwen3_5ForCausalLM is exported and inherits the conditional class.
- packages/transformers/src/models/registry.js (1c9e541a67de21366c485f17b1ae095a517df3ab): registers both Qwen3_5 model classes.
- packages/transformers/src/models/modeling_utils.js (6973b627ca1b4a46b6d2b36ac040c26543886fe3): resolveTypeConfig selects native multimodal type in textOnly mode when a CausalLM class loads a different ConditionalGeneration architecture; model loading uses that session configuration.
- packages/transformers/src/models/session_config.js (37b7ca85db5ae685ad4d950f37263d4017206acd): ImageTextToText text-only session map includes embed_tokens and decoder_model_merged, omitting vision_encoder.
- packages/transformers/src/configs.js: a supplied config is accepted by from_pretrained.

The patch checks model_type and native architecture, rejects encoder-decoder configuration, loads AutoTokenizer and checks a nonempty text-only chat template before creating the Q4 causal model, passing the checked config. It does not switch models, use an external inference API, or alter approval/apply flow. It does not prove Q4 operations avoid all FP16 requirements. Vision is unsupported in this text-only experiment, not removed from the product roadmap.

## Actual local tests
Node v22.16.0. Original adapter and test reconstructed with exact Git blob matches (original tests 35d8ade033835ea2f95081147e07eb497b67b22c). Original Engine repair and tests carried from base. Original four adapter tests plus Engine tests: 24/24 pass before adding new cases. Added six loader selection/rejection/retry cases. Before patch, adapter test command: 4 pass, 6 fail, exit 1. After patch, adapter 10/10 pass, full retrieved subset (20 Engine + 10 adapter) 30/30 pass, fail/cancel/skip 0, exit 0. node --check src/models/qwen35-browser-adapter.mjs exit 0. Executed node --test test/qwen35-browser-adapter.test.mjs and node --test test/*.test.mjs in local subset. The test doubles verify route and error handling, not actual runtime graph execution. Updated existing doubles for text-only interface; added six tests use both routes and run against original source to observe expected failures. GitHub blobs exactly match tested local files: adapter d05f5614c507b650f4bfb548ec4a4f7f4c962c27, tests 7c7c37bcde698a29b5eff840d7190483be270f33.

## Remaining requirements / limitations
Exact distribution config, immutable revision, file manifest including all external tensor data, hashes and conversion licensing remain unverified. Public model card/embedding listing available, complete file listing/config retrieval unsuccessful. Adapter still inherits existing default main revision behavior: do not start a new weight download/real experiment until revision and artifact checks are implemented and verified. This patch does not implement generation concurrency, disposal after failed generation, hard cancellation, token/input resource bounds, or actual device capability probing. These are separate small tasks. Full repo test suite, production build, real inference, semantic tests, WebKit/iPhone, independent audit all remain unverified. No Actions or PR opening until billing protection and remaining quota confirmed. No automatic fallback, paid inference, deployment or merge. Preserve base/candidate for comparison with Codex when its artifacts become available.
