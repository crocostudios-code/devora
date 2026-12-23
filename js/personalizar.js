// "Do que você gosta?": a tela que aparece quando a conta é nova. Toca no gênero, a aba desce, marca o que já leu e o que amou.
import { FAMOSOS, GOSTOS } from './famosos.js';
export function abrirPersonalizar({ el, icone, diario, catalogo, aoMudar }) {
  return new Promise(ok => {
    if (document.getElementById('gosto')) return ok();
    const gosta = new Set(diario.gosta || []), leu = { ...diario.jaLeu }, achar = id => catalogo.find(c => c.id === id) || FAMOSOS.find(f => f.id === id), refez = !!diario.gosta;
    const d = el('dialog', { id: 'gosto', 'aria-labelledby': 'go-titulo' }), ir = el('button', { class: 'forte', onclick: () => fim(true) }), contas = [];
    const conta = () => { const n = Object.keys(leu).length; ir.disabled = !gosta.size && !n && !refez; ir.textContent = refez ? 'Guardar' : 'Montar meu Devora'; contas.forEach(f => f()); };
    const obra = (id, g) => { const o = achar(id); if (!o) return null;
      const li = el('button', { class: 'li', onclick: () => { leu[id] ? delete leu[id] : leu[id] = 1; pinta(); conta(); } }, el('i', {}, icone('certo')), el('span', {}, el('strong', {}, o.serie || o.titulo), o.autor && el('small', {}, o.autor))), amei = el('button', { class: 'amei', 'aria-label': 'Amei: ' + (o.serie || o.titulo), onclick: () => { leu[id] = leu[id] === 2 ? 1 : 2; pinta(); conta(); } }, icone('coracao'));
      const pinta = () => { li.setAttribute('aria-pressed', String(!!leu[id])); amei.setAttribute('aria-pressed', String(leu[id] === 2)); }; pinta(); return el('li', {}, li, amei); };
    const caixas = GOSTOS.map((g, i) => {
      const n = el('small'), lista = el('div', { class: 'go-obras', id: 'go-' + i }, el('div', {}, el('ul', {}, ...g.obras.map(id => obra(id, g))))), b = el('button', { 'aria-controls': 'go-' + i }, icone(g.icone), el('span', {}, g.nome), n, icone('dir')), cx = el('section', { class: 'go-genero' }, b, lista);
      const abre = sim => { cx.classList.toggle('aberto', sim); b.setAttribute('aria-expanded', String(sim)); };
      // Fechado e marcado: abre de novo. Aberto: desmarca e fecha.
      b.onclick = () => { if (cx.classList.contains('aberto')) { gosta.delete(g.nome); abre(false); } else { const topo = b.getBoundingClientRect().top; caixas.forEach(x => x.abre(false)); gosta.add(g.nome); abre(true); if (topo > innerHeight * .4) setTimeout(() => cx.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 270); } conta(); };
      contas.push(() => { cx.classList.toggle('sim', gosta.has(g.nome)); const q = g.obras.filter(id => leu[id]).length; n.textContent = q ? `${q} ${q === 1 ? 'marcado' : 'marcados'}` : ''; }); abre(false); return { cx, abre };
    });
    function fim(guardar) { if (guardar) { diario.gosta = [...gosta]; diario.jaLeu = leu; } else diario.gosta ||= []; d.close(); }
    d.append(el('div', { class: 'go-meio' }, el('h1', { id: 'go-titulo', tabindex: -1 }, 'Do que você gosta?'), el('p', {}, 'Toque num gênero e marque o que você já leu. O coração é para o que você amou.'), el('div', { class: 'go-lista' }, ...caixas.map(x => x.cx))),
      el('div', { class: 'go-pe' }, el('button', { onclick: () => fim(false) }, refez ? 'Cancelar' : 'Pular'), ir));
    d.addEventListener('close', () => { diario.gosta ||= []; d.remove(); aoMudar(); ok(); }); document.body.append(d); conta(); d.showModal(); d.querySelector('h1').focus({ preventScroll: true });
  });
}
