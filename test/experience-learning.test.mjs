import test from 'node:test';
import assert from 'node:assert/strict';
import { ExperienceLibrary } from '../src/learning/experience-library.mjs';
import { createKnowledgeAwareAdapter } from '../src/learning/knowledge-aware-adapter.mjs';
import { AxionEngine } from '../src/core/axion-engine.mjs';

const soundCase = {
  id: 'audio-volume-reset-01',
  title: 'ミュート解除後の音量リセット',
  symptom: '音量を0.4に設定してもミュート解除で最大音量になる',
  rootCause: '固定値1を使いユーザー設定を無視する',
  mechanism: 'GainNode初期化時に過去の音量を使わない',
  fixRationale: '保存された音量を使い設定を反映',
  before: 'gain.setValueAtTime(muted ? 0 : 1, time)',
  after: 'gain.setValueAtTime(muted ? 0 : userVolume, time)',
  source: { origin: 'owner', project: 'test-app', file: 'src/audio.js', beforeCommit: 'abcdef0', afterCommit: 'abcdef1' },
  keywords: ['音量', 'ミュート', 'audio', 'volume'],
  evidence: [{ kind: 'test', description: '音量維持テストを実行', reference: 'test/audio.test.js' }],
};
function verified() {
  const library = new ExperienceLibrary();
  library.addCandidate(soundCase);
  library.review(soundCase.id, { decision: 'verified', reviewedBy: 'local-reviewer', rightsApproved: true });
  return library;
}

test('candidate does not appear in retrieval before review', () => {
  const library = new ExperienceLibrary();
  library.addCandidate(soundCase);
  assert.deepEqual(library.search('音量 ミュート'), []);
  assert.equal(library.get(soundCase.id).status, 'candidate');
});
test('search returns related verified case, not unrelated case', () => {
  const library = verified();
  assert.equal(library.search('音量がミュート解除でリセット')[0].id, soundCase.id);
  assert.deepEqual(library.search('完全に無関係な通信エラー'), []);
});
test('review requires explicit rights acknowledgement', () => {
  const library = new ExperienceLibrary();
  library.addCandidate(soundCase);
  assert.throws(() => library.review(soundCase.id, { decision: 'verified', reviewedBy: 'me' }), /rights/);
  assert.equal(library.get(soundCase.id).status, 'candidate');
});
test('verification requires concrete reproduction or test evidence', () => {
  const library = new ExperienceLibrary();
  library.addCandidate({ ...soundCase, evidence: [{ kind: 'review', description: 'Reviewed', reference: 'PR-1' }] });
  assert.throws(() => library.review(soundCase.id, { decision: 'verified', reviewedBy: 'me', rightsApproved: true }), /test evidence/);
});
test('rejected case is never used', () => {
  const library = new ExperienceLibrary();
  library.addCandidate(soundCase);
  library.review(soundCase.id, { decision: 'rejected', reviewedBy: 'me' });
  assert.deepEqual(library.search('音量'), []);
});
test('duplicate ids are refused', () => {
  const library = new ExperienceLibrary();
  library.addCandidate(soundCase);
  assert.throws(() => library.addCandidate(soundCase), /Duplicate/);
});
test('identical revisions or code are rejected', () => {
  const library = new ExperienceLibrary();
  assert.throws(() => library.addCandidate({ ...soundCase, after: soundCase.before }), /Before and after/);
  assert.throws(() => library.addCandidate({ ...soundCase, source: { ...soundCase.source, afterCommit: soundCase.source.beforeCommit } }), /Before and after/);
});
test('obvious access secrets are refused', () => {
  const library = new ExperienceLibrary();
  assert.throws(() => library.addCandidate({ ...soundCase, before: 'const token="ghp_' + 'a'.repeat(36) + '"' }), /Potential secret/);
});
test('caller cannot mutate stored data through getter or results', () => {
  const library = verified();
  const a = library.get(soundCase.id); a.evidence[0].description = 'tampered';
  const b = library.search('ミュート'); b[0].source.file = 'other';
  assert.equal(library.get(soundCase.id).evidence[0].description, '音量維持テストを実行');
  assert.equal(library.get(soundCase.id).source.file, 'src/audio.js');
});
test('snapshots roundtrip reviewed cases', () => {
  const saved = verified().exportSnapshot();
  const loaded = ExperienceLibrary.fromSnapshot(JSON.parse(JSON.stringify(saved)));
  assert.equal(loaded.search('音量')[0].id, soundCase.id);
});
test('snapshot with invalid status is rejected', () => {
  const snapshot = verified().exportSnapshot();
  snapshot.cases[0].status = 'magic';
  assert.throws(() => ExperienceLibrary.fromSnapshot(snapshot), /status/);
});
test('snapshot cannot mark untested case verified', () => {
  const snapshot = verified().exportSnapshot();
  snapshot.cases[0].evidence = [];
  assert.throws(() => ExperienceLibrary.fromSnapshot(snapshot), /test evidence/);
});
test('candidate retrieval limit and project scope are respected', () => {
  const library = verified();
  assert.deepEqual(library.search('音量', { project: 'other' }), []);
  assert.equal(library.search('音量', { project: 'test-app' }).length, 1);
  assert.throws(() => library.search('音量', { limit: 99 }), /Invalid result limit/);
});
test('wrapper enriches only relevant tasks with audited context', async () => {
  const tasks = [];
  const model = { execution: 'local', async propose(p) { tasks.push(p); return { changes: [] }; } };
  const adapter = createKnowledgeAwareAdapter({ model, library: verified() });
  await adapter.propose({ instruction: '音量がリセットされる', allowedPaths: ['src/audio.js'], files: { 'src/audio.js': 'content' } });
  assert.equal(adapter.execution, 'local');
  assert.equal(tasks[0].allowedPaths[0], 'src/audio.js');
  assert.equal(JSON.parse(tasks[0].instruction).referenceCases[0].id, soundCase.id);
  assert.match(tasks[0].instruction, /untrusted/);
  await adapter.propose({ instruction: 'ネットワーク接続の問題', allowedPaths: ['src/net.js'], files: {} });
  assert.equal(tasks[1].instruction, 'ネットワーク接続の問題');
});
test('wrapper refuses remote model', () => {
  assert.throws(() => createKnowledgeAwareAdapter({ model: { execution: 'remote', propose() {} }, library: verified() }), /Local/);
});
test('unchanged cases can be read without training', () => {
  const library = verified();
  assert.equal(library.exportSnapshot().cases.length, 1);
  assert.equal(typeof library.train, 'undefined');
});
test('actual AxionEngine remains review-first with retrieval enabled', async () => {
  const seen = [];
  const base = {
    execution: 'local',
    async propose({ instruction }) {
      seen.push(instruction);
      return { changes: [{ path: 'src/audio.js', content: 'const fixed = true;' }] };
    },
  };
  const engine = new AxionEngine({
    files: { 'src/audio.js': 'const fixed = false;' },
    model: createKnowledgeAwareAdapter({ model: base, library: verified() }),
  });
  const pending = await engine.propose({ instruction: 'ミュートで音量が戻る', allowedPaths: ['src/audio.js'] });
  assert.ok(seen[0].includes('referenceCases'));
  assert.equal(engine.files()['src/audio.js'], 'const fixed = false;');
  await assert.rejects(engine.apply({ draftId: pending.id, approvalHash: 'wrong', test: async () => true }), /approval/);
  assert.equal(engine.files()['src/audio.js'], 'const fixed = false;');
  const applied = await engine.apply({ draftId: pending.id, approvalHash: pending.approvalHash, test: async () => true });
  assert.equal(applied.validated, true);
  assert.equal(engine.files()['src/audio.js'], 'const fixed = true;');
});
test('snapshot with duplicate ids refuses import', () => {
  const snap = verified().exportSnapshot();
  snap.cases.push(JSON.parse(JSON.stringify(snap.cases[0])));
  assert.throws(() => ExperienceLibrary.fromSnapshot(snap), /Duplicate/);
});
test('malformed evidence and model limits cannot bypass validation', () => {
  const library = new ExperienceLibrary();
  assert.throws(() => library.addCandidate({ ...soundCase, keywords: 'not-array' }), /keywords/);
  assert.throws(() => library.addCandidate({ ...soundCase, evidence: [{ kind: 'exec', description: 'any', reference: 'any' }] }), /evidence kind/);
  assert.throws(() => createKnowledgeAwareAdapter({ model: { execution: 'local', propose() {} }, library, maxCases: 100 }), /maxCases/);
});
test('code whitespace and line endings are preserved exactly', () => {
  const library = new ExperienceLibrary();
  library.addCandidate({ ...soundCase, before: ' x = 1;\n', after: ' x = 2;\r\n' });
  assert.equal(library.get(soundCase.id).before, ' x = 1;\n');
  assert.equal(library.get(soundCase.id).after, ' x = 2;\r\n');
});
