// Diário de leitura: páginas e minutos por dia, guardados só neste aparelho.
const vazio = () => ({ dias: {}, nome: '', cor: 0 });
export let diario = vazio();
try { diario = { ...vazio(), ...JSON.parse(localStorage.getItem('croco-leitura') || '{}') }; } catch {}
export const guardar = () => { try { localStorage.setItem('croco-leitura', JSON.stringify(diario)); } catch {} };
const chave = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const antes = n => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
export function registrar(paginas, segundos) {
  const k = chave(new Date()), d = (diario.dias[k] ||= { p: 0, s: 0 }); d.p += paginas; d.s += segundos; guardar();
}
const leu = n => { const d = diario.dias[chave(antes(n))]; return !!d && (d.p > 0 || d.s >= 60); };
export function resumo() {
  const semana = Array.from({ length: 7 }, (_, i) => { const d = antes(6 - i); return { data: d, ...(diario.dias[chave(d)] || { p: 0, s: 0 }) }; });
  let seguidos = 0; for (let n = leu(0) ? 0 : 1; leu(n); n++) seguidos++;
  const todos = Object.values(diario.dias);
  return { semana, seguidos, p7: semana.reduce((s, d) => s + d.p, 0), s7: semana.reduce((s, d) => s + d.s, 0), p: todos.reduce((s, d) => s + d.p, 0), s: todos.reduce((s, d) => s + d.s, 0), dias: todos.length };
}
export const tempo = s => { const m = Math.round(s / 60); return m < 60 ? m + 'm' : Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : ''); };
