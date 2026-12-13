import { RULES } from './static-rules.mjs';

// Trusted fixed module only. Never evaluates workspace text.
self.onmessage = event => {
  const { requestHash, files } = event.data;
  try {
    const entries = Object.entries(files);
    const checks = RULES.map(rule => ({ id: rule.id, status: rule.test(entries) ? 'passed' : 'failed' }));
    self.postMessage({ requestHash, checks });
  } catch {
    self.postMessage({ requestHash, error: true });
  }
};
