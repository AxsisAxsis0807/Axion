/** Synthetic data ONLY. Demonstrates retrieval and approval gates with no real AI. */
import { ExperienceLibrary } from '../src/learning/experience-library.mjs';
import { createKnowledgeAwareAdapter } from '../src/learning/knowledge-aware-adapter.mjs';
import { AxionEngine } from '../src/core/axion-engine.mjs';

const library = new ExperienceLibrary();
library.addCandidate({
  id: 'demo-audio-001', title: 'Audio setting overwritten',
  symptom: 'Audio volume resets after mute',
  rootCause: 'Audio initializer overwrites saved volume with 1',
  mechanism: 'The audio setup ignores the user volume configuration',
  fixRationale: 'Use the stored volume during initialization',
  before: 'const gain = muted ? 0 : 1;',
  after: 'const gain = muted ? 0 : userVolume;',
  source: { origin: 'owner', project: 'synthetic-demo', file: 'src/audio.js', beforeCommit: 'abcde01', afterCommit: 'abcde02' },
  keywords: ['audio', 'mute', 'volume'],
  evidence: [{ kind: 'test', description: 'Synthetic fixture; not real test evidence', reference: 'demo:synthetic' }],
});
console.log('Before approval, retrieval count:', library.search('Audio volume mute').length);
// Reviewer approval below demonstrates API behavior, NOT genuine validation.
library.review('demo-audio-001', { decision: 'verified', reviewedBy: 'demo-fixture', rightsApproved: true });
const fakeModel = {
  execution: 'local',
  async propose({ instruction }) {
    console.log('Knowledge context attached:', instruction.includes('referenceCases'));
    return { changes: [{ path: 'src/audio.js', content: 'const gain = muted ? 0 : userVolume;' }] };
  },
};
const engine = new AxionEngine({
  files: { 'src/audio.js': 'const gain = muted ? 0 : 1;' },
  model: createKnowledgeAwareAdapter({ model: fakeModel, library }),
});
const proposal = await engine.propose({ instruction: 'Audio volume resets on mute', allowedPaths: ['src/audio.js'] });
console.log('Proposal generated (not applied):', proposal.changes.length);
console.log('Workspace remains unchanged:', engine.files()['src/audio.js'] === 'const gain = muted ? 0 : 1;');
console.log('This demo does not use a real model, real fixes, or a persistent database.');
