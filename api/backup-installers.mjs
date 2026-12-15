// POST /api/backup-installers  (naglowek X-Backup-Token)
// Dla skryptu kopii na komputerze Konrada: lista wszystkich instalatorow z R2 + podpisane linki na 2 godziny.
// Token jest sprawdzany w bazie licencji (porownanie skrotu SHA-256, sam token nie jest nigdzie zapisany).
import { listFiles, signedGet, usingR2 } from './_storage.mjs';

const VERIFY = 'https://kssagkxicloqifejauvf.supabase.co/rest/v1/rpc/cctvg_backup_verify_v1';
const KEY = 'sb_publishable_olZp57eNCOWRu1MyXLu5HQ_An8_eFBH';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  const token = String(req.headers['x-backup-token'] || '');
  if (token.length < 40 || token.length > 200) return res.status(401).json({ ok: false });
  try {
    const v = await fetch(VERIFY, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: token }),
      signal: AbortSignal.timeout(10000),
    });
    if (!v.ok || (await v.json()) !== true) return res.status(401).json({ ok: false });
    if (!usingR2) return res.status(503).json({ ok: false, error: 'R2 nieskonfigurowane' });
    const files = (await listFiles('installers/')).filter(f => /\.(exe|apk|msi|zip)$/i.test(f.pathname));
    const out = [];
    for (const f of files) out.push({ path: f.pathname, size: f.size, uploaded_at: f.uploadedAt, url: await signedGet(f.pathname, 7200) });
    return res.status(200).json({ ok: true, count: out.length, files: out });
  } catch (e) {
    console.error('BACKUP installers', e?.message);
    return res.status(500).json({ ok: false });
  }
}
