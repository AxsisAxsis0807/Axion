// Fixed synthetic fixture: acknowledges receipt and deliberately withholds a result.
// No generated code execution, busy loop, network access or project data effects.
self.onmessage = () => self.postMessage({ ready: true });
