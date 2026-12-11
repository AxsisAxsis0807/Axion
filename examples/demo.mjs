import { AxionEngine } from '../src/core/axion-engine.mjs';

// A deterministic test adapter, NOT a trained AI model.
// Real local model inference will be integrated in a later phase.
const demoAdapter = {
  execution: 'local',
  async propose({ files }) {
    return { changes: [{ path: 'game.js', content: files['game.js'] + '\n// demo: proposed improvement' }] };
  }
};

const engine = new AxionEngine({
  files: { 'game.js': 'export const fpsCap = 60;' },
  model: demoAdapter
});
const draft = await engine.propose({ instruction: 'Propose a tiny game improvement', allowedPaths: ['game.js'] });
console.log('Before approval:', engine.files());
console.log('Proposed changes:', draft.changes);
await engine.apply({
  draftId: draft.id,
  approvalHash: draft.approvalHash,
  test: async files => files['game.js'].includes('fpsCap')
});
console.log('After approval and validation:', engine.files());
console.log('Note: this demo does NOT call or emulate an AI inference service.');
