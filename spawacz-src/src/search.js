// Wyszukiwanie poleceń: bez polskich znaków i wielkości liter, każde słowo musi pasować.
export const plain = (v) => String(v).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[×*]/g, 'x').replace(/ø/g, '');

/** items: [{ name, words }]. Najpierw trafienia w początek nazwy, potem w nazwę, na końcu w słowa kluczowe. */
export function search(items, query, limit = 12) {
  const parts = plain(query).split(/\s+/).filter(Boolean);
  if (!parts.length) return items.slice(0, limit);
  const found = [];
  items.forEach((item, order) => {
    const name = plain(item.name), all = `${name} ${plain(item.words || '')}`;
    if (!parts.every((p) => all.includes(p))) return;
    const rank = name.startsWith(parts[0]) ? 0 : parts.every((p) => name.includes(p)) ? 1 : 2;
    found.push({ item, rank, order });
  });
  return found.sort((a, b) => a.rank - b.rank || a.order - b.order).slice(0, limit).map((f) => f.item);
}
