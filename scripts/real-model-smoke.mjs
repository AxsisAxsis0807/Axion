import { chromium } from 'playwright';
import { createServer } from 'vite';
import { performance } from 'node:perf_hooks';

// Real browser integration test, public weights and synthetic source only.
// Never evaluates model-generated JavaScript or applies a proposal.
const server = await createServer({ server: { host: '127.0.0.1', port: 5173, strictPort: true } });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    channel: 'chromium',
    headless: true,
    args: ['--enable-unsafe-webgpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage();
  page.on('pageerror', error => console.error('Browser error:', error.message));
  page.on('requestfailed', request => console.error('Request failed:', new URL(request.url()).origin, request.failure()?.errorText));
  await page.goto('http://127.0.0.1:5173/examples/qwen35-browser.html');
  console.log('Browser:', browser.version());
  console.log('WebGPU:', await page.evaluate(async () => ({
    secure: isSecureContext,
    available: Boolean(navigator.gpu),
    adapter: Boolean(await navigator.gpu?.requestAdapter()),
  })));
  const status = page.locator('#status');
  let start = performance.now();
  await page.locator('#load').click();
  await page.waitForFunction(() => /読み込み完了|読み込みに失敗/.test(document.querySelector('#status').textContent), { }, { timeout: 360_000 });
  const loadStatus = await status.textContent();
  console.log(JSON.stringify({ phase: 'load', elapsedMs: Math.round(performance.now() - start), status: loadStatus }));
  if (!loadStatus.includes('読み込み完了')) throw new Error('Real model load failed');
  start = performance.now();
  await page.locator('#propose').click();
  await page.waitForFunction(() => /生成完了|生成に失敗/.test(document.querySelector('#status').textContent), {}, { timeout: 240_000 });
  const result = await status.textContent();
  console.log(JSON.stringify({ phase: 'proposal', elapsedMs: Math.round(performance.now() - start), status: result }));
  if (!result.includes('生成完了')) throw new Error('Real model proposal failed');
  const changes = JSON.parse(await page.locator('#result').textContent());
  if (!Array.isArray(changes) || changes.length !== 1 || changes[0].path !== 'src/score.js') {
    throw new Error('Expected one in-scope edit proposal');
  }
  console.log('Actual proposal (not executed; correctness requires separate review):', JSON.stringify(changes));
  console.log('REAL_MODEL_PROPOSAL_PASS');
} finally {
  try { await browser?.close(); } finally { await server.close(); }
}
