// Leitor de quadrinhos e PDF: página inteira, quadro a quadro ou rolagem.
import { prefs } from './db.js';
import { Virada } from './virada.js';
import { som } from './sons.js';
import { quadrosDe } from './quadros.js';
import { buscarBaloes, balaoEm, balaoNoDedo, recortar } from './baloes.js';

export class LeitorPaginas {
  constructor(palco, fonte, livro, ao) {
    Object.assign(this, { palco, fonte, livro, ao, i: 0, q: 0, z: 1, x: 0, y: 0, ox: 0, oy: 0, vez: 0, cache: new Map(), quadros: new Map(), baloes: new Map(), b: -1, dedos: new Map(), atuais: [] });
    this.corte = new AbortController();
    this.vira = new Virada(palco, { foto: () => this.foto(), vizinha: s => this.fotoVizinha(s), area: () => this.area() });
    this.montar();
    let l = 0, a = 0, t;
    this.ro = new ResizeObserver(() => {
      if (palco.clientWidth === l && palco.clientHeight === a) return;
      const primeira = !l; l = palco.clientWidth; a = palco.clientHeight;
      if (primeira) return; clearTimeout(t); t = setTimeout(() => this.modo === 'rolagem' ? this.irPagina(this.i) : this.mostrar(this.i, this.q), 80);
    });
    this.ro.observe(palco);
    const on = (t, f, o) => palco.addEventListener(t, f, { signal: this.corte.signal, ...o });
    on('pointerdown', e => this.desce(e)); on('pointermove', e => this.move(e));
    // Segurar o dedo parado escolhe o que está embaixo dele, para compartilhar.
    let espera, de; const solta = () => clearTimeout(espera);
    on('pointerdown', e => { solta(); if (e.button > 0 || !e.isPrimary || this.dedos.size > 1 || this.balao) return; de = { x: e.clientX, y: e.clientY }; espera = setTimeout(() => { this.gesto = null; this.dedos.clear(); this.segurou = performance.now(); this.largar(); this.ao.segurou?.(de.x, de.y); }, 520); });
    on('pointermove', e => { if (de && Math.hypot(e.clientX - de.x, e.clientY - de.y) > 9) solta(); }); on('pointerup', solta); on('pointercancel', solta); this.corte.signal.addEventListener('abort', solta);
    on('contextmenu', e => { if (e.pointerType !== 'mouse') e.preventDefault(); });
    on('pointerup', e => this.sobe(e)); on('pointercancel', e => { this.dedos.delete(e.pointerId); this.gesto = null; this.largar(); });
    on('click', e => { if (this.modo === 'rolagem' && !(performance.now() - this.segurou < 1500) && !this.tocouBalao(e)) this.ao.meio(); });
    // Na rolagem contínua o zoom é aqui: dois dedos alargam as páginas em volta de onde estão.
    let pinca = null; const vao = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    on('touchstart', e => { pinca = this.modo === 'rolagem' && e.touches.length === 2 ? { d: vao(e.touches), z: this.zr } : null; }, { passive: true });
    on('touchmove', e => { if (!pinca || e.touches.length !== 2) return; if (e.cancelable) e.preventDefault(); const t = e.touches, o = palco.getBoundingClientRect(); this.alargar(pinca.z * vao(t) / pinca.d, (t[0].clientX + t[1].clientX) / 2 - o.left, (t[0].clientY + t[1].clientY) / 2 - o.top); }, { passive: false });
    on('touchend', () => { pinca = null; });
    let roda = 0;
    on('wheel', e => {
      if (this.modo === 'rolagem') return; e.preventDefault();
      if (e.ctrlKey) return this.zoom(this.z * Math.exp(-e.deltaY / 200), e.clientX, e.clientY);
      if (this.z > 1) { this.x -= e.deltaX; this.y -= e.deltaY; return this.pintar(false); }
      if (performance.now() - roda < 350 || Math.abs(e.deltaY) < 8) return;
      roda = performance.now(); e.deltaY > 0 ? this.proxima() : this.anterior();
    }, { passive: false });
  }
  get total() { return this.fonte.total; }
  get modo() { const m = this.livro.modoHq || (this.livro.tipo === 'hq' ? prefs.modo : 'pagina'); return m; }
  // O que está à vista, em tamanho bom para recortar: a folha (ou as duas), os quadrinhos dela e a parte ampliada.
  async folhas(x, y) {
    let ps = this.modo === 'rolagem' ? null : this.atuais.map(e => this.pags.find(p => p.el === e)), area = this.tela;
    if (!ps) { const casa = x != null && this.casas.find(d => { const r = d.getBoundingClientRect(); return y >= r.top && y <= r.bottom; }) || this.casas[this.i], i = +casa.dataset.i; ps = [await this.pegar(i)]; area = casa; }
    const A = Math.max(...ps.map(p => p.h)), L = ps.reduce((s, p) => s + p.w * A / p.h, 0), k = Math.min(1, Math.sqrt(8e6 / (A * L))), c = document.createElement('canvas'); c.width = Math.round(L * k); c.height = Math.round(A * k);
    const g = c.getContext('2d'), quadros = [], paginas = []; let ox = 0; for (const p of ps) { const w = p.w * A / p.h; g.drawImage(p.el, ox * k, 0, w * k, A * k); paginas.push({ i: p.i, x: ox / L, w: w / L }); for (const q of this.livro.tipo === 'hq' ? this.quadrosEm(p.i, p) : []) quadros.push({ x: (ox + q.x * w) / L, y: q.y, w: q.w * w / L, h: q.h }); ox += w; }
    const r = area.getBoundingClientRect(), o = this.palco.getBoundingClientRect(), l = Math.max(r.left, o.left), t = Math.max(r.top, o.top), vista = this.z > 1.05 || (this.zr || 1) > 1.05 ? { x: (l - r.left) / r.width, y: (t - r.top) / r.height, w: (Math.min(r.right, o.right) - l) / r.width, h: (Math.min(r.bottom, o.bottom) - t) / r.height } : null;
    const ponto = x == null ? null : { x: (x - r.left) / r.width, y: (y - r.top) / r.height }; return { c, quadros, paginas, vista, ponto };
  }
  // Retrato do que está na tela, para a página poder sair voando.
  quadroVazio(fundo) { const c = document.createElement('canvas'), k = Math.min(2, devicePixelRatio), W = this.palco.clientWidth, H = this.palco.clientHeight; c.width = W * k; c.height = H * k; c.className = 'retrato'; const x = c.getContext('2d'); x.scale(k, k); if (fundo) { x.fillStyle = '#0E1213'; x.fillRect(0, 0, W, H); } return { c, x }; }
  foto() { const { c, x } = this.quadroVazio(!this.folhaSolta), o = this.palco.getBoundingClientRect(); for (const e of this.atuais) { const r = e.getBoundingClientRect(); try { x.drawImage(e, r.left - o.left, r.top - o.top, r.width, r.height); } catch {} } return c; }
  fotoVizinha(s) {
    const n = s > 0 ? this.i + (this.n || 1) : this.i - 1, p = !this.podeDupla() && n >= 0 && n < this.total && this.cache.get(n)?.pronta; if (!p) return null;
    const { c, x } = this.quadroVazio(true), W = this.palco.clientWidth, H = this.palco.clientHeight, k = Math.min(W / p.w, H / p.h), w = prefs.esticar ? W : p.w * k, h = prefs.esticar ? H : p.h * k; x.drawImage(p.el, (W - w) / 2, (H - h) / 2, w, h); return c;
  }
  area() { const o = this.palco.getBoundingClientRect(), rs = this.atuais.map(e => e.getBoundingClientRect()); if (!rs.length) return { left: 0, top: 0, width: o.width, height: o.height }; const l = Math.min(...rs.map(r => r.left)), t = Math.min(...rs.map(r => r.top)); return { left: l - o.left, top: t - o.top, width: Math.max(...rs.map(r => r.right)) - l, height: Math.max(...rs.map(r => r.bottom)) - t }; }

  montar() {
    this.zr = 1;
    this.vigia?.disconnect(); this.tela?.remove(); this.tela = document.createElement('div');
    this.tela.className = this.modo === 'rolagem' ? 'rolagem' : 'tela';
    this.palco.classList.toggle('livre', this.modo === 'rolagem');
    this.palco.append(this.tela); this.atuais = [];
    if (this.modo !== 'rolagem') return;
    this.casas = Array.from({ length: this.total }, (_, i) => { const d = document.createElement('div'); d.className = 'casa'; d.dataset.i = i; return d; });
    this.tela.append(...this.casas);
    this.vigia = new IntersectionObserver(es => es.forEach(async e => {
      const d = e.target, i = +d.dataset.i;
      d.perto = e.isIntersecting;
      if (!d.perto) { if (d.firstChild) { d.replaceChildren(); this.soltar(i); } return; }
      try { const p = await this.pegar(i); if (d.perto && d.isConnected) { d.style.aspectRatio = p.w + '/' + p.h; d.replaceChildren(p.el); } }
      catch { d.textContent = 'Não consegui mostrar esta página.'; }
    }), { root: this.tela, rootMargin: '120% 0px' });
    this.casas.forEach(d => this.vigia.observe(d));
    let q;
    this.tela.onscroll = () => { this.fecharBalao(); clearTimeout(this.busca); this.busca = setTimeout(async () => { if (this.livro.tipo !== 'hq' || !prefs.tocarBalao) return; const p = await this.pegar(this.i).catch(() => null); if (p && !this.morto) this.buscar(p); }, 350); q ??= requestAnimationFrame(() => { q = null; if (this.morto) return;
      const meio = this.tela.scrollTop + this.tela.clientHeight / 2;
      let a = 0, b = this.total - 1; while (a < b) { const m = (a + b + 1) >> 1; this.casas[m].offsetTop <= meio ? a = m : b = m - 1; }
      if (this.tela.scrollTop + this.tela.clientHeight >= this.tela.scrollHeight - 4) a = this.total - 1;
      if (a !== this.i) { this.i = a; this.ao.mudou(this.estado()); }
    }); };
  }
  pegar(i) {
    if (!this.cache.has(i)) {
      const p = this.fonte.pagina(i, Math.min(2600, Math.max(900, this.palco.clientWidth * Math.min(3, devicePixelRatio) * 1.4)));
      p.then(x => { p.pronta = x; x.i = i; x.el.dataset.p = i; }, () => {}); this.cache.set(i, p); p.catch(() => this.cache.delete(i));
    }
    return this.cache.get(i);
  }
  soltar(i) { const p = this.cache.get(i); if (p) { this.cache.delete(i); p.then(x => x.fechar(), () => {}); } }
  podeDupla() { return this.modo === 'pagina' && prefs.dupla && this.palco.clientWidth >= 860 && this.palco.clientWidth > this.palco.clientHeight * 1.15; }

  async mostrar(i, q = 0, virar = 0) {
    if (this.morto) return;
    const vez = ++this.vez; i = Math.min(Math.max(0, i), this.total - 1);
    const espera = setTimeout(() => this.palco.classList.add('carregando'), 250);
    try {
      const a = await this.pegar(i); let b = null;
      if (this.podeDupla() && i > 0 && i + 1 < this.total && a.h > a.w) { const n = await this.pegar(i + 1).catch(() => null); if (n && n.h > n.w) b = n; }
      if (vez !== this.vez) return; const velha = virar && this.z === 1 && this.atuais.length ? this.vira.antes() : null;
      this.fecharBalao(); this.b = -1; this.pags = b ? [a, b] : [a];
      this.i = i; this.n = b ? 2 : 1; this.z = 1; this.x = this.y = this.ox = this.oy = 0;
      const lista = b ? (this.livro.manga ? [b, a] : [a, b]) : [a];
      this.w = 0; this.h = a.h;
      for (const p of lista) { p.el.style.height = a.h + 'px'; p.el.style.width = p.w * a.h / p.h + 'px'; this.w += p.w * a.h / p.h; }
      const nova = this.atuais[0] !== lista[0].el || this.atuais.length !== lista.length;
      if (nova) { this.tela.replaceChildren(...lista.map(p => p.el)); this.atuais = lista.map(p => p.el); }
      this.lado?.remove(); this.lado = null; this.tela.classList.remove('solta');
      this.tela.style.width = this.w + 'px'; this.tela.style.height = this.h + 'px';
      const qs = this.modo === 'quadros' ? this.quadrosEm(i, a) : [];
      this.q = q < 0 ? Math.max(0, qs.length - 1) : Math.min(q, Math.max(0, qs.length - 1));
      this.pintar(!nova && !velha); this.vira.parar(); if (velha) this.vira.virar(velha, virar, !!this.livro.manga); if (virar) som('pagina'); this.ao.mudou(this.estado());
      // Procura os balões logo depois de mostrar a página, sem atrasar a virada.
      if (this.livro.tipo === 'hq' && (prefs.tocarBalao || this.modo === 'baloes')) { clearTimeout(this.busca); this.busca = setTimeout(() => this.adiantar(vez), 380); }
      for (const k of this.cache.keys()) if (k < i - 2 || k > i + 3) this.soltar(k);
      for (const k of [i + this.n, i + this.n + (this.podeDupla() ? 1 : 0), i - 1]) if (k >= 0 && k < this.total) this.pegar(k).catch(() => {});
    } catch (e) { if (vez === this.vez) { this.i = i; this.ao.mudou(this.estado()); this.ao.erro('Não consegui mostrar esta página.'); } }
    finally { clearTimeout(espera); if (vez === this.vez) this.palco.classList.remove('carregando'); }
  }
  // A capa aparece sempre inteira.
  quadrosEm(i, p) { if (!this.quadros.has(i)) this.quadros.set(i, i === 0 && this.total > 1 ? [] : quadrosDe(p, this.livro.manga)); return this.quadros.get(i); }

  // Devolve os balões da página, ou null enquanto ainda procura.
  baloesEm(p) { const b = this.baloes.get(p.i); if (Array.isArray(b)) return b; this.buscar(p); return null; }
  buscar(p) {
    const ja = this.baloes.get(p.i); if (ja) return Promise.resolve(ja);
    const mapa = this.baloes; let b, lista = null;
    b = new Promise(ok => {
      const poe = bs => {
        if (!lista) { lista = bs; if (mapa.get(p.i) === b) mapa.set(p.i, bs); return ok(bs); }
        // Chegaram as falas difíceis: entram na mesma lista, sem perder a que está aberta.
        const aberta = this.balao && this.falas()[this.b]?.b; lista.splice(0, lista.length, ...bs.map(n => lista.find(v => Math.abs(v.x - n.x) + Math.abs(v.y - n.y) + Math.abs(v.w - n.w) < 0.004) || n), ...lista.filter(v => v.dedo && !balaoEm(bs, v.x + v.w / 2, v.y + v.h / 2, 0.001, 0.001)));
        if (aberta) { const k = this.falas().findIndex(f => f.b === aberta); if (k >= 0) this.b = k; }
      };
      buscarBaloes(p, this.livro.manga, poe).then(poe, () => { if (lista) return; this.pags?.includes(p) ? mapa.set(p.i, []) : mapa.delete(p.i); ok([]); });
    });
    mapa.set(p.i, b); return b;
  }
  // Primeiro a página que está na tela, depois a seguinte.
  async adiantar(vez) {
    for (const p of this.pags) { await this.buscar(p); if (vez !== this.vez || this.morto) return; }
    if (this.i + this.n < this.total) { const p = await this.pegar(this.i + this.n).catch(() => null); if (p && vez === this.vez && !this.morto) this.buscar(p); }
  }
  // Se ainda está procurando, espera e depois segue.
  esperar(ps, segue) {
    const vez = this.vez, roda = setTimeout(() => this.palco.classList.add('carregando'), 200);
    Promise.all(ps.map(p => this.buscar(p))).then(() => { clearTimeout(roda); this.palco.classList.remove('carregando'); if (vez === this.vez && !this.morto) segue(); });
  }
  // Todos os balões à vista, na ordem de leitura.
  falas() { return (this.pags || []).flatMap(p => (this.baloesEm(p) || []).map(b => ({ p, b }))); }
  mostrarBalao(k) {
    const f = this.falas()[k]; if (!f) return false;
    this.b = k; this.ampliar(f.p, f.b); return true;
  }
  ampliar(p, b) {
    this.fecharBalao(true);
    const W = this.palco.clientWidth, H = this.palco.clientHeight, c = this.palco.getBoundingClientRect(), r = p.el.getBoundingClientRect();
    const lw = (b.w + 4 * b.mx) * r.width, lh = (b.h + 4 * b.my) * r.width * p.h / p.w;
    // A letra do balão chega a uns 19 px na tela, sem passar da largura dela.
    const k = Math.max(1.05, Math.min(W * 0.94 / lw, H * 0.7 / lh, Math.min(5, Math.max(1.7, 19 / (b.letra * r.width * p.h / p.w)))));
    const { c: tela, x, y } = recortar(p, b, Math.min(2000, lw * k * Math.min(3, devicePixelRatio)));
    const w = lw * k, h = lh * k, cx = r.left - c.left + x * r.width + lw / 2, cy = r.top - c.top + (y + (b.h + 4 * b.my) / 2) * r.height;
    const px = Math.min(W - w / 2 - 6, Math.max(w / 2 + 6, cx)), py = Math.min(H - h / 2 - 6, Math.max(h / 2 + 6, cy));
    tela.className = 'balao'; tela.style.cssText = `width:${w}px;height:${h}px;left:${px - w / 2}px;top:${py - h / 2}px`;
    this.veu ||= Object.assign(document.createElement('div'), { className: 'veu' });
    if (!this.veu.isConnected) this.palco.append(this.veu);
    this.palco.append(tela); this.balao = tela;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) tela.animate([{ transform: `translate(${cx - px}px,${cy - py}px) scale(${1 / k})` }, { transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.9,.3,1.15)' });
  }
  fecharBalao(trocando) { this.balao?.remove(); this.balao = null; if (!trocando) this.veu?.remove(); }
  // Tocou num balão? Então ele cresce. Devolve se o toque foi usado.
  tocouBalao(e) {
    if (this.balao) { this.fecharBalao(); return true; }
    if (this.livro.tipo !== 'hq' || !prefs.tocarBalao) return false;
    for (const el of this.tela.querySelectorAll('[data-p]')) {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      if (x < 0 || y < 0 || x > 1 || y > 1) continue;
      const i = +el.dataset.p, p = this.pags?.find(q => q.i === i) || { el, i, w: el.naturalWidth || el.width, h: el.naturalHeight || el.height };
      const bs = this.baloesEm(p); if (!bs) { this.esperar([p], () => this.modo === 'rolagem' ? this.tocouBalao(e) || this.ao.meio() : this.tocou(e)); return true; }
      let b = balaoEm(bs, x, y, 12 / r.width, 12 / r.height);
      if (!b) { b = balaoNoDedo(p, x, y, bs); if (!b) return false; b.dedo = true; const k = bs.findIndex(o => o.y > b.y + b.h || (o.x > b.x + b.w && o.y + o.h > b.y)); bs.splice(k < 0 ? bs.length : k, 0, b); } // entra na ordem para o próximo toque
      if (this.modo !== 'rolagem') this.b = this.falas().findIndex(f => f.b === b);
      this.ampliar(p, b); return true;
    }
    return false;
  }

  pintar(animar = true) {
    this.fecharBalao();
    const W = this.palco.clientWidth, H = this.palco.clientHeight, qd = this.modo === 'quadros' && this.quadros.get(this.i)?.[this.q];
    const r = qd ? { x: qd.x * this.w, y: qd.y * this.h, w: qd.w * this.w, h: qd.h * this.h } : { x: 0, y: 0, w: this.w, h: this.h };
    const folga = qd ? 0.96 : 1, s = Math.min(W / r.w, H / r.h) * folga * this.z, estica = prefs.esticar && !qd && this.modo !== 'rolagem', sx = estica ? W / r.w * this.z : s, sy = estica ? H / r.h * this.z : s;
    const lx = Math.max(0, (r.w * sx - W) / 2), ly = Math.max(0, (r.h * sy - H) / 2);
    this.x = Math.min(lx, Math.max(-lx, this.x)); this.y = Math.min(ly, Math.max(-ly, this.y));
    this.tela.classList.toggle('suave', animar);
    const m = 4 / s; // um respiro em volta do quadro
    this.tela.style.clipPath = qd ? `inset(${r.y - m}px ${this.w - r.x - r.w - m}px ${this.h - r.y - r.h - m}px ${r.x - m}px)` : 'inset(0)';
    this.tela.style.transform = `translate3d(${W / 2 - (r.x + r.w / 2) * sx + this.x + this.ox}px,${H / 2 - (r.y + r.h / 2) * sy + this.y + this.oy}px,0) scale(${sx === sy ? s : sx + ',' + sy})`;
  }
  zoom(z, cx, cy, animar = false) {
    const c = this.palco.getBoundingClientRect(), px = (cx ?? c.left + c.width / 2) - c.left - c.width / 2, py = (cy ?? c.top + c.height / 2) - c.top - c.height / 2;
    z = Math.min(6, Math.max(1, z)); const k = z / this.z;
    this.x = px - (px - this.x) * k; this.y = py - (py - this.y) * k; this.z = z; this.pintar(animar);
  }

  // A página acompanha o dedo, com a vizinha chegando ao lado.
  arrastar(dx, dy) {
    const g = this.gesto; g.eixo ||= Math.hypot(dx, dy) < 8 ? '' : Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    if (g.eixo === 'y' && prefs.relogio && dy > 0) { this.oy = Math.min(110, dy * 0.55); this.ao.hora?.(this.oy / 70); return this.pintar(false); }
    if (g.eixo !== 'x' || this.modo !== 'pagina') return;
    const W = this.palco.clientWidth, H = this.palco.clientHeight, passo = (dx < 0) !== !!this.livro.manga ? 1 : -1, n = passo > 0 ? this.i + (this.n || 1) : this.i - 1;
    if (this.vira.tipo !== 'deslizar') { // só no "deslizar" a vizinha chega ao lado; na "folha" o dedo puxa o papel
      if (n >= 0 && n < this.total && !this.balao) { if (this.vira.puxando && this.passoFolha !== passo) this.vira.parar(); this.passoFolha = passo; this.vira.puxar(dx, passo, !!this.livro.manga); } return;
    }
    this.ox = n < 0 || n >= this.total ? dx * 0.25 : dx; this.pintar(false);
    const p = !this.podeDupla() && this.cache.get(n)?.pronta;
    if (this.lado && this.lado.n !== n) { this.lado.remove(); this.lado = null; }
    if (p && !this.lado) { this.lado = document.createElement('div'); this.lado.className = 'vizinha'; this.lado.n = n; p.el.style.width = p.w + 'px'; p.el.style.height = p.h + 'px'; this.lado.append(p.el); this.palco.append(this.lado); }
    if (this.lado) { const s = Math.min(W / p.w, H / p.h), sx = prefs.esticar ? W / p.w : s, sy = prefs.esticar ? H / p.h : s; this.lado.pos = o => { this.lado.style.transform = `translate3d(${(W - p.w * sx) / 2 + o + (dx < 0 ? W : -W)}px,${(H - p.h * sy) / 2}px,0) scale(${sx},${sy})`; }; this.lado.pos(this.ox); }
  }
  // Solta a página: volta para o lugar ou termina de virar.
  largar(passo = 0) {
    this.oy = 0; this.ao.hora?.(0);
    if (this.vira.puxando) { const p = this.passoFolha, vai = passo === p; if (vai) som('pagina'); const vez = this.vez;
      return this.vira.soltar(vai).then(ok => { if (!ok || this.morto) return; if (!vai || vez !== this.vez) return this.vira.parar(); return this.mostrar(p > 0 ? this.i + (this.n || 1) : this.i - 1, p > 0 ? 0 : -1); }); }
    const n = passo > 0 ? this.i + (this.n || 1) : this.i - 1, vira = passo && this.ox && n >= 0 && n < this.total;
    if (passo && !vira) { this.ox = 0; this.pintar(); return passo > 0 ? this.proxima() : this.anterior(); }
    if (!this.ox && !passo) return this.z === 1 && this.tela.style.transform && this.modo !== 'rolagem' && this.pintar();
    this.ox = vira ? Math.sign(this.ox) * this.palco.clientWidth : 0; this.pintar(false); this.tela.classList.add('solta');
    this.lado?.classList.add('suave'); this.lado?.pos(this.ox);
    this.assentar = () => { clearTimeout(this.virando); this.virando = this.assentar = null; if (this.morto) return; if (vira) { som('pagina'); this.mostrar(n, passo > 0 ? 0 : -1); } else { this.lado?.remove(); this.lado = null; this.tela.classList.remove('solta'); } };
    this.virando = setTimeout(this.assentar, 200);
  }

  alargar(z, x, y) {
    z = Math.max(1, Math.min(4, z)); const t = this.tela, k = z / this.zr, fx = (t.scrollLeft + x) * k - x, fy = (t.scrollTop + y) * k - y;
    this.zr = z; t.style.setProperty('--z', z); t.classList.toggle('grande', z > 1); t.scrollLeft = fx; t.scrollTop = fy;
  }
  desce(e) {
    if (this.modo === 'rolagem' || e.button > 0) return;
    this.assentar?.();
    this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.palco.setPointerCapture(e.pointerId);
    const d = [...this.dedos.values()];
    if (d.length === 1) this.gesto = { x: e.clientX, y: e.clientY, x0: this.x, y0: this.y, t: performance.now() };
    else if (d.length === 2) this.gesto = { pinca: Math.hypot(d[0].x - d[1].x, d[0].y - d[1].y), z: this.z };
  }
  move(e) {
    if (!this.dedos.has(e.pointerId) || !this.gesto) return;
    this.dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = [...this.dedos.values()], g = this.gesto;
    if (g.pinca && d.length > 1) this.zoom(g.z * Math.hypot(d[0].x - d[1].x, d[0].y - d[1].y) / g.pinca, (d[0].x + d[1].x) / 2, (d[0].y + d[1].y) / 2);
    else if (!g.pinca && this.z > 1) { this.x = g.x0 + e.clientX - g.x; this.y = g.y0 + e.clientY - g.y; this.pintar(false); }
    else if (!g.pinca && !this.balao) this.arrastar(e.clientX - g.x, e.clientY - g.y);
  }
  sobe(e) {
    if (!this.dedos.delete(e.pointerId)) return;
    const g = this.gesto; if (this.dedos.size) return; this.gesto = null;
    if (!g || g.pinca) return this.ox || this.oy || this.vira.puxando ? this.largar() : undefined;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (Math.hypot(dx, dy) < 10) { if (performance.now() - g.t < 600) this.tocou(e); return; }
    if (this.z > 1) return;
    const passo = (dx < 0) !== !!this.livro.manga ? 1 : -1;
    if (g.eixo !== 'y' && Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > (performance.now() - g.t < 260 ? 24 : 60)) { this.ao.limpar?.(); return this.ox || this.vira.puxando ? this.largar(passo) : passo > 0 ? this.proxima() : this.anterior(); }
    this.largar();
  }
  tocou(e) {
    const c = this.palco.getBoundingClientRect(), f = (e.clientX - c.left) / c.width;
    if (this.balao && this.modo !== 'rolagem' && (f < 0.25 || f > 0.75)) return (f > 0.75) !== !!this.livro.manga ? this.proxima() : this.anterior();
    // A beirada sempre vira a página, mesmo que haja um balão embaixo do dedo.
    if ((this.balao || !prefs.bordas || (f > 0.12 && f < 0.88)) && this.tocouBalao(e)) return this.ao.limpar?.();
    if (prefs.bordas && this.z === 1 && (f < 0.3 || f > 0.7)) return this.ao.limpar?.(), (f > 0.7) !== !!this.livro.manga ? this.proxima() : this.anterior();
    if (this.duplo) { clearTimeout(this.duplo); this.duplo = null; return this.zoom(this.z > 1 ? 1 : 2.4, e.clientX, e.clientY, true); }
    this.duplo = setTimeout(() => { this.duplo = null; this.ao.meio(); }, 260);
  }

  estado() {
    const f = this.total > 1 ? Math.min(1, (this.i + (this.n || 1) - 1) / (this.total - 1)) : 1;
    return { fracao: f, pos: { pag: this.i }, rotulo: `${this.i + 1}${this.n === 2 && this.modo !== 'rolagem' ? '–' + (this.i + 2) : ''} de ${this.total}`, detalhe: '' };
  }
  async ir(pos) { return this.irPagina(pos?.pag || 0); }
  async irPagina(p) {
    if (this.modo !== 'rolagem') return this.mostrar(p);
    this.n = 1; this.i = Math.min(Math.max(0, p), this.total - 1); this.tela.scrollTop = this.casas[this.i].offsetTop; this.ao.mudou(this.estado());
  }
  irFracao(f) { return this.irPagina(Math.round(f * (this.total - 1))); }
  proxima() {
    if (this.modo === 'baloes' && this.pags?.some(p => !this.baloesEm(p))) return this.esperar(this.pags, () => this.proxima());
    if ((this.balao || this.modo === 'baloes') && this.modo !== 'rolagem' && this.mostrarBalao(this.b + 1)) return;
    if (this.modo === 'rolagem') { if (this.tela.scrollTop + this.tela.clientHeight >= this.tela.scrollHeight - 4) return this.ao.fim(); return this.tela.scrollBy({ top: this.tela.clientHeight * 0.85, behavior: 'smooth' }); }
    if (this.modo === 'quadros' && this.q < (this.quadros.get(this.i)?.length || 0) - 1) { this.q++; this.z = 1; this.x = this.y = 0; return this.pintar(); }
    const n = this.i + (this.n || 1); return n >= this.total ? this.ao.fim() : this.mostrar(n, 0, 1);
  }
  async anterior() {
    if (this.modo !== 'rolagem' && (this.balao || (this.modo === 'baloes' && this.b >= 0))) { if (this.b > 0) return this.mostrarBalao(this.b - 1); this.b = -1; return this.fecharBalao(); }
    if (this.modo === 'rolagem') return this.tela.scrollBy({ top: -this.tela.clientHeight * 0.85, behavior: 'smooth' });
    if (this.modo === 'quadros' && this.q > 0) { this.q--; this.z = 1; this.x = this.y = 0; return this.pintar(); }
    if (this.i === 0) return;
    let n = this.i - 1;
    if (this.podeDupla() && n > 1) { const [a, b] = await Promise.all([this.pegar(n - 1), this.pegar(n)]).catch(() => []) || []; if (a && b && a.h > a.w && b.h > b.w) n--; }
    return this.mostrar(n, -1, -1);
  }
  mudarModo() { const i = this.i; this.vez++; this.fecharBalao(); this.quadros.clear(); this.baloes.clear(); [...this.cache.keys()].forEach(k => this.soltar(k)); this.montar(); this.q = 0; return this.irPagina(i); }
  destruir() { this.morto = true; this.vira.parar(); clearTimeout(this.virando); this.lado?.remove(); this.tela.onscroll = null; this.vez++; clearTimeout(this.duplo); clearTimeout(this.busca); this.fecharBalao(); this.corte.abort(); this.ro.disconnect(); this.vigia?.disconnect(); this.tela.remove(); this.palco.classList.remove('livre', 'carregando'); [...this.cache.keys()].forEach(k => this.soltar(k)); }
}
