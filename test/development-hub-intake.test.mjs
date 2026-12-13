import test from 'node:test';
import assert from 'node:assert/strict';
import { ExperienceLibrary } from '../src/learning/experience-library.mjs';
import { stageDevelopmentHubCases } from '../src/learning/development-hub-intake.mjs';

const record = {
  id: 'pulse-input-fix-001',
  title: 'タッチ入力の判定を維持',
  symptom: 'タッチしたノーツが判定されない',
  rootCause: '入力イベントで状態を早期クリアする',
  mechanism: 'クリアが判定確定より先に発生する',
  fixRationale: '判定確定後に状態をクリアする',
  before: 'clearState(); judge(note);',
  after: 'judge(note); clearState();',
  source: {
    origin: 'owner',
    project: 'Pulse Lane',
    file: 'src/input.js',
    beforeCommit: 'a'.repeat(40),
    afterCommit: 'b'.repeat(40),
  },
  keywords: ['タッチ', '判定', 'input'],
  evidence: [{ kind: 'test', description: '入力の回帰テスト', reference: 'test/input.test.js' }],
};

const manifest = cases => ({
  schemaVersion: 1,
  source: { repository: 'AxsisAxsis0807/Development-Hub', commit: 'c'.repeat(40) },
  cases,
});

test('Hub import always stages a candidate, even when data claims verified status', () => {
  const library = new ExperienceLibrary();
  const result = stageDevelopmentHubCases(library, manifest([{ ...record, status: 'verified', reviewedBy: 'owner', rightsApproved: true }]));
  assert.deepEqual(result.stagedIds, [record.id]);
  assert.equal(result.reviewRequired, true);
  assert.equal(library.get(record.id).status, 'candidate');
  assert.equal(library.get(record.id).rightsApproved, false);
  assert.deepEqual(library.search('タッチ 判定'), []);
});

test('a separately reviewed case can become searchable', () => {
  const library = new ExperienceLibrary();
  stageDevelopmentHubCases(library, manifest([record]));
  library.review(record.id, { decision: 'verified', reviewedBy: 'independent-reviewer', rightsApproved: true });
  assert.equal(library.search('タッチ 判定')[0]?.id, record.id);
});

test('claiming a different Hub repository is rejected without mutation', () => {
  const library = new ExperienceLibrary();
  const payload = manifest([record]);
  payload.source.repository = 'someone-else/Development-Hub';
  assert.throws(() => stageDevelopmentHubCases(library, payload), /source claim/);
  assert.deepEqual(library.list(), []);
});

test('invalid or abbreviated Hub source commit is rejected', () => {
  const library = new ExperienceLibrary();
  for (const commit of ['abc1234', '../main', '', null]) {
    const payload = manifest([record]);
    payload.source.commit = commit;
    assert.throws(() => stageDevelopmentHubCases(library, payload), /source claim/);
  }
  assert.deepEqual(library.list(), []);
});

test('batch preflight is all-or-nothing even if final record fails validation', () => {
  const library = new ExperienceLibrary();
  const invalid = { ...record, id: 'broken-record-002', after: record.before };
  assert.throws(() => stageDevelopmentHubCases(library, manifest([record, invalid])), /Before and after/);
  assert.deepEqual(library.list(), []);
});

test('duplicate IDs in target or batch cause no partial import', () => {
  const library = new ExperienceLibrary();
  library.addCandidate({ ...record, id: 'existing-case-001' });
  const before = library.list();
  assert.throws(() => stageDevelopmentHubCases(library, manifest([{ ...record, id: 'new-case-002' }, { ...record, id: 'existing-case-001' }])), /already exists/);
  assert.deepEqual(library.list(), before);
  assert.throws(() => stageDevelopmentHubCases(library, manifest([record, record])), /Duplicate case id/);
  assert.deepEqual(library.list(), before);
});

test('unknown project is rejected rather than silently commingled', () => {
  const library = new ExperienceLibrary();
  assert.throws(() => stageDevelopmentHubCases(library, manifest([
    { ...record, source: { ...record.source, project: 'Unknown project' } },
  ])), /Unrecognized source project/);
  assert.deepEqual(library.list(), []);
});

test('batch size is bounded and malformed inputs never mutate target', () => {
  const library = new ExperienceLibrary();
  assert.throws(() => stageDevelopmentHubCases(library, manifest(Array.from({ length: 51 }, () => record))), /case batch/);
  assert.throws(() => stageDevelopmentHubCases(library, { schemaVersion: 1 }), /manifest/);
  assert.throws(() => stageDevelopmentHubCases({}, manifest([record])), /ExperienceLibrary/);
  assert.deepEqual(library.list(), []);
});

test('empty manifest is safe and does not claim any verified cases', () => {
  const library = new ExperienceLibrary();
  const result = stageDevelopmentHubCases(library, manifest([]));
  assert.deepEqual(result.stagedIds, []);
  assert.deepEqual(library.search('タッチ'), []);
});

test('normalized destination ID collisions never partially import a batch', () => {
  const library = new ExperienceLibrary();
  library.addCandidate({ ...record, id: 'existing-case-001' });
  const before = library.exportSnapshot();
  assert.throws(() => stageDevelopmentHubCases(library, manifest([
    { ...record, id: 'new-case-002' },
    { ...record, id: ' existing-case-001 ' },
  ])), /already exists|Duplicate case id/);
  assert.deepEqual(library.exportSnapshot(), before);
});

test('normalized duplicates inside the batch never mutate the destination', () => {
  const library = new ExperienceLibrary();
  const before = library.exportSnapshot();
  assert.throws(() => stageDevelopmentHubCases(library, manifest([
    record, { ...record, id: ' ' + record.id + ' ' },
  ])), /Duplicate case id/);
  assert.deepEqual(library.exportSnapshot(), before);
});

test('successful staging returns the actual normalized case ID', () => {
  const library = new ExperienceLibrary();
  const result = stageDevelopmentHubCases(library, manifest([{ ...record, id: ' ' + record.id + ' ' }]));
  assert.deepEqual(result.stagedIds, [record.id]);
  assert.equal(library.get(record.id).status, 'candidate');
  assert.deepEqual(library.search('タッチ'), []);
});
