// Ostatnie projekty: kopie na tym komputerze (IndexedDB – mieści też projekty ze zdjęciem-podkładem).
// Gdy przeglądarka nie daje dostępu do bazy, lista jest po prostu pusta, a program działa jak dotąd.
export const RECENT_LIMIT = 12;

/** Które wpisy usunąć, żeby zostało najwyżej `limit` najnowszych. */
export const surplus = (rows, limit = RECENT_LIMIT) => [...rows].sort((a, b) => b.at - a.at).slice(limit).map((r) => r.id);

/** „przed chwilą”, „12 min temu”, „dziś 14:05”, „wczoraj 9:30”, a dalej data. */
export function ago(at, now = Date.now()) {
  const min = Math.floor((now - at) / 6e4);
  if (min < 1) return 'przed chwilą';
  if (min < 60) return `${min} min temu`;
  const d = new Date(at), today = new Date(now), yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const hour = d.toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `dziś ${hour}`;
  if (d.toDateString() === yesterday.toDateString()) return `wczoraj ${hour}`;
  return d.toLocaleDateString('pl-PL');
}

let opening;
const open = () =>
  (opening ||= new Promise((resolve, reject) => {
    const r = indexedDB.open('spawacz', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('projekty', { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  }));
async function run(mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('projekty', mode);
    const req = work(tx.objectStore('projekty'));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
export async function listRecent() {
  try {
    return (await run('readonly', (s) => s.getAll())).sort((a, b) => b.at - a.at);
  } catch {
    return [];
  }
}
/** Zapisuje kopię; true dopiero wtedy, gdy naprawdę jest w bazie. */
export async function putRecent(row) {
  try {
    await run('readwrite', (s) => s.put(row));
  } catch {
    return false;
  }
  for (const id of surplus(await listRecent())) await removeRecent(id);
  return true;
}
export async function removeRecent(id) {
  try {
    await run('readwrite', (s) => s.delete(id));
    return true;
  } catch {
    return false;
  }
}
