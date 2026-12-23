// TXT e Markdown simples: separa em capítulos e parágrafos.
const TITULO = /^(#{1,3}\s+.+|(cap[íi]tulo|chapter|parte|livro)\s+([\divxlcdm]+|[a-zç]+)\b.{0,60}|pr[óo]logo|ep[íi]logo|pref[áa]cio|introdu[çc][ãa]o)$/i;

export function abrirTexto(texto, nome) {
  const blocos = [];
  const linhas = texto.replace(/\r\n?/g, '\n').split('\n');
  const vazias = linhas.filter(l => !l.trim()).length;
  const longas = linhas.filter(l => l.length > 120).length;
  // Sem linhas em branco ou com linhas compridas, cada linha já é um parágrafo.
  const porLinha = longas > linhas.length * 0.15 || vazias < linhas.length * 0.03;
  let atual = [];
  const fechar = () => { if (atual.length) blocos.push({ t: atual.join(' ') }); atual = []; };
  for (const l of linhas) {
    const s = l.trim();
    if (!s) { fechar(); continue; }
    if (TITULO.test(s)) { fechar(); blocos.push({ h: s.replace(/^#+\s*/, ''), n: (s.match(/^#+/) || ['##'])[0].length }); continue; }
    if (s.startsWith('- ')) { fechar(); blocos.push({ t: '• ' + s.slice(2) }); continue; }
    atual.push(s); if (porLinha) fechar();
  }
  fechar();
  const caps = [];
  let titulo = nome;
  for (const b of blocos) {
    if (b.h && b.n === 1 && !caps.length) { titulo = b.h; continue; }
    const cheio = !caps.length || caps.at(-1).peso > 60000;
    if (b.h || cheio) caps.push({ titulo: b.h || (caps.length ? `Parte ${caps.length + 1}` : 'Início'), blocos: [], peso: 1 });
    const c = caps.at(-1); c.blocos.push(b); c.peso += (b.t || b.h).length;
  }
  if (!caps.length) throw new Error('Este arquivo de texto está vazio.');
  return {
    titulo, autor: '', idioma: 'pt-BR', capa: async () => null, pesos: caps.map(c => c.peso),
    sumario: caps.map((c, i) => ({ titulo: c.titulo, nivel: 0, cap: i, id: '' })),
    capitulo: async i => {
      const f = document.createDocumentFragment();
      for (const b of caps[i].blocos) {
        const e = document.createElement(b.h ? 'h2' : 'p');
        // *itálico* e **negrito**
        (b.h || b.t).split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/).forEach(p => {
          const m = p.match(/^(\*{1,2})([^*]+)\1$/);
          if (m) { const x = document.createElement(m[1].length === 2 ? 'strong' : 'em'); x.textContent = m[2]; e.append(x); }
          else e.append(p);
        });
        f.append(e);
      }
      return f;
    },
    fechar() {},
  };
}
