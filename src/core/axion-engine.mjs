/**
 * Axion Phase 1: review-first, local-first proposal engine.
 * This module is browser-compatible and makes NO network or paid AI calls.
 * It does not contain an LLM. A local inference adapter can be added later.
 */

const BLOCKED_SEGMENTS = new Set(['.git', 'node_modules', '.env', 'secrets', 'credentials', '.ssh', '.npmrc', '.netrc', '__proto__', 'constructor', 'prototype']);
const BLOCKED_EXTENSIONS = /\.(?:pem|p12|pfx|key)$/i;

function safePath(path) {
  if (typeof path !== 'string' || path.length === 0 || path.length > 240 || path.includes('\\')) {
    throw new Error('Invalid file path');
  }
  const parts = path.split('/');
  if (parts.some(part => !/^[a-zA-Z0-9._-]+$/.test(part) || part === '.' || part === '..' || (BLOCKED_SEGMENTS.has(part.toLowerCase()) || part.toLowerCase().startsWith('.env'))) || BLOCKED_EXTENSIONS.test(path)) {
    throw new Error(`Blocked file path: ${path}`);
  }
  return path;
}

function assertText(value, label, limit) {
  if (typeof value !== 'string' || value.length > limit) {
    throw new Error(`Invalid ${label}`);
  }
}

async function sha256(value) {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto unavailable; secure context required');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

function copyObject(value) {
  return Object.fromEntries(Object.entries(value));
}

export class AxionEngine {
  #files;
  #workspaceVersion = Symbol();
  #model;
  #drafts = new Map();
  #audit = [];
  #maxChangedFiles;
  #maxFileLength;

  constructor({ files = {}, model, maxChangedFiles = 2, maxFileLength = 100_000 } = {}) {
    if (!model || typeof model.propose !== 'function' || model.execution !== 'local') {
      throw new Error('Phase 1 only permits an explicitly local model adapter');
    }
    if (!Number.isSafeInteger(maxChangedFiles) || maxChangedFiles < 1 || !Number.isSafeInteger(maxFileLength) || maxFileLength < 1) {
      throw new Error('Invalid limits');
    }
    this.#model = model;
    this.#maxChangedFiles = maxChangedFiles;
    this.#maxFileLength = maxFileLength;
    this.#files = Object.create(null);
    for (const [path, content] of Object.entries(files)) {
      safePath(path);
      assertText(content, 'file content', maxFileLength);
      this.#files[path] = content;
    }
  }

  files() { return copyObject(this.#files); }
  history() { return this.#audit.map(entry => ({ ...entry })); }

  async propose({ instruction, allowedPaths, signal }) {
    if (signal !== undefined && !(signal instanceof AbortSignal)) throw new TypeError('Expected AbortSignal');
    const checkCancelled = () => {
      if (signal?.aborted) throw new DOMException('Proposal cancelled', 'AbortError');
    };
    checkCancelled();
    assertText(instruction, 'instruction', 10_000);
    if (!instruction.trim()) throw new Error('Instruction is required');
    if (!Array.isArray(allowedPaths) || allowedPaths.length < 1 || allowedPaths.length > 20) {
      throw new Error('Allowed paths are required');
    }
    const allowed = allowedPaths.map(safePath);
    if (new Set(allowed).size !== allowed.length) throw new Error('Duplicate allowed path');
    const context = Object.fromEntries(allowed.map(path => [path, this.#files[path] ?? null]));
    // No network call here. The injected adapter must actually execute locally.
    checkCancelled();
    const answer = await this.#model.propose({ instruction, allowedPaths: [...allowed], files: copyObject(context), ...(signal === undefined ? {} : { signal }) });
    checkCancelled();
    if (!answer || !Array.isArray(answer.changes) || answer.changes.length < 1 || answer.changes.length > this.#maxChangedFiles) {
      throw new Error('Invalid change count');
    }
    const seen = new Set();
    const changes = answer.changes.map(change => {
      if (!change || !allowed.includes(safePath(change.path)) || seen.has(change.path)) {
        throw new Error('Unexpected or duplicate change path');
      }
      seen.add(change.path);
      assertText(change.content, 'generated content', this.#maxFileLength);
      const before = context[change.path];
      if (before === change.content) throw new Error('Unchanged file');
      return { path: change.path, before, after: change.content };
    });
    checkCancelled();
    const hash = await sha256(JSON.stringify({ instruction, allowed, changes }));
    checkCancelled();
    const id = crypto.randomUUID();
    this.#drafts.set(id, { id, hash, instruction, changes });
    this.#audit.push({ action: 'proposal_created', id, paths: changes.map(c => c.path) });
    return {
      id,
      approvalHash: hash,
      changes: changes.map(c => ({ path: c.path, before: c.before, after: c.after })),
      note: 'Proposal only. No workspace files have been modified.'
    };
  }

  async apply({ draftId, approvalHash, test }) {
    const draft = this.#drafts.get(draftId);
    if (!draft || typeof approvalHash !== 'string' || approvalHash !== draft.hash) {
      throw new Error('Missing or invalid exact-change approval');
    }
    if (typeof test !== 'function') throw new Error('A validation function is required');
    for (const change of draft.changes) {
      if ((this.#files[change.path] ?? null) !== change.before) {
        this.#audit.push({ action: 'conflict', id: draftId, path: change.path });
        throw new Error(`Workspace conflict: ${change.path}`);
      }
    }
    const validationVersion = this.#workspaceVersion;
    const candidate = this.files();
    for (const change of draft.changes) candidate[change.path] = change.after;
    let passed;
    try { passed = await test(copyObject(candidate)); }
    catch (error) {
      this.#audit.push({ action: 'validation_failed', id: draftId });
      throw error;
    }
    if (passed !== true) {
      this.#audit.push({ action: 'validation_failed', id: draftId });
      throw new Error('Validation did not pass; no changes applied');
    }
    // Validation can be asynchronous; recheck immediately before commit.
    for (const change of draft.changes) {
      if ((this.#files[change.path] ?? null) !== change.before) {
        this.#audit.push({ action: 'conflict', id: draftId, path: change.path });
        throw new Error(`Workspace conflict during validation: ${change.path}`);
      }
    }
    // A passing test applies only to the complete workspace it actually validated.
    if (this.#workspaceVersion !== validationVersion || this.#drafts.get(draftId) !== draft) {
      this.#audit.push({ action: 'conflict', id: draftId });
      throw new Error('Workspace conflict during validation; revalidate current workspace');
    }
    this.#files = candidate;
    this.#workspaceVersion = Symbol();
    this.#drafts.delete(draftId);
    this.#audit.push({ action: 'applied', id: draftId, paths: draft.changes.map(c => c.path), validated: true });
    return { applied: draft.changes.map(c => c.path), validated: true, approvalHash };
  }

  // Used by an external file synchronization layer to reflect real edits between proposal and approval.
  setFileForSync(path, content) {
    safePath(path);
    assertText(content, 'file content', this.#maxFileLength);
    if (this.#files[path] !== content) {
      this.#files[path] = content;
      this.#workspaceVersion = Symbol();
    }
  }
}
