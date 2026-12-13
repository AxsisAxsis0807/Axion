import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const modulePath = process.env.AXION_PLAYWRIGHT_MODULE;
const { chromium } = modulePath ? await import(pathToFileURL(modulePath).href) : await import('playwright');
const paths = new Set([
  '/scripts/browser-foundation-page.mjs', '/src/core/foundation-controller.mjs',
  '/src/tasks/task-checkpoint.mjs', '/src/tasks/task-workspace-controller.mjs',
  '/src/tasks/indexeddb-task-storage.mjs', '/src/workspaces/workspace-snapshots.mjs',
  '/src/execution/execution-contract.mjs', '/src/execution/static-rules.mjs',
  '/src/execution/static-worker.mjs', '/src/execution/worker-static-validator.mjs',
  '/src/execution/execution-permission-gate.mjs', '/src/execution/execution-environments.mjs',
  '/src/execution/project-validation-queue.mjs',
]);
const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    const headers = { 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; worker-src 'self'; connect-src 'none'" };
    if (req.url === '/') {
      res.writeHead(200, { ...headers, 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><title>Axion foundation fixture</title>');
      return;
    }
    if (!paths.has(req.url)) { res.writeHead(404).end(); return; }
    const data = await readFile(new URL('..' + req.url, import.meta.url));
    res.writeHead(200, { ...headers, 'Content-Type': 'text/javascript; charset=utf-8' });
    res.end(data);
  } catch { res.writeHead(500).end(); }
});
const ref = s => ({ id: s.id, revision: s.revision, checksum: s.checksum });
const call = (page, action, args = {}) => page.evaluate(async ({ action, args }) =>
  (await import('/scripts/browser-foundation-page.mjs')).perform(action, args), { action, args });
let browser;
const results = [];
try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  browser = await chromium.launch({ headless: true, timeout: 30000 });
  async function scenario(name, fn) {
    const context = await browser.newContext();
    try {
      const page = await context.newPage();
      await page.goto(url);
      const environment = await page.evaluate(() => ({ secure: isSecureContext, worker: typeof Worker === 'function',
        indexedDB: typeof indexedDB.open === 'function', crypto: !!crypto.subtle, userAgent: navigator.userAgent }));
      assert.equal(environment.secure && environment.worker && environment.indexedDB && environment.crypto, true);
      console.log(JSON.stringify({ scenario: name, environment }));
      await call(page, 'open');
      await fn(page, context);
      results.push({ name, status: 'passed' });
      console.log('PASS ' + name);
    } catch (error) {
      results.push({ name, status: 'failed' });
      // All fixture data is synthetic; retain actual browser errors for diagnosis.
      console.error('FAIL ' + name + ': ' + String(error));
    } finally { await context.close(); }
  }
  async function create(page, suffix) {
    return call(page, 'create', { workspaceId: 'project-' + suffix, taskId: 'task-' + suffix });
  }
  async function begin(page, fixture) {
    return call(page, 'begin', { taskId: fixture.task.id, workspace: ref(fixture.snapshot) });
  }
  const approve = (page, job) => call(page, 'approve', { id: job.id, approvalHash: job.review.approvalHash });
  await scenario('save checkpoint approval real worker and reload', async page => {
    const created = await create(page, 'workflow');
    console.log('CHECK workspace and task created');
    const started = await begin(page, created);
    console.log('CHECK task started');
    const saved = await call(page, 'save', { task: started.task, changes: { 'main.js': 'export const score = 2;' } });
    assert.equal(saved.status, 'saved-and-checkpointed');
    assert.equal(saved.snapshot.revision, 1);
    console.log('CHECK save and checkpoint');
    const job = await call(page, 'prepare', { task: saved.task });
    assert.equal((await call(page, 'jobs'))[0].status, 'awaiting-approval');
    const result = await approve(page, job);
    assert.equal(result.status, 'passed');
    assert.equal(result.result.result.evidence.counts.passed, 4);
    console.log('CHECK real worker result');
    const paused = await call(page, 'pause', { task: saved.task });
    await call(page, 'close');
    await page.reload();
    await call(page, 'open');
    assert.equal((await call(page, 'inspect', { taskId: paused.id })).status, 'matched');
    assert.deepEqual(await call(page, 'read', { workspaceId: created.snapshot.id }), saved.snapshot);
    assert.deepEqual(await call(page, 'jobs'), []);
    await assert.rejects(approve(page, job), /Invalid queue approval/);
    const resumed = await call(page, 'resume', { taskId: paused.id, taskRevision: paused.revision });
    assert.equal(resumed.task.attempts, 2);
    assert.notEqual(resumed.task.runToken, saved.task.runToken);
  });
  await scenario('two tabs concurrent task start', async (page, context) => {
    const created = await create(page, 'race');
    const second = await context.newPage();
    await second.goto(url);
    await call(second, 'open');
    const both = await Promise.allSettled([begin(page, created), begin(second, created)]);
    console.log(JSON.stringify({ concurrentStart: both.map(entry => entry.status === 'fulfilled'
      ? { status: 'fulfilled' } : { status: 'rejected', reason: String(entry.reason) }) }));
    assert.equal(both.filter(entry => entry.status === 'fulfilled').length, 1);
    assert.match(String(both.find(entry => entry.status === 'rejected').reason), /conflict|not awaiting/);
    assert.equal((await call(second, 'inspect', { taskId: created.task.id })).task.attempts, 1);
  });
  await scenario('two project worker dispatch and isolated outcomes', async page => {
    const a = await begin(page, await create(page, 'aaa'));
    const b = await begin(page, await create(page, 'bbb'));
    const saved = await call(page, 'save', { task: b.task, changes: { 'config.json': '{' } });
    assert.equal(saved.status, 'saved-and-checkpointed');
    const jobs = await Promise.all([call(page, 'prepare', { task: a.task }), call(page, 'prepare', { task: saved.task })]);
    const [first, second] = await Promise.all(jobs.map(job => approve(page, job)));
    assert.equal(first.status, 'passed');
    assert.equal(second.status, 'failed');
    assert.equal(second.result.result.evidence.checks.find(c => c.id === 'strict-json').status, 'failed');
    assert.equal((await call(page, 'read', { workspaceId: a.snapshot.id })).files['config.json'], '{}');
    assert.equal((await call(page, 'read', { workspaceId: b.snapshot.id })).files['config.json'], '{');
  });
  console.log(JSON.stringify({ results, browser: 'desktop Chromium', storage: 'real IndexedDB', realIphone: false }));
  assert.equal(results.filter(entry => entry.status === 'passed').length, 3);
} finally {
  try { await browser?.close(); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
