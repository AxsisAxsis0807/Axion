import test from 'node:test';
import assert from 'node:assert/strict';
import { createQwen35BrowserAdapter } from '../src/models/qwen35-browser-adapter.mjs';

// Runtime doubles; no real weights or GPU. Gates are controlled promises, not sleeps.
const args = { instruction: 'Synthetic fix', allowedPaths: ['game.js'], files: { 'game.js': 'old' } };
const answer = { changes: [{ path: 'game.js', content: 'new' }] };
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const aborted = { name: 'AbortError' };
function fixture({ stopping = true } = {}) {
  const calls = { imports: 0, loads: 0, tokens: 0, generations: 0, disposals: 0, decodes: 0 };
  const hooks = { load: async () => {}, tokenize: async () => {}, generate: async () => {}, dispose: async () => {}, decode: () => JSON.stringify(answer) };
  const tokenizer = async () => { calls.tokens++; await hooks.tokenize(); return { input_ids: { dims: [1, 3] } }; };
  tokenizer.apply_chat_template = () => 'formatted';
  tokenizer.batch_decode = () => { calls.decodes++; return [hooks.decode()]; };
  const runtime = {
    AutoConfig: { from_pretrained: async () => ({ model_type: 'qwen3_5', architectures: ['Qwen3_5ForConditionalGeneration'] }) },
    AutoTokenizer: { from_pretrained: async () => tokenizer },
    Qwen3_5ForCausalLM: { from_pretrained: async () => { calls.loads++; await hooks.load(); return {
      async generate(options) { calls.generations++; await hooks.generate(options); return { slice: () => 'completion' }; },
      async dispose() { calls.disposals++; await hooks.dispose(); },
    }; } },
  };
  if (stopping) runtime.StoppingCriteria = class {};
  const adapter = createQwen35BrowserAdapter({ supportsWebGPU: () => true, importTransformers: async () => { calls.imports++; return runtime; } });
  return { adapter, calls, hooks };
}

test('already cancelled request does not import runtime or load weights', async () => {
  const { adapter, calls } = fixture(); const c = new AbortController(); c.abort();
  await assert.rejects(adapter.propose({ ...args, signal: c.signal }), aborted);
  assert.equal(calls.imports, 0);
  assert.deepEqual(await adapter.propose(args), answer);
});
test('invalid signal fails before runtime import', async () => {
  const { adapter, calls } = fixture();
  await assert.rejects(adapter.propose({ ...args, signal: {} }), /AbortSignal/);
  assert.equal(calls.imports, 0);
});
test('cancellation during load retains reservation and never starts generation', async () => {
  const { adapter, calls, hooks } = fixture(); const c = new AbortController(), gate = deferred(), entered = deferred();
  hooks.load = async () => { entered.resolve(); await gate.promise; };
  const p = adapter.propose({ ...args, signal: c.signal });
  const check = assert.rejects(p, aborted); check.catch(() => {});
  await entered.promise; c.abort();
  try { await assert.rejects(adapter.propose(args), /already in progress/); } finally { gate.resolve(); }
  await check; assert.equal(calls.generations, 0); assert.equal(calls.disposals, 0);
  assert.deepEqual(await adapter.propose(args), answer); assert.equal(calls.loads, 1);
});
test('cancellation during tokenization never starts generation', async () => {
  const { adapter, calls, hooks } = fixture(); const c = new AbortController();
  hooks.tokenize = async () => { c.abort(); };
  await assert.rejects(adapter.propose({ ...args, signal: c.signal }), aborted);
  assert.equal(calls.generations, 0); assert.equal(calls.disposals, 0);
});
test('stopping criterion observes abort, discards completion and holds slot through cleanup', async () => {
  const { adapter, calls, hooks } = fixture(); const c = new AbortController(), gate = deferred(), entered = deferred(), cleanup = deferred(), disposing = deferred();
  hooks.generate = async options => { entered.resolve(options); await gate.promise; };
  hooks.dispose = async () => { disposing.resolve(); await cleanup.promise; };
  const p = adapter.propose({ ...args, signal: c.signal });
  const settled = p.then(() => 'fulfilled', e => e.name);
  try {
    const options = await entered.promise;
    assert.ok(options.stopping_criteria);
    assert.deepEqual(options.stopping_criteria._call([[1], [2]]), [false, false]);
    c.abort(); assert.deepEqual(options.stopping_criteria._call([[1], [2]]), [true, true]);
    await assert.rejects(adapter.propose(args), /already in progress/);
    gate.resolve();
    assert.equal(await Promise.race([disposing.promise.then(() => 'disposing'), settled]), 'disposing');
    await assert.rejects(adapter.load(), /cleanup in progress/);
    await assert.rejects(adapter.propose(args), /already in progress/);
    assert.equal(calls.decodes, 0);
  } finally { gate.resolve(); cleanup.resolve(); await settled; }
  assert.equal(await settled, 'AbortError'); assert.equal(calls.disposals, 1);
  hooks.generate = async () => {}; assert.deepEqual(await adapter.propose(args), answer); assert.equal(calls.loads, 2);
});
test('signal with unavailable stopping API fails before generation', async () => {
  const { adapter, calls } = fixture({ stopping: false });
  await assert.rejects(adapter.propose({ ...args, signal: new AbortController().signal }), /stopping criteria/i);
  assert.equal(calls.generations, 0);
});
test('cancelled generation with disposal failure preserves errors and blocks retry', async () => {
  const { adapter, calls, hooks } = fixture(); const c = new AbortController();
  hooks.generate = async () => { c.abort(); }; hooks.dispose = async () => { throw Error('release failed'); };
  await assert.rejects(adapter.propose({ ...args, signal: c.signal }), e => e instanceof AggregateError && e.errors[0].name === 'AbortError' && e.errors[1].message === 'release failed');
  await assert.rejects(adapter.load(), /cleanup failed/); assert.equal(calls.loads, 1);
});
test('late cancellation during decode cannot return a proposal', async () => {
  const { adapter, hooks } = fixture(); const c = new AbortController();
  hooks.decode = () => { c.abort(); return JSON.stringify(answer); };
  await assert.rejects(adapter.propose({ ...args, signal: c.signal }), aborted);
});
test('runtime failure during cancellation retains original error after disposal', async () => {
  const { adapter, calls, hooks } = fixture(); const c = new AbortController();
  hooks.generate = async () => { c.abort(); throw Error('runtime failed'); };
  await assert.rejects(adapter.propose({ ...args, signal: c.signal }), /runtime failed/);
  assert.equal(calls.disposals, 1);
});
test('successful uncancelled proposal accepts signal without changing normal output', async () => {
  const { adapter, calls } = fixture();
  assert.deepEqual(await adapter.propose({ ...args, signal: new AbortController().signal }), answer);
  assert.equal(calls.disposals, 0);
});
