# Qwen3.5 artifact preflight v1

Status: offline verification utility tested on authored synthetic files; real distribution NOT verified. Base c0fcd539c73f65fe7ccd73cdd10385cf007b3af1. No existing adapter, workflow, dependency or production source changed.

## Scope and mechanism

A model repository name or mutable main branch is insufficient evidence of artifact identity. The independent Node utility accepts an explicitly supplied full commit revision, saved public model metadata (id/sha/siblings including size and blobId or lfs size/SHA-256), and a local model directory. It verifies the exact parsed config bytes, validates the expected Qwen architecture and lists the expected Q4 embed_tokens and decoder_model_merged graphs, external data chunks and tokenizer files. Checks optional known configuration files when listed. Rejects duplicate metadata paths, missing files/metadata, invalid chunk counts and inconsistent chunk listing. Byte mode streams each selected local file and compares size and LFS SHA-256 or Git blob SHA-1 as appropriate. No network request, model execution, weight download or automatic repair.

Source reference: Transformers.js 4.3.2 packages/transformers/src/utils/model_registry/get_model_files.js blob 46764242116fe3835412d7ef5a1983a1ba1292e7; utils/model-loader.js blob d481659840c8d7b5e8d6852e94616e28da3d3623. These describe external data full-name/base-name precedence and .onnx_data/.onnx_data_1 naming. Current verifier targets the proposed text-only route rather than the upstream full multimodal registry. It deliberately rejects ambiguous/missing required metadata and applies a provisional cap of 64 chunks per session; actual distribution has not been inspected. No inference capability or file layout is asserted from the synthetic data.

## Commands

From repository root:

- node --test test/model-artifact-preflight.test.mjs
- node --check scripts/model-artifact-preflight.mjs
- node scripts/model-artifact-preflight.mjs METADATA_JSON LOCAL_MODEL_DIR REVISION metadata
- node scripts/model-artifact-preflight.mjs METADATA_JSON LOCAL_MODEL_DIR REVISION verify

metadata mode verifies the supplied config bytes and checks the required metadata listing, not weight bytes. verify mode additionally checks listed local bytes. Both require trusted input files and a stable local directory. A supplied hash is a consistency check, not proof of publisher identity, signature, license, or safe ONNX graph. The verifier is not a sandbox, does not inspect graph external tensor references, does not lock the files against mutation after verification, and does not prove the browser loads the same bytes. Actual runtime load must be bound to the same independently verified revision and artifacts; this standalone tool is not wired to the browser adapter. Do not start model download or inference until genuine metadata/revision and permitted usage are reviewed. No automatic fallback.

## Evidence

Node v22.16.0. Local commands above: syntax exit 0; initial 14/14 tests passed; final 15/15 tests passed, 0 fail, cancelled or skipped, after adding CLI end-to-end test. Tests include positive manifest, moving/wrong revision, wrong identity/architecture, absent Q4 core graph, missing/extra chunks, invalid count, full-name priority, duplicate paths, missing Git blob hash, LFS hash/size mismatch, optional file inclusion, actual synthetic local byte hashing with changed/truncated data and CLI config/file rejection. Actual synthetic files only, no ONNX inference. GitHub readback blobs match locally executed code: scripts/model-artifact-preflight.mjs 0a53d1cf52118482a3f8d3c8d81e804a046005b3; test/model-artifact-preflight.test.mjs 0af0395297b523af81d29032e11edc258f895f5c.

Hugging Face model API, onnx tree and raw config URL were inaccessible via current web retrieval. No genuine revision/hash invented. Metadata shape and expected file selection still require validation on actual distribution. Full repo regression, actual runtime build, real model, device, independent review and ten-round audit remain pending. No Actions or new PR until billing protection confirmed; main and PR #5 unchanged.

Next independent small task: generation concurrency and disposal/recovery using controlled runtime doubles, while preserving real artifact and inference gates.
