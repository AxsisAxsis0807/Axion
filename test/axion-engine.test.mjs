import test from 'node:test';
import assert from 'node:assert/strict';
import { AxionEngine } from '../src/core/axion-engine.mjs';

const local = propose => ({ execution: 'local', propose: async args => propose(args) });
const engineWith = (propose, files = { 'game.js': 'old' }, options = {}) => new AxionEngine({
  model: local(propose), files, ...options
});
const edit = content => ({ changes: [{ path: 'game.js', content }] });
const prepare = engine => engine.propose({ instruction: 'Improve game', allowedPaths: ['game.js'] });

test('external or unverified adapters cannot call any model', () => {
  let calls = 0;
  assert.throws(() => new AxionEngine({ model: { execution: 'external', propose() { calls++; } } }), /local/);
  assert.equal(calls, 0);
});

test('proposal alone does not modify files', async () => {
  const engine = engineWith(() => edit('new'));
  const draft = await prepare(engine);
  assert.equal(engine.files()['game.js'], 'old');
  assert.match(draft.note, /No workspace files/);
});

test('requires exact approval and successful test before applying', async () => {
  const engine = engineWith(() => edit('new'));
  const draft = await prepare(engine);
  await assert.rejects(engine.apply({ draftId: draft.id, approvalHash: 'wrong', test: async () => true }), /approval/);
  await assert.rejects(engine.apply({ draftId: draft.id, approvalHash: draft.approvalHash }), /validation function/);
  assert.equal(engine.files()['game.js'], 'old');
  await engine.apply({ draftId: draft.id, approvalHash: draft.approvalHash, test: async files => files['game.js'] === 'new' });
  assert.equal(engine.files()['game.js'], 'new');
});

test('validation failure never applies edits', async () => {
  const engine = engineWith(() => edit('new'));
  const draft = await prepare(engine);
  await assert.rejects(engine.apply({ draftId: draft.id, approvalHash: draft.approvalHash, test: async () => false }), /Validation/);
  assert.equal(engine.files()['game.js'], 'old');
});

test('throwing validator never applies edits', async () => {
  const engine = engineWith(() => edit('new'));
  const draft = await prepare(engine);
  await assert.rejects(engine.apply({ draftId: draft.id, approvalHash: draft.approvalHash, test: async () => { throw Error('test failed'); } }), /test failed/);
  assert.equal(engine.files()['game.js'], 'old');
});

test('detects stale proposals and avoids overwrites', async () => {
  const engine = engineWith(() => edit('new'));
  const draft = await prepare(engine);
  engine.setFileForSync('game.js', 'edited elsewhere');
  await assert.rejects(engine.apply({ draftId: draft.id, approvalHash: draft.approvalHash, test: async () => true }), /conflict/);
  assert.equal(engine.files()['game.js'], 'edited elsewhere');
});

test('blocks changes outside allowed paths', async () => {
  const engine = engineWith(() => ({ changes: [{ path: 'other.js', content: 'bad' }] }));
  await assert.rejects(prepare(engine), /Unexpected/);
});

test('rejects path traversal and sensitive paths', async () => {
  const engine = engineWith(() => edit('new'));
  for (const path of ['../game.js', '/root', '.env', 'secrets/key', 'src\\evil.js', 'x//y', 'private.pem', '.env.local', '.ssh/config', '__proto__']) {
    await assert.rejects(engine.propose({ instruction: 'test', allowedPaths: [path] }), /path/);
  }
});

test('rejects duplicate patches', async () => {
  const engine = engineWith(() => ({ changes: [{ path: 'game.js', content: 'one' }, { path: 'game.js', content: 'two' }] }));
  await assert.rejects(prepare(engine), /duplicate/);
});

test('rejects over-limit patches', async () => {
  const engine = engineWith(() => ({ changes: [{ path: 'game.js', content: '123456' }] }), { 'game.js': 'a' }, { maxFileLength: 5 });
  await assert.rejects(prepare(engine), /generated content/);
});

test('rejects no-op patches', async () => {
  const engine = engineWith(() => edit('old'));
  await assert.rejects(prepare(engine), /Unchanged/);
});

test('can safely create a newly approved file', async () => {
  const engine = engineWith(() => ({ changes: [{ path: 'src/game.js', content: 'export const ready = true;' }] }), {});
  const draft = await engine.propose({ instruction: 'Create game', allowedPaths: ['src/game.js'] });
  assert.deepEqual(engine.files(), {});
  await engine.apply({ draftId: draft.id, approvalHash: draft.approvalHash, test: async files => files['src/game.js'].includes('ready') });
  assert.ok(engine.files()['src/game.js']?.includes('ready'));
});

test('provides scoped model context only', async () => {
  let received;
  const engine = engineWith(args => { received = args.files; return edit('new'); }, { 'game.js': 'old', 'notes.txt': 'private' });
  await prepare(engine);
  assert.deepEqual(received, { 'game.js': 'old' });
});

test('rejects late changes during async validation', async () => {
  const engine = engineWith(() => edit('new'));
  const draft = await prepare(engine);
  await assert.rejects(engine.apply({
    draftId: draft.id, approvalHash: draft.approvalHash,
    test: async () => {
      engine.setFileForSync('game.js', 'changed while validating');
      return true;
    }
  }), /conflict during validation/);
  assert.equal(engine.files()['game.js'], 'changed while validating');
});
