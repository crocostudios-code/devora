// O gosto da pessoa, calculado aqui mesmo no aparelho: o que ela leu, curtiu e guardou diz o que sugerir.
const soma = (m, k, n) => k && m.set(k, (m.get(k) || 0) + n);
export function gostoDe({ livros, catalogo, diario }) {
  const g = { genero: new Map(), autor: new Map(), tipo: new Map(), sinais: 0 }, por = new Map(catalogo.map(c => [c.id, c]));
  const conta = (c, autor, tipo, n) => { for (const x of c?.generos || []) soma(g.genero, x, n / Math.sqrt(c.generos.length)); soma(g.autor, autor, n); soma(g.tipo, tipo, n * .5); g.sinais++; };
  for (const l of livros) { if (!l.lidoEm && !(l.progresso > 0)) continue; const c = por.get(l.catalogo), velho = Date.now() - l.lidoEm > 14 * 864e5; conta(c, l.autor, l.tipo, l.progresso < .05 && velho ? -1 : 1.5 + 3 * Math.min(1, l.progresso)); }
  for (const id of diario.curtidos || []) { const c = por.get(id) || livros.find(l => l.id === id); if (c) conta(c.generos ? c : null, c.autor, c.tipo, 4); }
  for (const id of diario.depois || []) { const c = por.get(id) || livros.find(l => l.id === id); if (c) conta(c.generos ? c : null, c.autor, c.tipo, 1.5); }
  return g;
}
// Um pouco de sorte que muda a cada dia, para a tela não ficar sempre igual.
const sorte = (id, dia) => { let h = dia * 2654435761 >>> 0; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return (h >>> 0) / 2 ** 32; };
export function escolher(g, itens, dia = Math.floor(Date.now() / 864e5)) {
  const forte = m => Math.max(1, ...[...m.values()].map(Math.abs)), fg = forte(g.genero), fa = forte(g.autor), ft = forte(g.tipo);
  const nota = c => 3 * Math.max(0, ...c.generos.map(x => (g.genero.get(x) || 0) / fg)) + 1.6 * (g.autor.get(c.autor) || 0) / fa + 1.2 * (g.tipo.get(c.tipo) || 0) / ft + 1.8 * sorte(c.id, dia);
  // De uma série, só o próximo número entra na disputa; os outros vão para o fim.
  const primeiros = new Set(), resto = []; let fila = itens.filter(c => { if (!c.serie) return true; if (primeiros.has(c.serie)) { resto.push(c); return false; } primeiros.add(c.serie); return true; }).map(c => [c, nota(c)]);
  const vistos = new Map(), sai = []; // autor repetido perde pontos, para misturar
  while (fila.length) { let m = 0, v = -1e9; fila.forEach(([c, n], i) => { const x = n - 1.1 * (vistos.get(c.autor) || 0); if (x > v) { v = x; m = i; } }); const [[c]] = fila.splice(m, 1); sai.push(c); vistos.set(c.autor, (vistos.get(c.autor) || 0) + 1); }
  return [...sai, ...resto];
}
export const parecidos = (c, itens) => itens.map(x => [x, (x.autor === c.autor ? 2 : 0) + (x.tipo === c.tipo ? .5 : 0) + 2 * x.generos.filter(g => c.generos.includes(g)).length]).filter(x => x[1] >= 2).sort((a, b) => b[1] - a[1]).map(x => x[0]);
