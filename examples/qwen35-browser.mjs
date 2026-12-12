import { AxionEngine } from '../src/core/axion-engine.mjs';
import { createQwen35BrowserAdapter } from '../src/models/qwen35-browser-adapter.mjs';

const original = 'export function score(n) { return Math.max(100, n); }';
const adapter = createQwen35BrowserAdapter();
const engine = new AxionEngine({ files: { 'src/score.js': original }, model: adapter, maxChangedFiles: 1 });
const status = document.getElementById('status');
const loadButton = document.getElementById('load');
const proposeButton = document.getElementById('propose');
const result = document.getElementById('result');
document.getElementById('before').textContent = original;

loadButton.addEventListener('click', async () => {
  loadButton.disabled = true;
  status.textContent = 'モデルを取得・初期化中。端末によってはメモリ不足になる場合があります。';
  try {
    await adapter.load();
    status.textContent = 'モデル読み込み完了。まだ推論の正確性は検証していません。';
    proposeButton.disabled = false;
  } catch (error) {
    status.textContent = '読み込みに失敗: ' + error.message;
    loadButton.disabled = false;
  }
});

proposeButton.addEventListener('click', async () => {
  proposeButton.disabled = true;
  status.textContent = '端末内で修正案を生成中…';
  try {
    const proposal = await engine.propose({
      instruction: document.getElementById('instruction').value,
      allowedPaths: ['src/score.js'],
    });
    result.textContent = JSON.stringify(proposal.changes, null, 2);
    status.textContent = '生成完了。結果は提案のみで、コードは書き換えていません。';
  } catch (error) {
    status.textContent = '生成に失敗: ' + error.message;
    result.textContent = '修正案なし';
  } finally {
    proposeButton.disabled = false;
  }
});
