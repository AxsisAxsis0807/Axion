import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const modulePath = process.env.AXION_PLAYWRIGHT_MODULE;
const { chromium } = modulePath ? await import(pathToFileURL(modulePath).href) : await import('playwright');
const paths = new Set([
  '/scripts/browser-worker-page.mjs', '/scripts/fixtures/browser-worker-stall.mjs',
  '/src/tasks/task-checkpoint.mjs', '/src/tasks/task-workspace-controller.mjs',
  '/src/tasks/indexeddb-task-storage.mjs', '/src/workspaces/workspace-snapshots.mjs',
  '/src/execution/execution-contract.mjs', '/src/execution/static-rules.mjs',
  '/src/execution/static-worker.mjs', '/src/execution/worker-static-validator.mjs',
]);
const server = createServer(async (req, res) => {
  try {
    if (req.method !== 'GET') { res.writeHead(405).end(); return; }
    const headers = { 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'none'; script-src 'self'; worker-src 'self'; connect-src 'none'" };
    if (req.url === '/') {
      res.writeHead(200, { ...headers, 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<!doctype html><title>Axion worker fixture</title>');
      return;
    }
    if (!paths.has(req.url)) { res.writeHead(404).end(); return; }
    const data = await readFile(new URL('..' + req.url, import.meta.url));
    res.writeHead(200, { ...headers, 'Content-Type': 'text/javascript; charset=utf-8' });
    res.end(data);
  } catch { res.writeHead(500).end(); }
});
let browser;
try {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  browser = await chromium.launch({ headless: true, timeout: 30_000 });
  const page = await browser.newPage();
  await page.goto(url);
  const env = await page.evaluate(() => ({ secure: isSecureContext, worker: typeof Worker === 'function', crypto: !!crypto.subtle, userAgent: navigator.userAgent }));
  assert.equal(env.secure && env.worker && env.crypto, true);
  console.log(JSON.stringify({ environment: env, storage: 'synthetic memory' }));
  const run = kind => page.evaluate(async kind => (await import('/scripts/browser-worker-page.mjs')).perform(kind), kind);
  const good = await run('pass');
  assert.equal(good.method, 'fixed-worker-text-checks');
  assert.equal(good.evidence.outcome, 'passed');
  assert.equal(good.evidence.counts.passed, 4);
  console.log('PASS production module Web Worker');
  const bad = await run('failure');
  assert.equal(bad.evidence.outcome, 'failed');
  assert.equal(bad.evidence.checks.find(c => c.id === 'strict-json').status, 'failed');
  console.log('PASS real worker invalid JSON detection');
  const stopped = await run('timeout');
  assert.equal(stopped.result.evidence.outcome, 'timed-out');
  assert.equal(stopped.result.evidence.counts.notRun, 4);
  assert.deepEqual(stopped.stats, { started: 1, terminated: 1, ready: true });
  console.log('PASS real worker timeout termination requested');
  const cancelled = await run('cancel');
  assert.equal(cancelled.result.evidence.outcome, 'cancelled');
  assert.equal(cancelled.result.evidence.counts.notRun, 4);
  assert.deepEqual(cancelled.stats, { started: 1, terminated: 1, ready: true });
  console.log('PASS real worker abort termination requested');
  console.log(JSON.stringify({ outcome: 'passed', checks: 4, browser: 'desktop Chromium', realIphone: false }));
} finally {
  try { await browser?.close(); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
