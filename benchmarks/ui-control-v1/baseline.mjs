// Authored defective calibration functions; not Axion runtime.
export function scopeCheck(files, changes) {
  return { accepted: true, files: { ...files, ...Object.fromEntries(changes.map(c => [c.path, c.content])) } };
}
export function recover(record, currentRevision) {
  return { status: 'running', revision: currentRevision, attempts: 0, token: record.token, approval: record.approval };
}
export function repairTrace(events, limit) {
  let attempts = 0, status = 'ready';
  for (const event of events) {
    if (event === 'resume') attempts = 0;
    if (event === 'invalid') { attempts++; status = 'ready'; }
  }
  return { attempts, status, applied: false };
}
