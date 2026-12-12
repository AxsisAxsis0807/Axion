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
      AutoProcessor: { from_pretrained: async id => {
        assert.equal(id, QWEN35_MODEL_ID);
        calls.processor++;
        return processor;
      } },
      Qwen3_5ForConditionalGeneration: { from_pretrained: async (id, opts) => {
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
