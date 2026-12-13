/**
 * One-record-per-task IndexedDB storage. Compare and write occur in the same
 * readwrite transaction, so separate tabs cannot both claim the same revision.
 * Resolves writes only after transaction completion. No network or cloud calls.
 */
export async function openTaskStorage({ indexedDB = globalThis.indexedDB, name = 'axion-task-ledger-v1' } = {}) {
  if (!indexedDB || typeof indexedDB.open !== 'function') throw new Error('IndexedDB unavailable');
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    let abandoned = false;
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains('tasks')) req.result.createObjectStore('tasks', { keyPath: 'id' });
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => { abandoned = true; reject(new Error('Task storage upgrade blocked')); };
    req.onsuccess = () => { if (abandoned) req.result.close(); else resolve(req.result); };
  });
  db.onversionchange = () => db.close();
  return {
    get(id) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction('tasks', 'readonly');
        const req = tx.objectStore('tasks').get(id);
        tx.oncomplete = () => resolve(req.result ?? null);
        tx.onabort = () => reject(tx.error ?? new Error('Read aborted'));
        tx.onerror = () => reject(tx.error ?? new Error('Read failed'));
      });
    },
    compareAndSet(id, expectedRevision, next) {
      return new Promise((resolve, reject) => {
        if (next?.id !== id || next.revision !== (expectedRevision === null ? 0 : expectedRevision + 1)) {
          reject(new Error('Invalid task write')); return;
        }
        const tx = db.transaction('tasks', 'readwrite');
        const store = tx.objectStore('tasks');
        const req = store.get(id);
        let changed = false;
        req.onsuccess = () => {
          const current = req.result;
          if (expectedRevision === null ? current !== undefined : current?.revision !== expectedRevision) return;
          try { store.put(next); changed = true; }
          catch (error) { tx.abort(); reject(error); }
        };
        tx.oncomplete = () => resolve(changed);
        tx.onabort = () => reject(tx.error ?? new Error('Write aborted'));
        tx.onerror = () => reject(tx.error ?? new Error('Write failed'));
      });
    },
    close() { db.close(); },
  };
}
