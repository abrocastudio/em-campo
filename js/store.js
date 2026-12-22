// Persistência em IndexedDB, com queda para memória quando o navegador nega armazenamento.
const DB = 'abroca-emcampo', VER = 1;
let db = null, mem = null;
export const status = { durable: false, volatile: false, error: '' };
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

export async function open() {
  try {
    if (!('indexedDB' in self)) throw new Error('IndexedDB indisponível');
    db = await new Promise((ok, no) => {
      const r = indexedDB.open(DB, VER);
      r.onupgradeneeded = () => { const d = r.result; for (const s of ['kv', 'photos', 'originals']) if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); };
      r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error('Banco bloqueado por outra aba'));
    });
    db.onversionchange = () => db.close();
    await get('kv', '__probe');
  } catch (e) { db = null; mem = { kv: new Map(), photos: new Map(), originals: new Map() }; status.volatile = true; status.error = String(e && e.message || e); }
  try { if (navigator.storage && navigator.storage.persisted) status.durable = await navigator.storage.persisted(); } catch { }
  return status;
}
export async function askPersist() { try { if (navigator.storage && navigator.storage.persist) status.durable = await navigator.storage.persist(); } catch { } return status.durable; }
export async function estimate() { try { return await navigator.storage.estimate(); } catch { return null; } }

export function get(store, key) { if (!db) return Promise.resolve(mem[store].get(key)); return req(db.transaction(store).objectStore(store).get(key)); }
export function put(store, key, val) {
  if (!db) { mem[store].set(key, val); return Promise.resolve(); }
  return new Promise((ok, no) => { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(val, key); tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error || new Error('Gravação cancelada')); });
}
export function del(store, key) {
  if (!db) { mem[store].delete(key); return Promise.resolve(); }
  return new Promise((ok, no) => { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).delete(key); tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); });
}
export function keys(store) { if (!db) return Promise.resolve([...mem[store].keys()]); return req(db.transaction(store).objectStore(store).getAllKeys()); }
export const isQuota = e => !!e && (e.name === 'QuotaExceededError' || /quota/i.test(String(e.message || e)));
