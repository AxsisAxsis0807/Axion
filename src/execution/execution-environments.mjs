// Fixed application-owned environment registry. No user/model supplied adapters.
export const DEFAULT_ENVIRONMENT = 'local-worker-static';
export const ENVIRONMENT_POLICY_VERSION = 'execution-environments-v1';
const definitions = Object.freeze([
  Object.freeze({ id: DEFAULT_ENVIRONMENT, kind: 'device-local', suite: 'workspace-static', implemented: true, generatedCode: false, external: false }),
  Object.freeze({ id: 'local-isolated-code', kind: 'device-local', suite: null, implemented: false, generatedCode: true, external: false }),
  Object.freeze({ id: 'github-actions', kind: 'external', suite: null, implemented: false, generatedCode: true, external: true }),
  Object.freeze({ id: 'byos', kind: 'external', suite: null, implemented: false, generatedCode: true, external: true }),
]);

// API presence is a preliminary capability check, not a measured device certification.
// workerFactoryPresent is used only by trusted application/test code.
export function listExecutionEnvironments({ workerFactoryPresent = false } = {}) {
  return definitions.map(definition => {
    const available = definition.implemented && (workerFactoryPresent === true || typeof globalThis.Worker === 'function');
    return {
      ...definition, available,
      status: !definition.implemented ? 'not-implemented' : available ? 'candidate' : 'worker-unavailable',
      spending: 'denied', fallback: false,
    };
  });
}

export function resolveExecutionEnvironment(id, { workerFactoryPresent = false } = {}) {
  const environment = listExecutionEnvironments({ workerFactoryPresent }).find(entry => entry.id === id);
  if (!environment) throw new Error('Unknown execution environment');
  if (!environment.available) throw new Error('Execution environment unavailable: ' + environment.status);
  return environment;
}
