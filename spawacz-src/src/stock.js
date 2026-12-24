// Rozkrój prętów handlowych: jak pociąć zakupione sztuki, żeby zostało jak najmniej odpadu.
export const STOCK_DEFAULTS = { bar: 6000, kerf: 3, trim: 0 };

function pack(pieces, bar, kerf, bestFit) {
  const bars = [];
  for (const piece of pieces) {
    if (piece.len > bar) {
      bars.push({ pieces: [piece], used: piece.len, over: true });
      continue;
    }
    let target = null;
    for (const b of bars) {
      if (b.over || bar - b.used < piece.len + kerf - 1e-9) continue;
      if (!target || b.used > target.used) target = b;
      if (!bestFit) break;
    }
    if (target) {
      target.used += piece.len + kerf;
      target.pieces.push(piece);
    } else bars.push({ pieces: [piece], used: piece.len, over: false });
  }
  return bars;
}

/**
 * @param list lista cięcia (pozycje z profile, length, qty, pos)
 * @param opts { bar, kerf, trim } w mm; trim = odcięcie końca fabrycznego z każdego pręta
 * @param allowance naddatek na sztukę
 */
export function stockPlan(list, opts = {}, allowance = 0) {
  const { bar, kerf, trim } = { ...STOCK_DEFAULTS, ...opts };
  const usable = bar - trim;
  const byProfile = new Map();
  for (const row of list) {
    const g = byProfile.get(row.profile.id) || { profile: row.profile, pieces: [] };
    for (let i = 0; i < row.qty; i++) g.pieces.push({ len: row.length + allowance, pos: row.pos });
    byProfile.set(row.profile.id, g);
  }
  return [...byProfile.values()].map(({ profile, pieces }) => {
    pieces.sort((p, q) => q.len - p.len);
    const first = pack(pieces, usable, kerf, false);
    const best = pack(pieces, usable, kerf, true);
    const detail = best.length < first.length ? best : first;
    const total = pieces.reduce((s, p) => s + p.len, 0);
    const over = detail.filter((b) => b.over);
    // odcinek dłuższy niż pręt trzeba złożyć z kilku – liczymy pełne sztuki
    const bars = detail.reduce((n, b) => n + (b.over ? Math.ceil(b.used / usable) : 1), 0);
    const layouts = new Map();
    for (const b of detail) {
      const key = b.pieces.map((p) => `${p.pos}:${p.len.toFixed(1)}`).join('|');
      const l = layouts.get(key) || { ...b, count: 0, rest: Math.max(0, usable - b.used) };
      l.count++;
      layouts.set(key, l);
    }
    return { profile, bars, total, bought: bars * bar, waste: Math.max(0, bars * bar - total), over: over.length, detail, layouts: [...layouts.values()], bar, kerf, trim };
  });
}
