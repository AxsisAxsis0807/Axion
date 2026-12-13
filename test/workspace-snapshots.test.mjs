import test from 'node:test';
import assert from 'node:assert/strict';
import { WorkspaceSnapshots, openWorkspaceSnapshots } from '../src/workspaces/workspace-snapshots.mjs';

const id = 'project-001';
function memoryStore() {
  const records = new Map();
  return {
    records,
    async get(id) { return structuredClone(records.get(id) ?? null); },
    async compareAndSet(id, expected, next) {
      if ((records.get(id)?.revision ?? null) !== expected) return false;
      records.set(id, structuredClone(next)); return true;
    },
  };
}
async function setup() {
  const store = memoryStore(), workspaces = new WorkspaceSnapshots(store);
  const initial = await workspaces.create(id, { 'src/main.js': 'old', 'README.md': '日本語\n' });
  return { store, workspaces, initial };
}
test('create and reload preserve every text file and return isolated data', async () => {
  const { store, initial } = await setup();
  initial.files['src/main.js'] = 'tampered';
  const read = await new WorkspaceSnapshots(store).read(id);
  assert.equal(read.files['src/main.js'], 'old');
  assert.equal(read.files['README.md'], '日本語\n');
  assert.equal(read.revision, 0);
  assert.match(read.checksum, /^[a-f0-9]{64}$/);
});
test('workspace IDs isolate projects and duplicates are refused', async () => {
  const { workspaces } = await setup();
  await workspaces.create('project-002', { 'src/main.js': 'other' });
  assert.equal((await workspaces.read(id)).files['src/main.js'], 'old');
  assert.equal((await workspaces.read('project-002')).files['src/main.js'], 'other');
  assert.equal(await workspaces.read('project-003'), null);
  await assert.rejects(workspaces.create(id), /already exists/);
});
test('every successful edit stores all files and a previous snapshot', async () => {
  const { store, workspaces, initial } = await setup();
  const next = await workspaces.edit(id, 0, { 'src/main.js': 'new', 'src/new.js': '' });
  assert.equal(next.revision, 1);
  assert.deepEqual(next.files, { ...initial.files, 'src/main.js': 'new', 'src/new.js': '' });
  const reopened = new WorkspaceSnapshots(store);
  assert.deepEqual(await reopened.read(id), next);
  assert.deepEqual(await reopened.readPrevious(id), initial);
});
test('concurrent edits at the same revision permit only one write', async () => {
  const { store, workspaces } = await setup();
  const another = new WorkspaceSnapshots(store);
  const results = await Promise.allSettled([
    workspaces.edit(id, 0, { 'src/main.js': 'one' }),
    another.edit(id, 0, { 'src/main.js': 'two' }),
  ]);
  assert.equal(results.filter(x => x.status === 'fulfilled').length, 1);
  assert.equal((await workspaces.read(id)).revision, 1);
});
test('stale edit never overwrites a newer saved revision', async () => {
  const { workspaces } = await setup();
  const saved = await workspaces.edit(id, 0, { 'src/main.js': 'latest' });
  await assert.rejects(workspaces.edit(id, 0, { 'src/main.js': 'stale' }), /conflict/);
  assert.deepEqual(await workspaces.read(id), saved);
});
test('restore is explicit and makes a new revision without losing the current version', async () => {
  const { workspaces, initial } = await setup();
  const saved = await workspaces.edit(id, 0, { 'src/new.js': 'new file' });
  const restored = await workspaces.restorePrevious(id, 1);
  assert.equal(restored.revision, 2);
  assert.deepEqual(restored.files, initial.files);
  assert.deepEqual(await workspaces.readPrevious(id), saved);
});
test('missing or stale previous revision cannot restore', async () => {
  const { workspaces } = await setup();
  assert.equal(await workspaces.readPrevious(id), null);
  await assert.rejects(workspaces.restorePrevious(id, 0), /No matching/);
  await workspaces.edit(id, 0, { 'src/main.js': 'new' });
  await assert.rejects(workspaces.restorePrevious(id, 0), /conflict/);
});
test('tampered current content fails closed while previous remains readable', async () => {
  const { store, workspaces, initial } = await setup();
  await workspaces.edit(id, 0, { 'src/main.js': 'new' });
  store.records.get(id).current.files['src/main.js'] = 'corrupt';
  await assert.rejects(workspaces.read(id), /checksum/);
  await assert.rejects(workspaces.edit(id, 1, { 'src/main.js': 'overwrite' }), /checksum/);
  assert.deepEqual(await workspaces.readPrevious(id), initial);
});
test('checksum is bound to project and revision', async () => {
  const { store, workspaces } = await setup();
  const other = await workspaces.create('project-002', { 'src/main.js': 'other' });
  store.records.get(id).current = { ...other, id };
  await assert.rejects(workspaces.read(id), /checksum/);
});
test('unsafe paths and nontext values reject the whole edit', async () => {
  const { workspaces, initial } = await setup();
  for (const path of ['../outside', '/absolute', 'src\\bad.js', '.env.local', '.git/config', 'src/__proto__', 'private.key']) {
    await assert.rejects(workspaces.edit(id, 0, { 'src/main.js': 'new', [path]: 'bad' }), /Blocked/);
  }
  await assert.rejects(workspaces.edit(id, 0, { 'src/main.js': null }), /content/);
  assert.deepEqual(await workspaces.read(id), initial);
});
test('case aliases and file/directory collisions are rejected', async () => {
  const { workspaces, initial } = await setup();
  await assert.rejects(workspaces.edit(id, 0, { 'SRC/main.js': 'alias' }), /collision/);
  await assert.rejects(workspaces.edit(id, 0, { 'src/main.js/child': 'bad' }), /collision/);
  assert.deepEqual(await workspaces.read(id), initial);
});
test('workspace and per-file limits apply before writing', async () => {
  const { workspaces, initial } = await setup();
  await assert.rejects(workspaces.edit(id, 0, { 'big.js': 'x'.repeat(100_001) }), /content/);
  await assert.rejects(workspaces.edit(id, 0, Object.fromEntries(Array.from({ length: 201 }, (_, i) => ['f' + i, '']))), /count/);
  await assert.rejects(workspaces.edit(id, 0, Object.fromEntries(Array.from({ length: 21 }, (_, i) => ['f' + i, 'x'.repeat(100_000)]))), /size/);
  assert.deepEqual(await workspaces.read(id), initial);
});
test('unchanged edits do not consume a new revision', async () => {
  const { workspaces, initial } = await setup();
  assert.deepEqual(await workspaces.edit(id, 0, { 'src/main.js': 'old' }), initial);
  await assert.rejects(workspaces.edit(id, 0, {}), /Empty/);
});
test('storage failure rejects the save and keeps the prior record', async () => {
  const { store, workspaces, initial } = await setup();
  store.compareAndSet = async () => { throw new Error('Quota exceeded'); };
  await assert.rejects(workspaces.edit(id, 0, { 'src/main.js': 'new' }), /Quota/);
  assert.deepEqual(await workspaces.read(id), initial);
});
test('missing IndexedDB cannot silently fall back to memory', async () => {
  await assert.rejects(openWorkspaceSnapshots({ indexedDB: null }), /unavailable/);
});
