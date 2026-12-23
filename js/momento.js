// Momento: um cartão em pé (como um story) com um trecho ou um comentário. Desenhado no aparelho.
import { figura, quebrar } from './cartao.js';
export const estilos = [['devora', 'Devora'], ['papel', 'Papel'], ['noite', 'Noite'], ['capa', 'Capa']];
const W = 1080, H = 1920, tintas = { devora: ['#F3EBDD', '#B6F23C'], papel: ['#1B2324', '#0c6f66'], noite: ['#F3EBDD', '#2EC4B6'], capa: ['#FFFFFF', '#B6F23C'] };
export async function desenharMomento({ titulo, autor, trecho, legenda, estilo = 'devora', capa, nome, cena }) {
  await Promise.all(['400 60px Literata', '700 60px Sora', '400 30px Sora'].map(f => document.fonts.load(f, 'Aãç'))).catch(() => {});
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), [tinta, brilho] = tintas[estilo] || tintas.devora, img = capa && await figura(capa).catch(() => null), pedaco = cena instanceof HTMLCanvasElement ? cena : cena && await figura(cena).catch(() => null);
  x.fillStyle = estilo === 'papel' ? '#F3EBDD' : '#0E1213'; x.fillRect(0, 0, W, H);
  if (estilo === 'devora') for (const [a, b, r, cor] of [[120, 260, 900, '#1f7f76'], [1000, 1700, 900, '#4d6b1c'], [980, 420, 500, '#14524d']]) { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, cor); g.addColorStop(1, cor + '00'); x.fillStyle = g; x.fillRect(0, 0, W, H); }
  if (estilo === 'capa' && img) { const m = document.createElement('canvas'); m.width = 54; m.height = 96; const y = m.getContext('2d'), k = Math.max(54 / img.naturalWidth, 96 / img.naturalHeight); y.drawImage(img, (54 - img.naturalWidth * k) / 2, (96 - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k); x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, W, H); x.fillStyle = 'rgb(14 18 19 / .62)'; x.fillRect(0, 0, W, H); }
  if (estilo === 'papel') { const g = x.createLinearGradient(0, 0, 120, 0); g.addColorStop(0, '#0E121322'); g.addColorStop(1, '#0E121300'); x.fillStyle = g; x.fillRect(0, 0, 120, H); }
  x.textBaseline = 'alphabetic'; x.fillStyle = tinta; const quem = nome && !legenda && !trecho ? nome + ' está lendo' : '';
  const capaDe = (cx, y, w, h) => { const l = cx - w / 2; x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 50; x.shadowOffsetY = 24; x.fillStyle = '#24525c'; x.beginPath(); x.roundRect(l, y, w, h, 18); x.fill(); x.restore(); x.save(); x.beginPath(); x.roundRect(l, y, w, h, 18); x.clip();
    if (img) { const k = Math.max(w / img.naturalWidth, h / img.naturalHeight); x.drawImage(img, cx - img.naturalWidth * k / 2, y + (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k); }
    else { const p = Math.max(16, w / 9); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `700 ${p}px Sora`; quebrar(x, titulo, w - 30, 5).forEach((t, i) => x.fillText(t, cx, y + p * 1.8 + i * p * 1.2)); } x.restore(); };
  // Embaixo: a capa pequena, o título e o autor.
  const rodape = () => { const tx = img ? 320 : 110; if (img) capaDe(196, 1520, 172, 258); x.textAlign = 'left'; x.fillStyle = tinta; x.font = '700 46px Sora'; const lt = quebrar(x, titulo, 640, 2); lt.forEach((l, i) => x.fillText(l, tx, 1610 + i * 56)); x.font = '400 36px Sora'; x.globalAlpha = .75; if (autor) x.fillText(quebrar(x, autor, 640, 1)[0], tx, 1610 + lt.length * 56); x.globalAlpha = 1; };
  if (pedaco) {
    const pw = pedaco.naturalWidth || pedaco.width, ph = pedaco.naturalHeight || pedaco.height; x.font = '700 56px Sora'; x.textAlign = 'center'; x.fillStyle = tinta; const ll = legenda ? quebrar(x, legenda, 900, 3) : [], topo = 230 + ll.length * 70, alto = 1440 - topo, k = Math.min(940 / pw, alto / ph), w = pw * k, h = ph * k, l = (W - w) / 2, t = topo + (alto - h) / 2;
    ll.forEach((s, i) => x.fillText(s, W / 2, t - 40 - (ll.length - 1 - i) * 70));
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 60; x.shadowOffsetY = 24; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(l, t, w, h, 22); x.fill(); x.restore(); x.save(); x.beginPath(); x.roundRect(l, t, w, h, 22); x.clip(); x.imageSmoothingQuality = 'high'; x.drawImage(pedaco, l, t, w, h); x.restore(); rodape();
  } else if (trecho) {
    // A letra encolhe até o trecho inteiro caber; nada de frase cortada.
    let t = 76, ls; for (; t > 34; t -= 2) { x.font = `400 ${t}px Literata`; ls = quebrar(x, trecho, 860, 99); if (ls.length * t * 1.45 < 980) break; }
    const alto = ls.length * t * 1.45, topo = 250 + Math.max(0, (980 - alto) / 2);
    x.textAlign = 'left'; x.fillStyle = brilho; x.font = '700 200px Literata'; x.fillText('“', 98, topo + 60); x.fillStyle = tinta; x.font = `400 ${t}px Literata`; ls.forEach((l, i) => x.fillText(l, 110, topo + 60 + (i + 1) * t * 1.45));
    if (legenda) { x.font = '400 40px Sora'; x.globalAlpha = .85; quebrar(x, legenda, 860, 2).forEach((l, i) => x.fillText(l, 110, 1400 + i * 54)); x.globalAlpha = 1; }
    rodape();
  } else {
    x.font = '700 64px Sora'; const ll = legenda ? quebrar(x, legenda, 880, 4) : quem ? quebrar(x, quem, 880, 2) : []; x.textAlign = 'center'; ll.forEach((l, i) => x.fillText(l, W / 2, 330 + i * 80));
    capaDe(W / 2, 700, 560, 840); x.textAlign = 'center'; x.fillStyle = tinta; x.font = '700 50px Sora'; const lt = quebrar(x, titulo, 880, 2); lt.forEach((l, i) => x.fillText(l, W / 2, 1640 + i * 60)); x.font = '400 36px Sora'; x.globalAlpha = .75; if (autor) x.fillText(quebrar(x, autor, 880, 1)[0], W / 2, 1640 + lt.length * 60); x.globalAlpha = 1;
  }
  x.textAlign = 'right'; x.fillStyle = brilho; x.font = '700 38px Sora'; x.fillText('devora', W - 90, 1850); return c;
}
export const emArquivo = c => new Promise((s, n) => c.toBlob(b => b ? s(new File([b], 'momento.jpg', { type: 'image/jpeg' })) : n(new Error('imagem')), 'image/jpeg', .9));

// A tela cheia que passa os momentos: toque na direita avança, na esquerda volta, segurar pausa.
export function verMomentos({ el, icone, grupos, comeca = 0, capaDe, cenaDe = m => m.cena, visto, acoes, aoFim }) {
  const d = el('dialog', { id: 'momentos', 'aria-label': 'Momentos' }), barras = el('div', { class: 'mo-barras' }), quem = el('div', { class: 'mo-quem' }), palco = el('div', { class: 'mo-palco' }), pe = el('div', { class: 'mo-pe' });
  let g = comeca, i = 0, t0, resta = 7000, corre, vez = 0; const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sai = () => { clearTimeout(corre); vez++; if (d.open) d.close(); };
  const anda = () => { clearTimeout(corre); t0 = Date.now(); corre = setTimeout(() => vai(1), resta); d.classList.remove('parado'); }, para = () => { clearTimeout(corre); resta = Math.max(400, resta - (Date.now() - t0)); d.classList.add('parado'); };
  const vai = s => { i += s; if (i < 0) { if (g > 0) { g--; i = 0; } else i = 0; } else if (i >= grupos[g].itens.length) { if (++g >= grupos.length) return sai(); i = 0; } mostra(); };
  async function mostra() {
    const v = ++vez, gr = grupos[g], m = gr.itens[i]; clearTimeout(corre); resta = 7000;
    barras.replaceChildren(...gr.itens.map((_, k) => el('i', { class: k < i ? 'foi' : k === i ? 'vai' : '' }))); const h = Math.max(1, Math.round((Date.now() - m.criado) / 60000));
    quem.replaceChildren(gr.cara(), el('span', {}, el('strong', {}, gr.nome), el('small', {}, h < 60 ? `há ${h} min` : `há ${Math.floor(h / 60)} h`)), el('button', { 'aria-label': 'Fechar', onclick: sai }, icone('fechar'))); pe.replaceChildren(...acoes(m, gr, sai).filter(Boolean));
    const cena = await cenaDe(m); if (v !== vez) return; const c = await desenharMomento({ ...m, cena, capa: capaDe(m), nome: gr.nome }); if (v !== vez) return; c.setAttribute('role', 'img'); c.setAttribute('aria-label', [m.trecho && `“${m.trecho}”`, cena && 'Um pedaço da página', m.legenda, m.titulo, m.autor].filter(Boolean).join('. ')); palco.replaceChildren(c); visto(m); if (!calmo) anda();
  }
  let ini = 0; palco.addEventListener('pointerdown', () => { ini = Date.now(); para(); }); palco.addEventListener('pointerup', e => { if (Date.now() - ini > 300) return void (calmo || anda()); const r = palco.getBoundingClientRect(); vai(e.clientX - r.left < r.width * .3 ? -1 : 1); }); palco.addEventListener('pointercancel', () => calmo || anda());
  d.addEventListener('keydown', e => { if (e.key === 'ArrowRight') vai(1); if (e.key === 'ArrowLeft') vai(-1); }); d.addEventListener('close', () => { sai(); d.remove(); aoFim(); });
  d.append(palco, barras, quem, pe); document.body.append(d); d.showModal(); mostra(); return d;
}
