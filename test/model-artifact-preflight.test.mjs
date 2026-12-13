import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildManifest, verifyFile, MODEL_ID } from '../scripts/model-artifact-preflight.mjs';

const revision = 'a'.repeat(40); // Synthetic identity only, not a published model revision.
const bytes = Buffer.from('fixture');
const sha = createHash('sha256').update(bytes).digest('hex');
const blob = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const entry = (rfilename, lfs = false) => ({ rfilename, size: bytes.length, ...(lfs ? { lfs: { size: bytes.length, sha256: sha } } : { blobId: blob }) });
const config = () => ({ model_type: 'qwen3_5', architectures: ['Qwen3_5ForConditionalGeneration'], 'transformers.js_config': { use_external_data_format: { decoder_model_merged: 2 } } });
const metadata = () => ({ id: MODEL_ID, sha: revision, siblings: [entry('config.json'), entry('tokenizer.json'), entry('tokenizer_config.json'), entry('onnx/embed_tokens_q4.onnx', true), entry('onnx/decoder_model_merged_q4.onnx', true), entry('onnx/decoder_model_merged_q4.onnx_data', true), entry('onnx/decoder_model_merged_q4.onnx_data_1', true)] });
const build = (m = metadata(), c = config(), r = revision) => buildManifest(m, c, r);

test('pins identity and lists only necessary text sessions and chunks', () => {
  const m = metadata(); m.siblings.push(entry('onnx/vision_encoder_fp16.onnx', true));
  const result = build(m);
  assert.equal(result.revision, revision); assert.equal(result.files.length, 7);
  assert.ok(result.files.every(f => !f.path.includes('vision')));
  assert.equal(result.files[0].algorithm, 'git-blob-sha1');
  assert.equal(result.files.at(-1).algorithm, 'sha256');
});
test('rejects moving branch and wrong revision', () => { assert.throws(() => build(metadata(), config(), 'main'), /immutable/); assert.throws(() => build(metadata(), config(), 'b'.repeat(40)), /mismatch/); });
test('rejects other model identity', () => { const m = metadata(); m.id = 'other/model'; assert.throws(() => build(m), /mismatch/); });
test('rejects unsupported architecture', () => { const c = config(); c.architectures = ['Other']; assert.throws(() => build(metadata(), c), /architecture/); });
test('rejects absent required core graph', () => { const m = metadata(); m.siblings = m.siblings.filter(f => !f.rfilename.includes('embed_tokens')); assert.throws(() => build(m), /size/); });
test('rejects missing external chunk', () => { const m = metadata(); m.siblings.pop(); assert.throws(() => build(m), /listing mismatch/); });
test('rejects unexpected external chunk', () => { const m = metadata(); m.siblings.push(entry('onnx/decoder_model_merged_q4.onnx_data_3', true)); assert.throws(() => build(m), /listing mismatch/); });
test('rejects malformed chunk count', () => { const c = config(); c['transformers.js_config'].use_external_data_format = -1; assert.throws(() => build(metadata(), c), /chunk count/); });
test('supports full-name precedence over base-name setting', () => { const c = config(); c['transformers.js_config'].use_external_data_format.decoder_model_merged = 1; c['transformers.js_config'].use_external_data_format['decoder_model_merged_q4.onnx'] = 2; assert.equal(build(metadata(), c).files.length, 7); });
test('rejects duplicate metadata paths', () => { const m = metadata(); m.siblings.push(m.siblings[0]); assert.throws(() => build(m), /duplicate/); });
test('rejects absent Git blob hash', () => { const m = metadata(); delete m.siblings[0].blobId; assert.throws(() => build(m), /hash/); });
test('rejects malformed LFS hash and mismatched LFS size', () => { const m = metadata(); m.siblings[3].lfs.sha256 = 'bad'; assert.throws(() => build(m), /LFS/); const n = metadata(); n.siblings[3].lfs.size++; assert.throws(() => build(n), /LFS/); });
test('pins optional file when listed', () => { const m = metadata(); m.siblings.push(entry('generation_config.json')); assert.equal(build(m).files.at(-1).path, 'generation_config.json'); });
test('verifies real synthetic bytes with both hash types; rejects altered and truncated bytes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'axion-artifact-'));
  try {
    const path = join(dir, 'file'); await writeFile(path, bytes);
    const result = build(); await verifyFile(path, result.files[0]); await verifyFile(path, result.files[3]);
    await writeFile(path, 'altered'); await assert.rejects(verifyFile(path, result.files[3]), /hash/);
    await writeFile(path, 'x'); await assert.rejects(verifyFile(path, result.files[3]), /size/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

// Exercise the command itself, including verification of exactly the parsed config bytes.
import { spawnSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const script = fileURLToPath(new URL('../scripts/model-artifact-preflight.mjs', import.meta.url));
test('CLI checks config bytes and refuses a missing or altered listed artifact', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'axion-artifact-cli-'));
  try {
    const m = metadata();
    const configBytes = Buffer.from(JSON.stringify(config()));
    m.siblings[0] = { rfilename: 'config.json', size: configBytes.length, blobId: createHash('sha1').update(`blob ${configBytes.length}\0`).update(configBytes).digest('hex') };
    const metaPath = join(dir, 'metadata.json');
    await writeFile(metaPath, JSON.stringify(m));
    await writeFile(join(dir, 'config.json'), configBytes);
    const run = mode => spawnSync(process.execPath, [script, metaPath, dir, revision, mode], { encoding: 'utf8', timeout: 5000 });
    const meta = run('metadata'); assert.equal(meta.status, 0, meta.stderr); assert.equal(JSON.parse(meta.stdout).status, 'metadata-and-config-checked');
    assert.notEqual(run('verify').status, 0);
    await mkdir(join(dir, 'onnx'));
    for (const file of m.siblings.slice(1)) await writeFile(join(dir, file.rfilename), bytes);
    const verified = run('verify'); assert.equal(verified.status, 0, verified.stderr); assert.equal(JSON.parse(verified.stdout).status, 'listed-files-byte-verified');
    await writeFile(join(dir, 'onnx/embed_tokens_q4.onnx'), 'altered');
    assert.match(run('verify').stderr, /hash/);
    await writeFile(join(dir, 'config.json'), JSON.stringify({ ...config(), extra: true }));
    assert.match(run('metadata').stderr, /Config hash mismatch/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
