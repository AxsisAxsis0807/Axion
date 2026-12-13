import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.AXION_PLAYWRIGHT_MODULE;
const { chromium } = modulePath ? await import(pathToFileURL(modulePath).href) : await import('playwright');
const paths = new Set([
  '/scripts/browser-persistence-page.mjs',
  '/src/tasks/indexeddb-task-storage.mjs',
  '/src/tasks/task-checkpoint.mjs',
  '/src/tasks/task-workspace-controller.mjs',
  '/src/workspaces/workspace-snapshots.mjs',
  '/src/execution/execution-contract.mjs',
  '/src/execution/local-static-validator.mjs',
]);
const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    if (req.url === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end('<!doctype html><title>Axion browser persistence fixture</title>');
      return;
    }
    if (!paths.has(req.url)) { res.writeHead(404).end(); return; }
    const data = await readFile(new URL('..' + req.url, import.meta.url));
    res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(data);
  } catch {
    res.writeHead(500).end();
  }
});
const profile = await mkdtemp(join(tmpdir(), 'axion-browser-smoke-'));
let context;
const passed = [];
function pass(name) { passed.push(name); console.log('PASS ' + name); }
const ref = s => ({ id: s.id, revision: s.revision, checksum: s.checksum });
async function call(page, action, args = {}) {
  return page.evaluate(async ({ action, args }) => {
    const fixture = await import('/scripts/browser-persistence-page.mjs');
    return fixture.perform(action, args);
  }, { action, args });
}
function winner(results, pattern) {
  const good = results.filter(r => r.status === 'fulfilled');
  const bad = results.filter(r => r.status === 'rejected');
  assert.equal(good.length, 1);
  assert.equal(bad.length, 1);
  assert.match(String(bad[0].reason), pattern);
  return good[0].value;
}
try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  const launch = () => chromium.launchPersistentContext(profile, { headless: true, timeout: 30_000 });
  context = await launch();
  const a = context.pages()[0] ?? await context.newPage();
  const b = await context.newPage();
  await Promise.all([a.goto(url), b.goto(url)]);
  const environment = await a.evaluate(() => ({
    secure: isSecureContext, indexedDB: typeof indexedDB.open === 'function',
    crypto: !!crypto.subtle, userAgent: navigator.userAgent,
  }));
  assert.equal(environment.secure && environment.indexedDB && environment.crypto, true);
  console.log(JSON.stringify({ environment }));
  const initial = await call(a, 'initialize');
  assert.equal(initial.snapshot.revision, 0);
  const readB = await call(b, 'read');
  assert.deepEqual(readB.snapshot, initial.snapshot);
  assert.equal(readB.other.files['src/main.js'], 'export const score = 99;');
  pass('real IndexedDB create and project separation');

  const started = winner(await Promise.allSettled([
    call(a, 'begin', { workspace: ref(initial.snapshot) }),
    call(b, 'begin', { workspace: ref(initial.snapshot) }),
  ]), /conflict|not awaiting/);
  assert.equal(started.task.attempts, 1);
  pass('two tabs: one task start');

  const saved = winner(await Promise.allSettled([
    call(a, 'edit', { revision: 0, source: 'export const score = 1;' }),
    call(b, 'edit', { revision: 0, source: 'export const score = 2;' }),
  ]), /conflict/);
  assert.equal(saved.revision, 1);
  const readA = await call(a, 'read');
  assert.deepEqual(readA.snapshot, saved);
  assert.deepEqual(readA.previous, initial.snapshot);
  assert.equal(readA.inspection.status, 'diverged');
  pass('two tabs: one workspace write and preserved previous revision');

  const recorded = await call(a, 'checkpoint', { taskRevision: started.task.revision,
    runToken: started.task.runToken, workspace: ref(saved) });
  await a.reload();
  const reloaded = await call(a, 'read');
  assert.deepEqual(reloaded.task, recorded.task);
  assert.deepEqual(reloaded.snapshot, saved);
  assert.equal(reloaded.inspection.status, 'matched');
  pass('page reload retains task and workspace');

  await context.close();
  context = null;
  context = await launch();
  const c = context.pages()[0] ?? await context.newPage();
  await c.goto(url);
  const reopened = await call(c, 'read');
  assert.deepEqual(reopened.task, recorded.task);
  assert.deepEqual(reopened.snapshot, saved);
  assert.deepEqual(reopened.previous, initial.snapshot);
  pass('browser restart retains both databases');

  const recovered = await call(c, 'recover', { taskRevision: recorded.task.revision });
  assert.equal(recovered.status, 'paused');
  assert.equal(recovered.runToken, null);
  const resumed = await call(c, 'resume', { taskRevision: recovered.revision });
  assert.equal(resumed.task.attempts, 2);
  assert.notEqual(resumed.task.runToken, recorded.task.runToken);
  assert.deepEqual(resumed.snapshot, saved);
  await assert.rejects(call(c, 'checkpoint', { taskRevision: resumed.task.revision,
    runToken: recorded.task.runToken, workspace: ref(saved) }), /stale/i);
  pass('explicit interruption recovery and stale token rejection');

  const run = { taskRevision: resumed.task.revision, runToken: resumed.task.runToken };
  const request = await call(c, 'prepare', run);
  const result = await call(c, 'validate', { request, runToken: run.runToken });
  assert.equal(result.evidence.outcome, 'passed');
  assert.equal(result.evidence.counts.passed, 4);
  pass('real browser static validation');

  const restored = await call(c, 'restore', { revision: saved.revision });
  assert.equal(restored.revision, 2);
  assert.deepEqual(restored.files, initial.snapshot.files);
  await assert.rejects(call(c, 'validate', { request, runToken: run.runToken }), /diverged/);
  const paused = await call(c, 'pause', run);
  await assert.rejects(call(c, 'resume', { taskRevision: paused.revision }), /conflict/);
  const final = await call(c, 'read');
  assert.deepEqual(final.previous, saved);
  assert.equal(final.inspection.status, 'diverged');
  assert.deepEqual(final.snapshot, restored);
  pass('explicit rollback preserves prior data and invalidates stale validation/resume');

  assert.equal(passed.length, 8);
  console.log(JSON.stringify({ outcome: 'passed', checks: passed, browser: 'desktop Chromium', realIphone: false }));
} finally {
  try { await context?.close(); }
  finally {
    await new Promise(resolve => server.close(resolve));
    await rm(profile, { recursive: true, force: true });
  }
}
