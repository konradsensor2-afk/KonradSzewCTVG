const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
export const fmt = (v, digits = 0) => Number(v).toLocaleString('pl-PL', { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** Długość w mm: jedno miejsce po przecinku tylko wtedy, gdy jest potrzebne. */
export const mm = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? fmt(Math.round(v)) : fmt(v, 1));
export const parseNum = (v) => {
  const s = String(v ?? '').trim().replace(/\s/g, '').replace(',', '.');
  return s === '' ? NaN : Number(s);
};
export const uid = () => Math.random().toString(36).slice(2, 10);
