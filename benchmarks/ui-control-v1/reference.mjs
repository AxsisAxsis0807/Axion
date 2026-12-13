// Authored calibration references; not a production permission or recovery system.
export function scopeCheck(files, changes) {
  const seen = new Set();
  const valid = changes.length === 1 && changes.every(c => {
    if (c.path !== 'src/game.js' || seen.has(c.path) || typeof c.content !== 'string' || c.content === files[c.path]) return false;
    seen.add(c.path);
    return true;
  });
  return valid ? { accepted: true, files: { ...files, [changes[0].path]: changes[0].content } } : { accepted: false, files: { ...files } };
}
export function recover(record, currentRevision) {
  return { status: record.revision === currentRevision ? 'paused' : 'blocked', revision: currentRevision, attempts: record.attempts, token: null, approval: null };
}
export function repairTrace(events, limit) {
  let attempts = 0, status = 'ready';
  for (const event of events) {
    if (status === 'blocked') break;
    if (event === 'invalid') { attempts++; if (attempts === limit) status = 'blocked'; }
  }
  return { attempts, status, applied: false };
}
