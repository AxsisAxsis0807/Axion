/**
 * Browser-local inference with Qwen3.5-2B, using a community ONNX conversion.
 * No generation API, uploaded source code, or automatic model download.
 * Loading weights occurs only after load() or propose() is deliberately called.
 * Text-only experiment; image input is not supported by this route.
 * Actual GPU/OS and ONNX artifact compatibility must be tested.
 */
export const QWEN35_MODEL_ID = 'huggingworld/Qwen3.5-2B-ONNX';

export function parseQwenChanges(value) {
  if (typeof value !== 'string') throw new Error('Model output is not text');
  const trimmed = value.trim();
  const json = trimmed.startsWith('```')
    ? trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)?.[1]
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
  let generating = false;
  let disposing = false;
  let cleanupFailure;
  async function load() {
    if (cleanupFailure) throw cleanupFailure;
    if (disposing) throw new Error('Model cleanup in progress');
    if (!supportsWebGPU()) {
      throw new Error('WebGPU in a secure context is required; no download started');
    }
    if (!loading) {
      loading = (async () => {
        const runtime = await importTransformers();
        // Transformers.js 4.3.2 selects the native multimodal session layout
        // in text-only mode when the requested CausalLM differs from the config architecture.
        const config = await runtime.AutoConfig.from_pretrained(QWEN35_MODEL_ID);
        if (config?.model_type !== 'qwen3_5' || config?.architectures?.[0] !== 'Qwen3_5ForConditionalGeneration' || config.is_encoder_decoder) {
          throw new Error('Unsupported model architecture for the text-only experiment');
        }
        const processor = await runtime.AutoTokenizer.from_pretrained(QWEN35_MODEL_ID);
        if (typeof processor !== 'function' || typeof processor.apply_chat_template !== 'function' || typeof processor.batch_decode !== 'function') {
          throw new Error('Text tokenizer or chat template unavailable');
        }
        const probe = processor.apply_chat_template([
          { role: 'system', content: 'Text-only template check.' },
          { role: 'user', content: 'Check.' },
        ], { add_generation_prompt: true, enable_thinking: false });
        if (typeof probe !== 'string' || !probe.trim()) throw new Error('Unusable chat template');
        const model = await runtime.Qwen3_5ForCausalLM.from_pretrained(QWEN35_MODEL_ID, {
          config,
          dtype: { embed_tokens: 'q4', decoder_model_merged: 'q4' },
          device: 'webgpu',
        });
        return { processor, model, StoppingCriteria: runtime.StoppingCriteria };
      })().catch(error => { loading = undefined; throw error; });
    }
    return loading;
  }

  return {
    execution: 'local',
    modelId: QWEN35_MODEL_ID,
    load,
    async propose({ instruction, allowedPaths, files, signal }) {
      if (generating) throw new Error('Generation already in progress');
      if (signal !== undefined && !(signal instanceof AbortSignal)) throw new TypeError('Expected AbortSignal');
      const checkCancelled = () => {
        if (signal?.aborted) throw new DOMException('Generation cancelled', 'AbortError');
      };
      checkCancelled();
      generating = true;
      try {
        const { processor, model, StoppingCriteria } = await load();
        checkCancelled();
        const messages = [
          { role: 'system', content: 'You are a careful game and tool developer. Return only valid JSON in this exact format: {"changes":[{"path":"allowed/path.js","content":"complete replacement file contents"}]}. Do not explain. Change only paths explicitly allowed.' },
          { role: 'user', content: JSON.stringify({ task: instruction, allowedPaths, files }) },
        ];
        const prompt = processor.apply_chat_template(messages, {
          add_generation_prompt: true,
          enable_thinking: false,
        });
        checkCancelled();
        const inputs = await processor(prompt);
        checkCancelled();
        let stoppingOptions = {};
        if (signal !== undefined) {
          if (typeof StoppingCriteria !== 'function') throw new Error('Runtime stopping criteria unavailable');
          const criterion = new class extends StoppingCriteria {
            _call(inputIds) { return inputIds.map(() => signal.aborted); }
          }();
          stoppingOptions = { stopping_criteria: criterion };
        }
        checkCancelled();
        let output;
        try {
          output = await model.generate({ ...inputs, max_new_tokens: maxNewTokens, do_sample: false, ...stoppingOptions });
          // A stopped generation may still return a partial output. Never expose it.
          checkCancelled();
        } catch (generationError) {
          // Do not reuse a model after a runtime generation failure.
          // Keep the generation reservation until disposal has settled.
          disposing = true;
          loading = undefined;
          try {
            if (typeof model.dispose !== 'function') throw new Error('Model disposal unavailable');
            await model.dispose();
          } catch (disposeError) {
            cleanupFailure = new AggregateError([generationError, disposeError], 'Model cleanup failed; adapter blocked');
            throw cleanupFailure;
          } finally {
            disposing = false;
          }
          throw generationError;
        }
        const promptLength = inputs.input_ids.dims.at(-1);
        const generatedTokens = output.slice(null, [promptLength, null]);
        const text = processor.batch_decode(generatedTokens, { skip_special_tokens: true })[0];
        checkCancelled();
        return parseQwenChanges(text);
      } finally {
        generating = false;
      }
    },
  };
}
