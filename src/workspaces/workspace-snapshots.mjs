/**
 * Revisioned local text workspace snapshots. No filesystem, execution, network,
 * model access or approval persistence. Each successful edit is a durable-store
 * transaction; the caller must await it before claiming a save succeeded.
 */
import { openTaskStorage } from '../tasks/indexeddb-task-storage.mjs';

const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/;
const SHA = /^[a-f0-9]{64}$/;
const BLOCKED = new Set(['.git', 'node_modules', '.env', 'secrets', 'credentials', '.ssh', '.npmrc', '.netrc', '__proto__', 'constructor', 'prototype']);
const MAX_FILES = 200;
const MAX_FILE_LENGTH = 100_000;
const MAX_TOTAL_LENGTH = 2_000_000;

function idOf(id) {
  if (typeof id !== 'string' || !ID.test(id)) throw new TypeError('Invalid workspace id');
  return id;
}
function revision(value) {
  if (!Number.isSafeInteger(value) || value < 0 || value >= Number.MAX_SAFE_INTEGER) throw new TypeError('Invalid workspace revision');
  return value;
}
function pathOf(path) {
  if (typeof path !== 'string' || path.length > 240 || /\.(pem|p12|pfx|key)$/i.test(path) ||
      path.split('/').some(part => !/^[A-Za-z0-9._-]+$/.test(part) || part === '.' || part === '..' ||
        BLOCKED.has(part.toLowerCase()) || part.toLowerCase().startsWith('.env'))) {
    throw new Error('Blocked workspace path');
  }
  return path;
}
function normalizeFiles(files) {
  if (!files || typeof files !== 'object' || Array.isArray(files) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(files))) throw new TypeError('Expected text file map');
  const entries = Object.entries(files);
  if (entries.length > MAX_FILES) throw new Error('Workspace file count limit');
  let total = 0;
  const seen = new Set();
  for (const [path, content] of entries) {
    pathOf(path);
    if (typeof content !== 'string' || content.length > MAX_FILE_LENGTH) throw new Error('Invalid workspace file content');
    const folded = path.toLowerCase();
    if (seen.has(folded)) throw new Error('Case-insensitive workspace path collision');
    seen.add(folded);
    total += content.length;
    if (total > MAX_TOTAL_LENGTH) throw new Error('Workspace total size limit');
  }
  for (const path of seen) {
    const parts = path.split('/');
    while (parts.length > 1) {
      parts.pop();
      if (seen.has(parts.join('/'))) throw new Error('Workspace file/directory collision');
    }
  }
  return Object.fromEntries(entries.sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0));
}
async function hash(value) {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto unavailable');
  const bytes = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}
async function snapshot(id, rev, files) {
  const canonical = { schemaVersion: 1, id: idOf(id), revision: revision(rev), files: normalizeFiles(files) };
  return { ...canonical, checksum: await hash(canonical) };
}
async function checked(value, id, rev) {
  if (!value || value.schemaVersion !== 1 || value.id !== id || value.revision !== rev ||
      typeof value.checksum !== 'string' || !SHA.test(value.checksum)) throw new Error('Invalid workspace snapshot');
  const clean = await snapshot(id, rev, value.files);
  if (clean.checksum !== value.checksum) throw new Error('Workspace checksum mismatch');
  return clean;
}
function envelope(record, id) {
  if (!record || record.schemaVersion !== 1 || record.id !== id) throw new Error('Invalid workspace record');
  revision(record.revision);
  if (record.revision === 0 ? record.previous !== null : !record.previous) throw new Error('Missing workspace history');
  return record;
}

export class WorkspaceSnapshots {
  #store;
  constructor(store) {
    if (typeof store?.get !== 'function' || typeof store?.compareAndSet !== 'function') throw new TypeError('Atomic workspace storage required');
    this.#store = store;
  }
  async #record(id) {
    idOf(id);
    const value = await this.#store.get(id);
    return value == null ? null : envelope(value, id);
  }
  async create(id, files = {}) {
    const current = await snapshot(id, 0, files);
    const record = { schemaVersion: 1, id, revision: 0, current, previous: null };
    if (!await this.#store.compareAndSet(id, null, record)) throw new Error('Workspace already exists');
    return checked(current, id, 0);
  }
  async read(id) {
    const record = await this.#record(id);
    return record === null ? null : checked(record.current, id, record.revision);
  }
  // An intact previous snapshot can be inspected even if the current payload
  // is corrupt. Reading it does not overwrite anything.
  async readPrevious(id) {
    const record = await this.#record(id);
    if (record === null || record.revision === 0) return null;
    return checked(record.previous, id, record.revision - 1);
  }
  async #at(id, expectedRevision) {
    revision(expectedRevision);
    const record = await this.#record(id);
    if (!record || record.revision !== expectedRevision) throw new Error('Workspace revision conflict');
    return checked(record.current, id, expectedRevision);
  }
  async #write(id, current, files) {
    const next = await snapshot(id, current.revision + 1, files);
    const record = { schemaVersion: 1, id, revision: next.revision, current: next, previous: current };
    if (!await this.#store.compareAndSet(id, current.revision, record)) throw new Error('Workspace revision conflict');
    return checked(next, id, next.revision);
  }
  // Immediate save of explicit text additions/replacements, no implicit deletes.
  // UI/controller callers invoke this on each accepted edit and await completion.
  async edit(id, expectedRevision, changes) {
    const patch = normalizeFiles(changes);
    if (!Object.keys(patch).length) throw new Error('Empty workspace edit');
    const current = await this.#at(id, expectedRevision);
    const files = normalizeFiles({ ...current.files, ...patch });
    if (JSON.stringify(files) === JSON.stringify(current.files)) return current;
    return this.#write(id, current, files);
  }
  // Explicit rollback creates a new revision and retains the current snapshot
  // as its previous version. No approval is carried forward.
  async restorePrevious(id, expectedRevision) {
    const current = await this.#at(id, expectedRevision);
    const previous = await this.readPrevious(id);
    if (!previous || previous.revision !== expectedRevision - 1) throw new Error('No matching previous workspace revision');
    return this.#write(id, current, previous.files);
  }
}

// Separate database prevents task/workspace ID collisions.
export async function openWorkspaceSnapshots({ indexedDB = globalThis.indexedDB } = {}) {
  const store = await openTaskStorage({ indexedDB, name: 'axion-workspace-snapshots-v1' });
  return { snapshots: new WorkspaceSnapshots(store), close: () => store.close() };
}
