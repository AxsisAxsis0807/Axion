import test from 'node:test';
import assert from 'node:assert/strict';
import { createQwen35BrowserAdapter } from '../src/models/qwen35-browser-adapter.mjs';

// Controlled doubles only: disposal completion does not prove GPU memory recovery.
const args = { instruction: 'Synthetic fix', allowedPaths: ['game.js'], files: { 'game.js': 'old' } };
const answer = { changes: [{ path: 'game.js', content: 'new' }] };
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
function fixture({ hasDispose = true } = {}) {
  const calls = { loads: 0, generations: [], disposals: [] };
  const hooks = { generate: () => {}, dispose: async () => {}, tokenize: async () => {}, decode: () => JSON.stringify(answer) };
  const tokenizer = async () => { await hooks.tokenize(); return { input_ids: { dims: [1, 3] } }; };
  tokenizer.apply_chat_template = () => 'formatted';
  tokenizer.batch_decode = () => [hooks.decode()];
  const runtime = {
    AutoConfig: { from_pretrained: async () => ({ model_type: 'qwen3_5', architectures: ['Qwen3_5ForConditionalGeneration'] }) },
    AutoTokenizer: { from_pretrained: async () => tokenizer },
    Qwen3_5ForCausalLM: { from_pretrained: async () => {
      const id = ++calls.loads;
      const model = { generate() { calls.generations.push(id); return Promise.resolve(hooks.generate()).then(() => ({ slice: () => 'completion' })); } };
      if (hasDispose) model.dispose = async () => { calls.disposals.push(id); await hooks.dispose(); };
      return model;
    } },
  };
  const adapter = createQwen35BrowserAdapter({ supportsWebGPU: () => true, importTransformers: async () => runtime });
  return { adapter, calls, hooks };
}

test('generation rejection disposes failed model; explicit retry creates a fresh model', async () => {
  const { adapter, calls, hooks } = fixture();
  hooks.generate = async () => { throw Error('synthetic generation failure'); };
  await assert.rejects(adapter.propose(args), /synthetic generation failure/);
  assert.deepEqual(calls, { loads: 1, generations: [1], disposals: [1] });
  hooks.generate = () => {};
  assert.deepEqual(await adapter.propose(args), answer);
  assert.deepEqual(calls, { loads: 2, generations: [1, 2], disposals: [1] });
});
test('cleanup owns slot; explicit load and competing proposal cannot enter during disposal', async () => {
  const { adapter, calls, hooks } = fixture();
  const gate = deferred(), entered = deferred();
  hooks.generate = () => { throw Error('synthetic generation failure'); };
  hooks.dispose = async () => { entered.resolve('disposing'); await gate.promise; };
  const first = adapter.propose(args).then(() => 'unexpected success', error => error.message);
  try {
    assert.equal(await Promise.race([entered.promise, first]), 'disposing');
    await assert.rejects(adapter.load(), /cleanup in progress/i);
    await assert.rejects(adapter.propose(args), /generation already in progress/i);
    assert.equal(calls.loads, 1);
  } finally { gate.resolve(); await first; }
  assert.match(await first, /synthetic generation failure/);
  hooks.generate = () => {};
  assert.deepEqual(await adapter.propose(args), answer);
  assert.equal(calls.loads, 2);
});
test('cleanup rejection blocks all subsequent loads and proposals, preserving both errors', async () => {
  const { adapter, calls, hooks } = fixture();
  hooks.generate = () => { throw Error('generation failed'); };
  hooks.dispose = async () => { throw Error('release failed'); };
  await assert.rejects(adapter.propose(args), error => error instanceof AggregateError && /cleanup failed/i.test(error.message) && error.errors[0].message === 'generation failed' && error.errors[1].message === 'release failed');
  await assert.rejects(adapter.load(), /cleanup failed/i);
  await assert.rejects(adapter.propose(args), /cleanup failed/i);
  assert.deepEqual(calls, { loads: 1, generations: [1], disposals: [1] });
});
test('missing disposal capability blocks further initialization', async () => {
  const { adapter, calls, hooks } = fixture({ hasDispose: false });
  hooks.generate = () => { throw Error('generation failed'); };
  await assert.rejects(adapter.propose(args), /cleanup failed/i);
  await assert.rejects(adapter.load(), /cleanup failed/i);
  await assert.rejects(adapter.propose(args), /cleanup failed/i);
  assert.equal(calls.loads, 1);
});
test('malformed output is rejected without disposing a completed generation', async () => {
  const { adapter, calls, hooks } = fixture(); hooks.decode = () => 'not json';
  await assert.rejects(adapter.propose(args), /valid JSON/);
  hooks.decode = () => JSON.stringify(answer); assert.deepEqual(await adapter.propose(args), answer);
  assert.deepEqual(calls, { loads: 1, generations: [1, 1], disposals: [] });
});
test('tokenization failure before generation does not dispose model', async () => {
  const { adapter, calls, hooks } = fixture(); hooks.tokenize = async () => { throw Error('tokenization failed'); };
  await assert.rejects(adapter.propose(args), /tokenization failed/);
  hooks.tokenize = async () => {}; assert.deepEqual(await adapter.propose(args), answer);
  assert.deepEqual(calls, { loads: 1, generations: [1], disposals: [] });
});
test('healthy sequential generations retain single initialization', async () => {
  const { adapter, calls } = fixture();
  assert.deepEqual(await adapter.propose(args), answer); assert.deepEqual(await adapter.propose(args), answer);
  assert.deepEqual(calls, { loads: 1, generations: [1, 1], disposals: [] });
});
test('synchronous generate exception also invalidates and disposes model', async () => {
  const { adapter, calls, hooks } = fixture(); hooks.generate = () => { throw Error('sync generation failed'); };
  await assert.rejects(adapter.propose(args), /sync generation failed/);
  assert.deepEqual(calls.disposals, [1]);
  hooks.generate = () => {}; assert.deepEqual(await adapter.propose(args), answer);
  assert.deepEqual(calls.generations, [1, 2]);
});
