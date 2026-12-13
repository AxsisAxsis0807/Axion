import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Offline verifier for the current Qwen text-only experiment, not an inference runner.
export const MODEL_ID = 'huggingworld/Qwen3.5-2B-ONNX';
const sessions = ['embed_tokens', 'decoder_model_merged'];
const own = (o, k) => Object.hasOwn(o, k);
const sha40 = /^[0-9a-f]{40}$/;
const sha64 = /^[0-9a-f]{64}$/;

function chunkCount(setting, full, base) {
  let value = setting;
  if (setting && typeof setting === 'object' && !Array.isArray(setting)) {
    value = own(setting, full) ? setting[full] : own(setting, base) ? setting[base] : 0;
  }
  if (value === true) return 1;
  if (value === false || value == null) return 0;
  if (!Number.isSafeInteger(value) || value < 0 || value > 64) throw new Error('Invalid external data chunk count');
  return value;
}

function fileRecord(entry, path) {
  if (!entry || !Number.isSafeInteger(entry.size) || entry.size <= 0) throw new Error(`Missing or invalid size: ${path}`);
  if (entry.lfs != null) {
    if (entry.lfs.size !== entry.size || !sha64.test(entry.lfs.sha256 ?? '')) throw new Error(`Invalid LFS metadata: ${path}`);
    return { path, size: entry.size, algorithm: 'sha256', hash: entry.lfs.sha256 };
  }
  if (!sha40.test(entry.blobId ?? '')) throw new Error(`Missing Git blob hash: ${path}`);
  return { path, size: entry.size, algorithm: 'git-blob-sha1', hash: entry.blobId };
}

export function buildManifest(metadata, config, revision) {
  if (typeof revision !== 'string' || !sha40.test(revision)) throw new Error('Explicit immutable revision required');
  if (metadata?.id !== MODEL_ID || metadata.sha !== revision || !Array.isArray(metadata.siblings)) throw new Error('Model or revision mismatch');
  if (config?.model_type !== 'qwen3_5' || config.architectures?.[0] !== 'Qwen3_5ForConditionalGeneration' || config.is_encoder_decoder) throw new Error('Unsupported architecture');
  const entries = new Map();
  for (const entry of metadata.siblings) {
    const name = entry?.rfilename;
    if (typeof name !== 'string' || entries.has(name)) throw new Error('Invalid or duplicate metadata path');
    entries.set(name, entry);
  }
  const setting = config['transformers.js_config']?.use_external_data_format;
  const required = ['config.json', 'tokenizer.json', 'tokenizer_config.json'];
  for (const base of sessions) {
    const full = `${base}_q4.onnx`;
    const path = `onnx/${full}`;
    const count = chunkCount(setting, full, base);
    const chunks = Array.from({ length: count }, (_, i) => `${path}_data${i === 0 ? '' : '_' + i}`);
    const listed = [...entries.keys()].filter(name => name === `${path}_data` || name.startsWith(`${path}_data_`));
    if (listed.length !== chunks.length || listed.some(name => !chunks.includes(name))) throw new Error(`External data listing mismatch: ${path}`);
    required.push(path, ...chunks);
  }
  // Optional files used by the tokenizer/model must be pinned when listed.
  for (const path of ['chat_template.jinja', 'generation_config.json', 'special_tokens_map.json', 'added_tokens.json']) {
    if (entries.has(path)) required.push(path);
  }
  return { modelId: MODEL_ID, revision, files: required.map(path => fileRecord(entries.get(path), path)) };
}

export async function verifyFile(filePath, record) {
  const before = await stat(filePath);
  if (!before.isFile() || before.size !== record.size) throw new Error(`File size mismatch: ${record.path}`);
  if (record.algorithm !== 'sha256' && record.algorithm !== 'git-blob-sha1') throw new Error('Unsupported hash algorithm');
  const hash = createHash(record.algorithm === 'sha256' ? 'sha256' : 'sha1');
  if (record.algorithm === 'git-blob-sha1') hash.update(`blob ${record.size}\0`);
  let bytes = 0;
  for await (const chunk of createReadStream(filePath)) { bytes += chunk.length; hash.update(chunk); }
  const after = await stat(filePath);
  if (bytes !== record.size || before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ino !== after.ino || hash.digest('hex') !== record.hash) throw new Error(`File hash or stability mismatch: ${record.path}`);
}

async function main(args) {
  const [metadataPath, root, revision, mode] = args;
  if (args.length !== 4 || !['metadata', 'verify'].includes(mode)) throw new Error('Usage: node scripts/model-artifact-preflight.mjs METADATA_JSON LOCAL_MODEL_DIR REVISION metadata|verify');
  const metadata = JSON.parse(await readFile(metadataPath, 'utf8'));
  const configPath = resolve(root, 'config.json');
  const configBytes = await readFile(configPath);
  const manifest = buildManifest(metadata, JSON.parse(configBytes.toString('utf8')), revision);
  const configRecord = manifest.files.find(f => f.path === 'config.json');
  // Verify exactly the config bytes parsed above, even in metadata-only mode.
  const configHash = createHash(configRecord.algorithm === 'sha256' ? 'sha256' : 'sha1');
  if (configRecord.algorithm === 'git-blob-sha1') configHash.update(`blob ${configBytes.length}\0`);
  if (configBytes.length !== configRecord.size || configHash.update(configBytes).digest('hex') !== configRecord.hash) throw new Error('Config hash mismatch');
  if (mode === 'verify') for (const file of manifest.files) await verifyFile(resolve(root, file.path), file);
  console.log(JSON.stringify({ ...manifest, status: mode === 'verify' ? 'listed-files-byte-verified' : 'metadata-and-config-checked', inference: 'not-run', license: 'not-verified', graphCompatibility: 'not-verified' }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
}
