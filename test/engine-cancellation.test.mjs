import test from 'node:test';
import assert from 'node:assert/strict';
import { AxionEngine } from '../src/core/axion-engine.mjs';
import { createQwen35BrowserAdapter } from '../src/models/qwen35-browser-adapter.mjs';

const args = { instruction: 'Fix game', allowedPaths: ['game.js'] };
const answer = { changes: [{ path: 'game.js', content: 'new' }] };
const make = propose => new AxionEngine({ files: { 'game.js': 'old', 'notes.txt': 'private' }, model: { execution: 'local', propose } });
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };
const abortError = { name: 'AbortError' };
const unchanged = engine => {
  assert.deepEqual(engine.files(), { 'game.js': 'old', 'notes.txt': 'private' });
  assert.deepEqual(engine.history(), []);
};

test('pre-aborted proposal never calls adapter', async () => {
  let calls = 0;
  const engine = make(async () => { calls++; return answer; });
  const c = new AbortController(); c.abort();
  await assert.rejects(engine.propose({ ...args, signal: c.signal }), abortError);
  assert.equal(calls, 0); unchanged(engine);
});
test('invalid signal fails before adapter call', async () => {
  let calls = 0;
  const engine = make(async () => { calls++; return answer; });
  await assert.rejects(engine.propose({ ...args, signal: {} }), /AbortSignal/);
  assert.equal(calls, 0); unchanged(engine);
});
test('forwards exact signal with only scoped file context', async () => {
  const c = new AbortController(); let received;
  const engine = make(async input => { received = input; return answer; });
  const draft = await engine.propose({ ...args, signal: c.signal });
  assert.equal(received.signal, c.signal);
  assert.deepEqual(received.files, { 'game.js': 'old' });
  assert.equal(draft.changes[0].after, 'new');
  assert.equal(engine.files()['game.js'], 'old');
});
test('legacy no-signal call preserves adapter input shape', async () => {
  let received;
  const engine = make(async input => { received = input; return answer; });
  const draft = await engine.propose(args);
  assert.deepEqual(received, { ...args, files: { 'game.js': 'old' } });
  await engine.apply({ draftId: draft.id, approvalHash: draft.approvalHash, test: async files => files['game.js'] === 'new' });
  assert.equal(engine.files()['game.js'], 'new');
});
test('adapter ignoring cancellation cannot publish a late proposal', async () => {
  const c = new AbortController(), gate = deferred(), entered = deferred();
  const engine = make(async () => { entered.resolve(); await gate.promise; return answer; });
  const pending = engine.propose({ ...args, signal: c.signal });
  const check = assert.rejects(pending, abortError); check.catch(() => {});
  await entered.promise; c.abort(); gate.resolve();
  await check; unchanged(engine);
  assert.equal((await engine.propose(args)).changes[0].after, 'new');
});
test('cancellation during real approval digest prevents draft publication', async t => {
  const c = new AbortController(); const engine = make(async () => answer);
  const original = crypto.subtle.digest.bind(crypto.subtle);
  t.mock.method(crypto.subtle, 'digest', async (...values) => { const result = await original(...values); c.abort(); return result; });
  await assert.rejects(engine.propose({ ...args, signal: c.signal }), abortError);
  unchanged(engine);
});
test('runtime and cleanup failure is not mislabeled as clean cancellation', async () => {
  const c = new AbortController();
  const failure = new AggregateError([Error('generation failed'), Error('release failed')], 'cleanup failed');
  const engine = make(async () => { c.abort(); throw failure; });
  await assert.rejects(engine.propose({ ...args, signal: c.signal }), error => error === failure);
  unchanged(engine);
});
test('Engine and Qwen adapter suppress cancelled output and wait for disposal', async () => {
  const c = new AbortController(); const entered = deferred(), run = deferred(), releasing = deferred(), release = deferred();
  let loads = 0, disposals = 0, decodes = 0;
  const tokenizer = async () => ({ input_ids: { dims: [1, 3] } });
  tokenizer.apply_chat_template = () => 'formatted';
  tokenizer.batch_decode = () => { decodes++; return [JSON.stringify(answer)]; };
  const runtime = {
    AutoConfig: { from_pretrained: async () => ({ model_type: 'qwen3_5', architectures: ['Qwen3_5ForConditionalGeneration'] }) },
    AutoTokenizer: { from_pretrained: async () => tokenizer },
    StoppingCriteria: class {},
    Qwen3_5ForCausalLM: { from_pretrained: async () => { loads++; return {
      async generate(options) { entered.resolve(options); await run.promise; return { slice: () => 'completion' }; },
      async dispose() { disposals++; releasing.resolve(); await release.promise; },
    }; } },
  };
  const adapter = createQwen35BrowserAdapter({ supportsWebGPU: () => true, importTransformers: async () => runtime });
  const engine = new AxionEngine({ files: { 'game.js': 'old', 'notes.txt': 'private' }, model: adapter });
  const pending = engine.propose({ ...args, signal: c.signal });
  const settled = pending.then(() => 'fulfilled', e => e.name);
  try {
    const options = await entered.promise;
    assert.ok(options.stopping_criteria);
    c.abort(); assert.deepEqual(options.stopping_criteria._call([[1]]), [true]);
    run.resolve();
    assert.equal(await Promise.race([releasing.promise.then(() => 'releasing'), settled]), 'releasing');
    await assert.rejects(engine.propose(args), /already in progress/);
    unchanged(engine); assert.equal(decodes, 0); assert.equal(loads, 1);
  } finally { run.resolve(); release.resolve(); await settled; }
  assert.equal(await settled, 'AbortError'); assert.equal(disposals, 1); unchanged(engine);
  const next = await engine.propose(args); assert.equal(next.changes[0].after, 'new'); assert.equal(loads, 2);
});
