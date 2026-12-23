import { FAMOSOS, GOSTOS, reconhecer } from './famosos.js';
// O gosto da pessoa, calculado aqui mesmo no aparelho. Nada disto vai para lugar nenhum, fora o que ela marcou na conta.
// Cada coisa que ela faz com uma história vira um peso; os pesos somam nos gêneros, temas e autores daquela história.
const DIA = 864e5, hojeN = () => Math.floor(Date.now() / DIA);
const soma = (m, k, n) => k && m.set(k, (m.get(k) || 0) + n);
const raro = itens => { const n = new Map(); for (const c of itens) for (const x of [...c.generos, ...(c.temas || [])]) soma(n, x, 1); return x => Math.log(1 + itens.length / (n.get(x) || 1)) / Math.log(1 + itens.length); }; // "Romance" está em quase tudo e diz pouco; "mar" diz muito
export function gostoDe({ livros, catalogo, diario }) {
  const g = { genero: new Map(), tema: new Map(), autor: new Map(), tipo: new Map(), tam: [0, 0], fontes: [], series: new Set(), sinais: 0, catalogo, diario, raro: raro(catalogo) }, por = new Map([...FAMOSOS, ...catalogo].map(c => [c.id, c])), peso = new Map();
  const conta = (x, n, porque) => { const c = por.get(x.catalogo || x.id) || reconhecer(x.serie, x.titulo), k = c?.id || x.id, o = peso.get(k) || { c, autor: x.autor, tipo: x.tipo, n: 0, forte: 0 }; o.n += n; if (n > o.forte) { o.forte = n; o.porque = porque; } peso.set(k, o); };
  for (const l of livros) {
    if (!l.lidoEm && !(l.progresso > 0)) continue; const dias = l.lidoEm ? (Date.now() - l.lidoEm) / DIA : 60, p = Math.min(1, l.progresso || 0), c = por.get(l.catalogo);
    if (p < .05 && dias > 14) { conta(l, -1); continue; } // abriu e largou
    conta(l, (p >= 1 ? 5 : 1 + 3 * p + Math.min(1.5, (l.segundos || 0) / 3600)) * Math.max(.3, .5 ** (dias / 90)), 'leu');
    if (c?.min && p > .3) { g.tam[0] += p * Math.log(c.min); g.tam[1] += p; } if (c?.serie && p > .3) g.series.add(c.serie);
  }
  const achar = id => por.get(id) || livros.find(l => l.id === id);
  for (const [lista, n, porque] of [['curtidos', 4, 'curtiu'], ['depois', 1.5, 'guardou'], ['naoQuero', -4]]) for (const id of diario[lista] || []) { const x = achar(id); if (x) conta(x, n, porque); }
  for (const [id, n] of Object.entries(diario.viu || {})) { const x = por.get(id); if (x) conta(x, .4 * Math.min(3, n), 'viu'); }
  for (const [id, n] of Object.entries(diario.jaLeu || {})) { const x = por.get(id); if (x) conta(x, n > 1 ? 4.5 : 2, n > 1 ? 'amou' : 'leu'); }
  // As estrelas falam mais alto que tudo.
  for (const [k, o] of Object.entries(diario.notas || {})) { const x = k[0] === 'c' ? por.get(k.slice(2)) : reconhecer(o.t); if (x && o.n) conta(x, [-5, -2.5, 1, 4, 6][o.n - 1], o.n > 3 ? 'amou' : 'nota'); }
  for (const n of diario.gosta || []) { const o = GOSTOS.find(x => x.nome === n); if (!o) continue; for (const x of o.generos) soma(g.genero, x, 3); for (const x of o.temas) soma(g.tema, x, 1.5); g.sinais++; }
  for (const o of peso.values()) {
    for (const [m, xs] of [[g.genero, o.c?.generos || []], [g.tema, o.c?.temas || []]]) for (const x of xs) soma(m, x, o.n * g.raro(x) / Math.sqrt(xs.length));
    soma(g.autor, o.autor, o.n); soma(g.tipo, o.tipo, o.n); if (Math.abs(o.n) >= 1) g.sinais++;
    if (o.c && o.n > 1 && o.porque !== 'viu' && o.porque !== 'nota') g.fontes.push(o);
  }
  g.fontes.sort((a, b) => b.n - a.n); return g;
}
// Um pouco de sorte que muda a cada dia, para a tela não ficar sempre igual.
const sorte = (id, dia) => { let h = dia * 2654435761 >>> 0; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13; return (h >>> 0) / 2 ** 32; };
// Apareceu em vários dias no destaque e a pessoa não quis: vai dando a vez a outros. Dez dias sem aparecer, volta.
const cansou = (g, id, dia) => { const [n, d] = g.diario.cansa?.[id] || [0, 0], antes = d === dia ? n - 1 : n; return dia - d > 10 ? 0 : Math.min(2.4, .6 * Math.max(0, antes - 1)); };
export function vistoNoDestaque(diario, id) { const o = (diario.cansa ||= {}), d = hojeN(), [n, u] = o[id] || [0, 0]; if (u === d) return false; o[id] = [d - u > 10 ? 1 : n + 1, d]; return true; }
function notas(g, dia, popular = []) {
  const forte = m => Math.max(1, ...[...m.values()].map(Math.abs)), fg = forte(g.genero), ft = forte(g.tema), fa = forte(g.autor), fk = forte(g.tipo);
  const media = (m, f, xs) => xs?.length ? xs.reduce((s, x) => s + (m.get(x) || 0) / f, 0) / Math.sqrt(xs.length) : 0;
  return c => 2.4 * media(g.genero, fg, c.generos) + 2.4 * media(g.tema, ft, c.temas) + 1.3 * (g.autor.get(c.autor) || 0) / fa + .9 * (g.tipo.get(c.tipo) || 0) / fk + (g.series.has(c.serie) ? 1.2 : 0)
    + (g.tam[1] && c.min ? .8 * Math.exp(-((Math.log(c.min) - g.tam[0] / g.tam[1]) ** 2)) : 0) + (popular.includes(c.id) ? .5 : 0) + sorte(c.id, dia) - cansou(g, c.id, dia);
}
// A ordem de sugestão. Uma em cada cinco é uma surpresa de fora do costume, para o gosto poder crescer.
export function escolher(g, itens, { dia = hojeN(), popular, todos } = {}) {
  const nota = notas(g, dia, popular), nao = new Set([...(g.diario.naoQuero || []), ...Object.keys(g.diario.jaLeu || {})]), primeiros = new Set(), resto = [], fim = []; // recusado e já lido não são sugestão; na aba Livros ficam no fim
  // De uma série, só o próximo número entra na disputa; os outros vão para o fim.
  const fila = itens.filter(c => { if (nao.has(c.id)) { if (todos) fim.push(c); return false; } if (!c.serie) return true; if (primeiros.has(c.serie)) { resto.push(c); return false; } primeiros.add(c.serie); return true; }).map(c => [c, nota(c)]);
  const vistos = new Map(), sai = [], novo = c => c.generos.every(x => (g.genero.get(x) || 0) <= .01) && (g.autor.get(c.autor) || 0) <= .01;
  while (fila.length) {
    let m = -1, v = -1e9; const surpresa = g.sinais > 1 && sai.length % 5 === 4;
    fila.forEach(([c, n], i) => { const x = surpresa ? (novo(c) ? sorte(c.id, dia + 1) : -1e8 + n) : n - .8 * (vistos.get(c.autor) || 0) - .35 * (vistos.get(c.generos[0]) || 0); if (x > v) { v = x; m = i; } }); // autor e gênero repetidos perdem pontos, para misturar
    const [[c]] = fila.splice(m, 1); sai.push(c); soma(vistos, c.autor, 1); soma(vistos, c.generos[0], 1);
  }
  return [...sai, ...resto, ...fim];
}
// Quanto uma história lembra outra: tema raro em comum vale mais que gênero comum.
const TODOS = new WeakMap(), raroDe = itens => { if (!TODOS.has(itens)) TODOS.set(itens, raro(itens)); return TODOS.get(itens); };
const lembra = (a, b, r) => 1.6 * a.generos.filter(x => b.generos.includes(x)).reduce((s, x) => s + r(x), 0) + 2.4 * (a.temas || []).filter(x => b.temas?.includes(x)).reduce((s, x) => s + r(x), 0) + (a.autor === b.autor ? .7 : 0) + (a.tipo === b.tipo ? .2 : -.4) + (a.serie && a.serie === b.serie ? 3 : 0);
export const parecidos = (c, itens, todos = itens) => itens.filter(x => x !== c).map(x => [x, lembra(c, x, raroDe(todos))]).filter(x => x[1] >= 1.3).sort((a, b) => b[1] - a[1]).map(x => x[0]);
// Por que isto apareceu: a história que a pessoa leu, curtiu ou guardou e que mais se parece com esta.
export function motivo(g, c) { let m = null, v = 1.6; for (const f of g.fontes) { if (f.c === c || f.c.serie && f.c.serie === c.serie) continue; const n = lembra(f.c, c, g.raro) * Math.min(1.3, .7 + f.n / 10); if (n > v) { v = n; m = f; } } return m && { titulo: m.c.serie || m.c.titulo, porque: m.porque }; }
