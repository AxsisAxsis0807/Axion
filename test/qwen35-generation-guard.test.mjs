import test from 'node:test';
import assert from 'node:assert/strict';
import { createQwen35BrowserAdapter } from '../src/models/qwen35-browser-adapter.mjs';

// Controlled runtime doubles only. No actual model or GPU execution.
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const args = { instruction: 'Synthetic fix', allowedPaths: ['game.js'], files: { 'game.js': 'old' } };
const answer = { changes: [{ path: 'game.js', content: 'new' }] };
function fixture() {
  const calls = { imports: 0, loads: 0, tokens: 0, generations: 0 };
  const hooks = { import: async () => {}, tokenize: async () => {}, generate: async () => {}, decode: () => JSON.stringify(answer) };
  const tokenizer = async () => { calls.tokens++; await hooks.tokenize(); return { input_ids: { dims: [1, 3] } }; };
  tokenizer.apply_chat_template = () => 'formatted';
  tokenizer.batch_decode = () => [hooks.decode()];
  const runtime = {
    AutoConfig: { from_pretrained: async () => ({ model_type: 'qwen3_5', architectures: ['Qwen3_5ForConditionalGeneration'] }) },
    AutoTokenizer: { from_pretrained: async () => tokenizer },
    Qwen3_5ForCausalLM: { from_pretrained: async () => { calls.loads++; return { dispose: async () => {}, generate: async () => { calls.generations++; await hooks.generate(); return { slice: () => 'completion' }; } }; } },
  };
  const adapter = createQwen35BrowserAdapter({ supportsWebGPU: () => true, importTransformers: async () => { calls.imports++; await hooks.import(); return runtime; } });
  return { adapter, calls, hooks };
}
function expectBusy(results) {
  assert.equal(results[0].status, 'fulfilled');
  assert.deepEqual(results[0].value, answer);
  for (const result of results.slice(1)) {
    assert.equal(result.status, 'rejected');
    assert.match(result.reason.message, /generation already in progress/i);
  }
}

test('cold concurrent proposals reserve the slot before model loading', async () => {
  const { adapter, calls, hooks } = fixture(); const gate = deferred();
  hooks.import = () => gate.promise;
  const all = Promise.allSettled([adapter.propose(args), adapter.propose(args), adapter.propose(args)]);
  gate.resolve(); expectBusy(await all);
  assert.deepEqual(calls, { imports: 1, loads: 1, tokens: 1, generations: 1 });
});
test('warm generation rejects overlapping calls without releasing the active slot', async () => {
  const { adapter, calls, hooks } = fixture(); await adapter.load();
  const gate = deferred(), entered = deferred();
  hooks.generate = async () => { entered.resolve(); await gate.promise; };
  const first = adapter.propose(args); await entered.promise;
  const all = Promise.allSettled([first, adapter.propose(args), adapter.propose(args)]);
  gate.resolve(); expectBusy(await all); assert.equal(calls.generations, 1);
  assert.deepEqual(await adapter.propose(args), answer); assert.equal(calls.generations, 2);
});
test('tokenization awaits under the same exclusive slot', async () => {
  const { adapter, calls, hooks } = fixture(); await adapter.load();
  const gate = deferred(), entered = deferred();
  hooks.tokenize = async () => { entered.resolve(); await gate.promise; };
  const first = adapter.propose(args); await entered.promise;
  const all = Promise.allSettled([first, adapter.propose(args)]);
  gate.resolve(); expectBusy(await all); assert.equal(calls.tokens, 1); assert.equal(calls.generations, 1);
});
test('load failure releases reservation and explicit retry can initialize', async () => {
  const { adapter, calls, hooks } = fixture(); hooks.import = async () => { throw Error('synthetic load failure'); };
  await assert.rejects(adapter.propose(args), /synthetic load failure/);
  hooks.import = async () => {}; assert.deepEqual(await adapter.propose(args), answer); assert.equal(calls.imports, 2);
});
test('tokenization failure releases reservation', async () => {
  const { adapter, calls, hooks } = fixture(); hooks.tokenize = async () => { throw Error('synthetic tokenizer failure'); };
  await assert.rejects(adapter.propose(args), /synthetic tokenizer failure/); assert.equal(calls.generations, 0);
  hooks.tokenize = async () => {}; assert.deepEqual(await adapter.propose(args), answer);
});
test('generation rejection releases reservation after disposal in the controlled double', async () => {
  const { adapter, calls, hooks } = fixture(); hooks.generate = async () => { throw Error('synthetic generation failure'); };
  await assert.rejects(adapter.propose(args), /synthetic generation failure/);
  hooks.generate = async () => {}; assert.deepEqual(await adapter.propose(args), answer); assert.equal(calls.generations, 2); assert.equal(calls.loads, 2);
});
test('invalid JSON releases reservation without returning a proposal', async () => {
  const { adapter, hooks } = fixture(); hooks.decode = () => 'not json';
  await assert.rejects(adapter.propose(args), /valid JSON/);
  hooks.decode = () => JSON.stringify(answer); assert.deepEqual(await adapter.propose(args), answer);
});
test('explicit load and proposal share a single initialization', async () => {
  const { adapter, calls } = fixture();
  const [, result] = await Promise.all([adapter.load(), adapter.propose(args), adapter.load()]);
  assert.deepEqual(result, answer); assert.equal(calls.loads, 1); assert.equal(calls.generations, 1);
});
