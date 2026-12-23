// Acha um ISBN de verdade num texto (a conta do último número tem de bater).
const soma13 = d => [...d].reduce((s, x, i) => s + x * (i % 2 ? 3 : 1), 0) % 10 === 0, soma10 = d => [...d].reduce((s, x, i) => s + (x === 'X' ? 10 : +x) * (10 - i), 0) % 11 === 0;
export function acharIsbn(t) {
  for (const m of (t || '').matchAll(/ISBN[^0-9]{0,24}((?:97[89][\s\-–.]*)?(?:\d[\s\-–.]*){9}[\dXx])/gi)) { const d = m[1].replace(/[^\dXx]/g, '').toUpperCase(); if (d.length === 13 && soma13(d) || d.length === 10 && soma10(d)) return d; }
  for (const m of (t || '').matchAll(/\b97[89][\s-]?(?:\d[\s-]?){9}\d\b/g)) { const d = m[0].replace(/\D/g, ''); if (soma13(d)) return d; } return undefined;
}
