/**
 * Browser-local inference with Qwen3.5-2B, using a community ONNX conversion.
 * No generation API, uploaded source code, or automatic model download.
 * Loading weights occurs only after load() or propose() is deliberately called.
 * Actual GPU/OS compatibility must be tested on the target device.
 */
export const QWEN35_MODEL_ID = 'huggingworld/Qwen3.5-2B-ONNX';

export function parseQwenChanges(value) {
  if (typeof value !== 'string') throw new Error('Model output is not text');
  const trimmed = value.trim();
  const json = trimmed.startsWith('\`\`\`')
    ? trimmed.match(/^\`\`\`(?:json)?\s*([\s\S]*?)\s*\`\`\`$/i)?.[1]
    : trimmed;
  if (!json) throw new Error('Model output does not contain a JSON object');
  let parsed;
  try { parsed = JSON.parse(json); }
  catch { throw new Error('Model output is not valid JSON'); }
  if (!parsed || !Array.isArray(parsed.changes)) {
    throw new Error('Model output requires a changes array');
  }
  // AxionEngine additionally enforces allowed file paths, sizes and approval.
  return parsed;
}

export function createQwen35BrowserAdapter({
  importTransformers = () => import('@huggingface/transformers'),
  supportsWebGPU = () => Boolean(globalThis.navigator?.gpu && globalThis.isSecureContext),
  maxNewTokens = 1024,
} = {}) {
  if (typeof importTransformers !== 'function' || typeof supportsWebGPU !== 'function') {
    throw new TypeError('Invalid model runtime hooks');
  }
  if (!Number.isSafeInteger(maxNewTokens) || maxNewTokens < 1 || maxNewTokens > 2048) {
    throw new RangeError('Invalid token budget');
  }
  let loading;
  async function load() {
    if (!supportsWebGPU()) {
      throw new Error('WebGPU in a secure context is required; no download started');
    }
    if (!loading) {
      loading = (async () => {
        const runtime = await importTransformers();
        const processor = await runtime.AutoProcessor.from_pretrained(QWEN35_MODEL_ID);
        const model = await runtime.Qwen3_5ForConditionalGeneration.from_pretrained(QWEN35_MODEL_ID, {
          dtype: { embed_tokens: 'q4', vision_encoder: 'fp16', decoder_model_merged: 'q4' },
          device: 'webgpu',
        });
        return { processor, model };
      })().catch(error => { loading = undefined; throw error; });
    }
    return loading;
  }

  return {
    execution: 'local',
    modelId: QWEN35_MODEL_ID,
    load,
    async propose({ instruction, allowedPaths, files }) {
      const { processor, model } = await load();
      const messages = [
        { role: 'system', content: 'You are a careful game and tool developer. Return only valid JSON in this exact format: {"changes":[{"path":"allowed/path.js","content":"complete replacement file contents"}]}. Do not explain. Change only paths explicitly allowed.' },
        { role: 'user', content: JSON.stringify({ task: instruction, allowedPaths, files }) },
      ];
      const prompt = processor.apply_chat_template(messages, {
        add_generation_prompt: true,
        enable_thinking: false,
      });
      const inputs = await processor(prompt);
      const output = await model.generate({ ...inputs, max_new_tokens: maxNewTokens, do_sample: false });
      const promptLength = inputs.input_ids.dims.at(-1);
      const generatedTokens = output.slice(null, [promptLength, null]);
      const text = processor.batch_decode(generatedTokens, { skip_special_tokens: true })[0];
      return parseQwenChanges(text);
    },
  };
}
