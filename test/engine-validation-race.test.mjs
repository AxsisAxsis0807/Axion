import test from 'node:test';
import assert from 'node:assert/strict';
import { AxionEngine } from '../src/core/axion-engine.mjs';

const make = () => new AxionEngine({ files: { 'game.js': 'old', 'settings.js': 'keep' }, model: {
  execution: 'local', async propose({ allowedPaths }) { return { changes: [{ path: allowedPaths[0], content: 'new' }] }; }
} });
const draft = (engine, path = 'game.js') => engine.propose({ instruction: 'Synthetic edit', allowedPaths: [path] });
const apply = (engine, proposal, test) => engine.apply({ draftId: proposal.id, approvalHash: proposal.approvalHash, test });

test('unrelated sync during validation is retained; retry validates fresh candidate', async () => {
  const e = make(), d = await draft(e);
  await assert.rejects(apply(e, d, async () => { e.setFileForSync('settings.js', 'synced'); return true; }), /conflict during validation/);
  assert.deepEqual(e.files(), { 'game.js': 'old', 'settings.js': 'synced' });
  await apply(e, d, async files => files['settings.js'] === 'synced' && files['game.js'] === 'new');
  assert.deepEqual(e.files(), { 'game.js': 'new', 'settings.js': 'synced' });
});
test('new file during validation is not lost', async () => {
  const e = make(), d = await draft(e);
  await assert.rejects(apply(e, d, async () => { e.setFileForSync('added.js', 'keep me'); return true; }), /conflict during validation/);
  assert.equal(e.files()['added.js'], 'keep me');
  assert.equal(e.files()['game.js'], 'old');
});
test('change then restore still invalidates in-flight validation', async () => {
  const e = make(), d = await draft(e);
  await assert.rejects(apply(e, d, async () => { e.setFileForSync('settings.js', 'temporary'); e.setFileForSync('settings.js', 'keep'); return true; }), /conflict during validation/);
  assert.equal(e.files()['game.js'], 'old');
});
test('concurrent disjoint apply cannot overwrite successful apply', async () => {
  const e = make(), a = await draft(e), b = await draft(e, 'settings.js');
  let release, entered;
  const gate = new Promise(r => { release = r; });
  const started = new Promise(r => { entered = r; });
  const slow = apply(e, a, async () => { entered(); await gate; return true; });
  const rejected = assert.rejects(slow, /conflict during validation/);
  await started;
  try { await apply(e, b, async () => true); } finally { release(); }
  await rejected;
  assert.deepEqual(e.files(), { 'game.js': 'old', 'settings.js': 'new' });
});
test('identical sync is not a content change', async () => {
  const e = make(), d = await draft(e);
  await apply(e, d, async () => { e.setFileForSync('settings.js', 'keep'); return true; });
  assert.deepEqual(e.files(), { 'game.js': 'new', 'settings.js': 'keep' });
});
test('changed target still rejects and preserves sync', async () => {
  const e = make(), d = await draft(e);
  await assert.rejects(apply(e, d, async () => { e.setFileForSync('game.js', 'external'); return true; }), /conflict during validation/);
  assert.equal(e.files()['game.js'], 'external');
});
