import test from 'node:test';
import assert from 'node:assert/strict';
import { createQwen35BrowserAdapter, parseQwenChanges, QWEN35_MODEL_ID } from '../src/models/qwen35-browser-adapter.mjs';
import { AxionEngine } from '../src/core/axion-engine.mjs';

test('strict structured model output, including code fences', () => {
  assert.deepEqual(parseQwenChanges('```json\n{"changes":[]}\n```'), { changes: [] });
  assert.throws(() => parseQwenChanges('prose {"changes":[]}'), /valid JSON/);
  assert.throws(() => parseQwenChanges('{"x":1}'), /changes array/);
});

test('unsupported or insecure browser does not fetch model assets', async () => {
  let imports = 0;
  const adapter = createQwen35BrowserAdapter({
    supportsWebGPU: () => false,
    importTransformers: async () => { imports++; },
  });
  await assert.rejects(adapter.load(), /WebGPU/);
  assert.equal(imports, 0);
});

function fakeRuntime(text) {
  const calls = { processor: 0, model: 0, generations: 0 };
  const processor = async () => ({ input_ids: { dims: [1, 3] } });
  processor.apply_chat_template = () => 'formatted prompt';
  processor.batch_decode = () => [text];
  return {
    calls,
    runtime: {
      AutoConfig: { from_pretrained: async () => ({ model_type: 'qwen3_5', architectures: ['Qwen3_5ForConditionalGeneration'], is_encoder_decoder: false }) },
      AutoTokenizer: { from_pretrained: async id => {
        assert.equal(id, QWEN35_MODEL_ID);
        calls.processor++;
        return processor;
      } },
      Qwen3_5ForCausalLM: { from_pretrained: async (id, opts) => {
        assert.equal(id, QWEN35_MODEL_ID);
        assert.equal(opts.device, 'webgpu');
        calls.model++;
        return { generate: async () => {
          calls.generations++;
          return { slice: () => 'completion' };
        } };
      } },
    },
  };
}

test('model loader is single-flight and generates edit proposals only', async () => {
  const mock = fakeRuntime('{"changes":[{"path":"src/score.js","content":"export const score = 1;"}]}');
  const adapter = createQwen35BrowserAdapter({
    supportsWebGPU: () => true,
    importTransformers: async () => mock.runtime,
  });
  assert.equal(adapter.execution, 'local');
  await Promise.all([adapter.load(), adapter.load()]);
  assert.equal(mock.calls.processor, 1);
  assert.equal(mock.calls.model, 1);
  const engine = new AxionEngine({ files: { 'src/score.js': 'export const score = 0;' }, model: adapter });
  const proposal = await engine.propose({ instruction: 'Fix score', allowedPaths: ['src/score.js'] });
  assert.equal(mock.calls.generations, 1);
  assert.equal(engine.files()['src/score.js'], 'export const score = 0;');
  assert.equal(proposal.changes[0].after, 'export const score = 1;');
  await assert.rejects(engine.apply({ draftId: proposal.id, approvalHash: 'wrong', test: async () => true }), /approval/);
  assert.equal(engine.files()['src/score.js'], 'export const score = 0;');
});

test('malformed model output is rejected without changing files', async () => {
  const mock = fakeRuntime('not json');
  const adapter = createQwen35BrowserAdapter({ supportsWebGPU: () => true, importTransformers: async () => mock.runtime });
  const engine = new AxionEngine({ files: { 'src/score.js': 'safe' }, model: adapter });
  await assert.rejects(engine.propose({ instruction: 'Fix', allowedPaths: ['src/score.js'] }), /valid JSON/);
  assert.equal(engine.files()['src/score.js'], 'safe');
});

// Explicit runtime doubles: these tests inspect selection and control flow, not ONNX inference.
function routeRuntime({ config = { model_type: 'qwen3_5', architectures: ['Qwen3_5ForConditionalGeneration'], is_encoder_decoder: false }, template = () => 'formatted', failFirst = false } = {}) {
  const calls = [];
  let failed = false;
  const tokenizer = async () => ({ input_ids: { dims: [1, 3] } });
  tokenizer.apply_chat_template = template;
  tokenizer.batch_decode = () => ['{"changes":[{"path":"game.js","content":"new"}]}'];
  const model = { generate: async () => ({ slice: () => 'completion' }) };
  const runtime = {
    AutoConfig: { from_pretrained: async id => { assert.equal(id, QWEN35_MODEL_ID); calls.push('config'); return config; } },
    AutoTokenizer: { from_pretrained: async id => { assert.equal(id, QWEN35_MODEL_ID); calls.push('tokenizer'); return tokenizer; } },
    Qwen3_5ForCausalLM: { from_pretrained: async (id, options) => {
      assert.equal(id, QWEN35_MODEL_ID);
      assert.equal(options.config, config);
      assert.deepEqual(options.dtype, { embed_tokens: 'q4', decoder_model_merged: 'q4' });
      assert.equal(options.device, 'webgpu');
      calls.push('text-model');
      if (failFirst && !failed) { failed = true; throw new Error('synthetic load failure'); }
      return model;
    } },
    AutoProcessor: { from_pretrained: async () => { calls.push('vision-processor'); return tokenizer; } },
    Qwen3_5ForConditionalGeneration: { from_pretrained: async () => { calls.push('vision-model'); return model; } },
  };
  return { runtime, calls };
}
const adapterFor = mock => createQwen35BrowserAdapter({ supportsWebGPU: () => true, importTransformers: async () => mock.runtime });

test('text-only loader chooses two Q4 sessions without vision loader', async () => {
  const mock = routeRuntime();
  const adapter = adapterFor(mock);
  await Promise.all([adapter.load(), adapter.load()]);
  assert.deepEqual(mock.calls, ['config', 'tokenizer', 'text-model']);
});
test('unexpected architecture stops before tokenizer and weight loading', async () => {
  const mock = routeRuntime({ config: { model_type: 'qwen3_5', architectures: ['Qwen3_5ForCausalLM'] } });
  await assert.rejects(adapterFor(mock).load(), /architecture/i);
  assert.deepEqual(mock.calls, ['config']);
});
test('wrong model type stops before weight loading', async () => {
  const mock = routeRuntime({ config: { model_type: 'other', architectures: ['Qwen3_5ForConditionalGeneration'] } });
  await assert.rejects(adapterFor(mock).load(), /architecture/i);
  assert.deepEqual(mock.calls, ['config']);
});
test('encoder-decoder config stops before weight loading', async () => {
  const mock = routeRuntime({ config: { model_type: 'qwen3_5', architectures: ['Qwen3_5ForConditionalGeneration'], is_encoder_decoder: true } });
  await assert.rejects(adapterFor(mock).load(), /architecture/i);
  assert.deepEqual(mock.calls, ['config']);
});
test('unusable chat template stops before weights', async () => {
  const mock = routeRuntime({ template: () => { throw new Error('template unavailable'); } });
  await assert.rejects(adapterFor(mock).load(), /template/i);
  assert.deepEqual(mock.calls, ['config', 'tokenizer']);
});
test('failed text model initialization clears the load cache for explicit retry', async () => {
  const mock = routeRuntime({ failFirst: true });
  const adapter = adapterFor(mock);
  await assert.rejects(adapter.load(), /synthetic load failure/);
  await adapter.load();
  assert.deepEqual(mock.calls, ['config', 'tokenizer', 'text-model', 'config', 'tokenizer', 'text-model']);
});
