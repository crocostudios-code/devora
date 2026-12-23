// Escolher um pedaço da página: arrastar para marcar, puxar os cantos, ou tocar num quadrinho.
export function cortador({ el, foto, inicio, quadros = [] }) {
  const caixa = el('div', { class: 'corte-caixa', tabindex: 0, role: 'group', 'aria-label': 'Pedaço escolhido. Setas movem, Shift com setas muda o tamanho.' }, ...['no', 'ne', 'so', 'se'].map(c => el('i', { class: c })));
  const no = el('div', { class: 'corte' }, foto, caixa), prende = (v, a, b) => Math.min(b, Math.max(a, v)), MIN = .06;
  let r = { ...(inicio || { x: .06, y: .06, w: .88, h: .5 }) }, g = null;
  const pinta = () => { r.w = prende(r.w, MIN, 1); r.h = prende(r.h, MIN, 1); r.x = prende(r.x, 0, 1 - r.w); r.y = prende(r.y, 0, 1 - r.h); caixa.style.cssText = `left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%`; };
  const onde = e => { const b = no.getBoundingClientRect(); return { x: prende((e.clientX - b.left) / b.width, 0, 1), y: prende((e.clientY - b.top) / b.height, 0, 1), b }; };
  no.addEventListener('pointerdown', e => {
    if (e.button > 0 || g) return; e.preventDefault(); no.setPointerCapture(e.pointerId); const p = onde(e), px = 30 / p.b.width, py = 30 / p.b.height;
    const lx = Math.abs(p.x - r.x) < px ? 1 : Math.abs(p.x - r.x - r.w) < px ? 2 : 0, ly = Math.abs(p.y - r.y) < py ? 1 : Math.abs(p.y - r.y - r.h) < py ? 2 : 0, dentro = p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h;
    // Canto puxa o canto oposto preso; dentro arrasta; fora começa um pedaço novo.
    g = { id: e.pointerId, p, r: { ...r }, andou: false, preso: lx && ly ? { x: lx === 1 ? r.x + r.w : r.x, y: ly === 1 ? r.y + r.h : r.y } : dentro ? null : { x: p.x, y: p.y } };
  });
  no.addEventListener('pointermove', e => {
    if (g?.id !== e.pointerId) return; const p = onde(e); if (!g.andou && Math.hypot((p.x - g.p.x) * p.b.width, (p.y - g.p.y) * p.b.height) < 8) return; g.andou = true;
    if (g.preso) { r = { x: Math.min(p.x, g.preso.x), y: Math.min(p.y, g.preso.y), w: Math.abs(p.x - g.preso.x), h: Math.abs(p.y - g.preso.y) }; } else { r.x = g.r.x + p.x - g.p.x; r.y = g.r.y + p.y - g.p.y; } pinta();
  });
  const larga = e => { if (g?.id !== e.pointerId) return; const { p, andou } = g; g = null; if (andou || e.type !== 'pointerup') return; const q = quadroEm(quadros, p.x, p.y); if (q) { r = { ...q }; pinta(); } };
  no.addEventListener('pointerup', larga); no.addEventListener('pointercancel', larga);
  caixa.addEventListener('keydown', e => { const d = { ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); if (e.shiftKey) { r.w += d[0]; r.h += d[1]; } else { r.x += d[0]; r.y += d[1]; } pinta(); });
  pinta();
  return { no, onde: () => ({ ...r }), tudo() { r = { x: 0, y: 0, w: 1, h: 1 }; pinta(); }, cortar() { const c = document.createElement('canvas'), w = Math.max(1, Math.round(r.w * foto.width)), h = Math.max(1, Math.round(r.h * foto.height)); c.width = w; c.height = h; c.getContext('2d').drawImage(foto, r.x * foto.width, r.y * foto.height, w, h, 0, 0, w, h); return c; } };
}
export const quadroEm = (qs, x, y) => qs.filter(q => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h).sort((a, b) => a.w * a.h - b.w * b.h)[0];
// Versão leve para viajar com o momento: até uns 130 KB.
export function leve(c) {
  for (const [lado, q] of [[1000, .8], [860, .72], [720, .66], [560, .6], [420, .5]]) {
    const k = Math.min(1, lado / Math.max(c.width, c.height)), m = document.createElement('canvas'); m.width = Math.max(1, Math.round(c.width * k)); m.height = Math.max(1, Math.round(c.height * k));
    const x = m.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, m.width, m.height); x.drawImage(c, 0, 0, m.width, m.height); const d = m.toDataURL('image/jpeg', q); if (d.length < 175000) return d;
  }
  return null;
}
