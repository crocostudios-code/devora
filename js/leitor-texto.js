// Leitor de livros: texto paginado que se ajusta ao tamanho da tela e da letra.
// A posição é guardada por caractere, então mudar a letra ou virar o celular não perde o lugar.
import { prefs } from './db.js';
import { Virada } from './virada.js';
import { som } from './sons.js';

export const semAcento = s => s.replace(/[\u00c0-\u024f]/g, c => c.normalize('NFD')[0]).toLowerCase();
export function nosDeTexto(raiz) {
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT), nos = []; let pos = 0, n;
  while ((n = w.nextNode())) if (/\S/.test(n.data)) { nos.push({ n, ini: pos }); pos += n.data.length; }
  return nos;
}

export class LeitorTexto {
  constructor(palco, doc, ao, nome) {
    this.nome = nome;
    Object.assign(this, { palco, doc, ao, cap: 0, pag: 0, paginas: 1, car: 0, vez: 0 });
    this.folha = document.createElement('div'); this.folha.className = 'folha';
    this.fluxo = document.createElement('div'); this.fluxo.className = 'fluxo';
    this.fluxo.lang = doc.idioma;
    this.folha.append(this.fluxo);
    // O livro de verdade: papel com lombada, título em cima e número embaixo, como numa página impressa.
    const novo = c => { const d = document.createElement('div'); d.className = c; return d; };
    this.livro = novo('livro-aberto'); this.papel = novo('papel'); this.cabeca = novo('cabeca'); this.pe = novo('pe'); this.cabeca.setAttribute('aria-hidden', 'true'); this.pe.setAttribute('aria-hidden', 'true');
    this.papel.append(this.cabeca, this.pe); this.livro.append(this.papel, this.folha); palco.append(this.livro);
    this.vira = new Virada(palco, { foto: () => this.livro.cloneNode(true), vizinha: s => this.fotoVizinha(s), area: () => { const r = this.papel.getBoundingClientRect(), o = palco.getBoundingClientRect(); return { left: r.left - o.left, top: r.top - o.top, width: r.width, height: r.height }; } });
    this.somas = [0]; doc.pesos.forEach(p => this.somas.push(this.somas.at(-1) + Math.max(1, p)));
    this.corte = new AbortController();
    const on = (t, f) => palco.addEventListener(t, f, { signal: this.corte.signal });
    on('click', e => this.clique(e));
    on('pointerdown', e => { this.toque = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; });
    on('pointermove', e => { // puxar para baixo mostra a hora
      const t = this.toque; if (!t) return; const dx = e.clientX - t.x, dy = e.clientY - t.y;
      if (!t.lado && prefs.relogio && e.pointerType !== 'mouse' && !this.selecao() && (t.puxa || (dy > 12 && dy > Math.abs(dx) * 1.5))) { t.puxa = true; const o = Math.max(0, Math.min(110, dy * 0.55)); this.folha.style.translate = `0 ${o}px`; this.ao.hora?.(o / 70); return; }
      // A folha acompanha o dedo.
      if (e.pointerType === 'mouse' || this.selecao()) return; if (!t.lado && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.3) t.lado = true;
      if (t.lado) { this.passo1 = dx < 0 ? 1 : -1; this.vira.puxar(dx, this.passo1); }
    });
    // Dois dedos aumentam ou diminuem a letra, um tamanho por vez.
    let pinca = null; const vao = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), letras = [16, 20, 24, 30, 38];
    on('touchstart', e => { if (e.touches.length !== 2) return; pinca = { d: vao(e.touches), n: prefs.tamanho }; solta(); this.toque = null; if (this.vira.puxando) this.vira.soltar(false).then(() => this.vira.parar()); });
    on('touchmove', e => { if (!pinca || e.touches.length !== 2) return; this.ignorar = performance.now(); const quer = pinca.n * vao(e.touches) / pinca.d, n = letras.reduce((a, b) => Math.abs(b - quer) < Math.abs(a - quer) ? b : a); if (n !== prefs.tamanho) this.ao.letra?.(n); });
    on('touchend', () => { if (pinca) this.ignorar = performance.now(); pinca = null; });
    const solta = () => { if (this.folha.style.translate) { this.folha.style.translate = ''; this.ignorar = performance.now(); this.ao.hora?.(0); } };
    on('pointercancel', () => { solta(); this.toque = null; if (this.vira.puxando) this.vira.soltar(false).then(() => this.vira.parar()); });
    on('pointerup', e => {
      solta();
      const t = this.toque; this.toque = null; if (!t) return;
      const dx = e.clientX - t.x, dy = e.clientY - t.y;
      if (this.vira.puxando) { this.ignorar = performance.now(); const s = this.passo1, vai = Math.abs(dx) > 45 && (dx < 0) === s > 0, vez = this.vez, pag = this.pag; if (vai) { this.ao.limpar?.(); som('pagina'); }
        return void this.vira.soltar(vai).then(async ok => { if (!ok || this.morto) return; if (vai && vez === this.vez && pag === this.pag) {
          const n = this.pag + s, outro = n < 0 || n >= this.paginas; if (outro && !await this.carregar(this.cap + s)) return this.vira.parar(); this.mostrar(!outro ? n : s > 0 ? 0 : this.paginas - 1); }
        this.vira.parar(); }); }
      if (this.selecao()) return;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) { this.ignorar = performance.now(); this.ao.limpar?.(); dx < 0 ? this.proxima() : this.anterior(); }
    });
    let roda = 0;
    on('wheel', e => { if (e.ctrlKey || performance.now() - roda < 350 || Math.abs(e.deltaY) < 8) return; roda = performance.now(); e.deltaY > 0 ? this.proxima() : this.anterior(); });
    let larg = 0, alt = 0, espera;
    this.ro = new ResizeObserver(() => {
      if (palco.clientWidth === larg && palco.clientHeight === alt) return;
      larg = palco.clientWidth; alt = palco.clientHeight;
      clearTimeout(espera); espera = setTimeout(() => this.fluxo.firstChild && this.arrumar(), 60);
    });
    this.ro.observe(palco);
    // O navegador às vezes rola a folha sozinho (Tab, busca, seleção); a posição é só nossa.
    this.folha.addEventListener('scroll', () => { this.folha.scrollLeft = this.folha.scrollTop = 0; });
  }
  fotoVizinha(s) {
    const n = this.pag + s; if (n < 0 || n >= this.paginas) return this.ao_lado?.s === s && this.ao_lado.vez === this.vez ? this.ao_lado.el : null;
    const c = this.livro.cloneNode(true); c.querySelector('.fluxo').style.transform = `translate3d(${-n * this.passo}px,0,0)`; this.numerar(n, c.querySelector('.cabeca'), c.querySelector('.pe')); return c;
  }
  // Na beirada do capítulo, deixa pronta a página do capítulo vizinho para o dedo poder puxar.
  async prepararVizinho() {
    const s = this.pag >= this.paginas - 1 ? 1 : this.pag === 0 ? -1 : 0, cap = this.cap + s, vez = this.vez, pag = this.pag; if (!s || cap < 0 || cap >= this.doc.pesos.length || this.vira.tipo !== 'folha' || this.vira.caixa) return;
    const f = await this.doc.capitulo(cap).catch(() => null); if (!f || this.morto || vez !== this.vez || pag !== this.pag) return;
    const el = this.livro.cloneNode(true), fl = el.querySelector('.fluxo'), cab = el.querySelector('.cabeca'), pe = el.querySelector('.pe'); fl.replaceChildren(f); this.enfeitar(fl); fl.style.transform = 'none';
    el.style.visibility = 'hidden'; el.inert = true; this.palco.append(el); const total = this.contar(fl); el.remove(); el.style.visibility = '';
    const n = s > 0 ? 0 : total - 1; fl.style.transform = `translate3d(${-n * this.passo}px,0,0)`; this.numerar(n, cab, pe, total, cap); this.ao_lado = { s, vez, el };
  }
  contar(fluxo) { return Math.max(1, Math.ceil((fluxo.scrollWidth + this.vao - 4) / this.passo)); }
  numerar(pag, cab = this.cabeca, pe = this.pe, total = this.paginas, cap = this.cap) {
    const t = document.createElement('span'), a = document.createElement('span'); a.textContent = pag ? this.tituloCap(cap) : ''; t.textContent = this.nome || ''; cab.replaceChildren(...(this.duas ? [t, a] : [a]));
    const n = document.createElement('span'); n.textContent = this.duas ? `${pag * 2 + 1}` : `${pag + 1} de ${total}`; pe.replaceChildren(n); if (this.duas) { const m = document.createElement('span'); m.textContent = `${pag * 2 + 2}`; pe.append(m); }
  }
  selecao() { return String(getSelection()).trim().length > 0; }
  clique(e) {
    if (performance.now() - (this.ignorar || 0) < 400 || this.selecao()) return;
    const link = e.target.closest('a');
    if (link?.dataset.cap) return this.irCapitulo(+link.dataset.cap, link.dataset.alvo);
    if (link?.href) return;
    const r = this.palco.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
    if (!prefs.bordas || (x >= 0.3 && x <= 0.7)) return this.ao.meio(); this.ao.limpar?.();
    x < 0.3 ? this.anterior() : this.proxima();
  }

  async carregar(cap) {
    if (this.morto) return false;
    const vez = ++this.vez;
    const f = await this.doc.capitulo(cap);
    if (vez !== this.vez) return false;
    this.cap = cap; this.fluxo.replaceChildren(f);
    this.enfeitar(); this.nos = nosDeTexto(this.fluxo);
    // Mede só com a letra certa já carregada, senão a página abre no lugar errado por um instante.
    const nome = { literata: 'Literata', atkinson: 'Atkinson', dislexia: 'OpenDyslexic' }[prefs.fonte];
    await Promise.all(['', 'bold ', 'italic '].map(e => document.fonts.load(`${e}20px ${nome}`).catch(() => {}))); await document.fonts.ready;
    if (vez !== this.vez) return false;
    this.medir(); return true;
  }
  // Abertura de capítulo: título com respiro e a primeira letra grande.
  enfeitar(fluxo = this.fluxo) {
    const h = [...fluxo.children].slice(0, 4).find(e => /^H[1-4]$/.test(e.tagName)); if (!h) return; h.classList.add('abre');
    let p = h.nextElementSibling; while (p && (p.tagName !== 'P' || p.textContent.trim().length < 60) && !/^H/.test(p.tagName)) p = p.nextElementSibling;
    if (p?.tagName === 'P' && p.textContent.trim().length > 140 && /^\p{L}/u.test(p.textContent.trim()) && !p.querySelector('img') && !/c-[cd]|estrofe/.test(p.className)) p.classList.add('capitular');
  }
  medir() {
    const s = this.fluxo.style, larg = this.folha.clientWidth, alt = this.folha.clientHeight;
    const fontes = { literata: '"Literata", Georgia, serif', atkinson: '"Atkinson", system-ui, sans-serif', dislexia: '"OpenDyslexic", sans-serif' };
    const duas = this.duas = prefs.colunas && larg >= 860 && larg > alt * 1.05, vao = duas ? 112 : 48;
    this.livro.classList.toggle('duas', duas); this.livro.classList.toggle('sem-cabeca', !prefs.cabecalho); this.fluxo.classList.toggle('justo', prefs.justo && prefs.fonte !== 'dislexia' && (duas ? (larg - vao) / 2 : larg) > prefs.tamanho * 21);
    this.passo = larg + vao; this.vao = vao; this.ao_lado = null;
    s.fontSize = prefs.tamanho * (prefs.fonte === 'dislexia' ? 0.86 : 1) + 'px'; s.fontFamily = fontes[prefs.fonte]; s.lineHeight = prefs.espaco;
    s.columnGap = vao + 'px'; s.columnWidth = (duas ? (larg - vao) / 2 : larg) + 'px'; s.columnCount = duas ? 2 : 1;
    s.setProperty('--alt', alt + 'px');
    this.paginas = this.contar(this.fluxo);
  }
  arrumar() { if (this.morto) return; this.medir(); this.mostrar(this.paginaDoCar(this.car), true); }

  // Página onde está o caractere i de um nó de texto.
  paginaEm(no, i) {
    const r = document.createRange();
    for (let k = i; k < no.data.length; k++) {
      r.setStart(no, k); r.setEnd(no, k + 1);
      const q = r.getClientRects()[0];
      if (q && q.width) return Math.floor((q.left - this.fluxo.getBoundingClientRect().left + 1) / this.passo);
    }
    // Só espaços daqui até o fim do nó: vale a página do último caractere visível antes dele.
    const antes = no.data.slice(0, i).trimEnd().length - 1;
    return antes >= 0 && antes < i ? this.paginaEm(no, antes) : 0;
  }
  local(car) {
    let a = 0, b = this.nos.length - 1;
    while (a < b) { const m = (a + b + 1) >> 1; this.nos[m].ini <= car ? a = m : b = m - 1; }
    const x = this.nos[a]; return x && { no: x.n, i: Math.min(Math.max(0, car - x.ini), x.n.data.length - 1), k: a };
  }
  paginaDoCar(car) { const l = this.local(car); return l ? this.paginaEm(l.no, l.i) : 0; }
  primeiroCar(pag) {
    if (!this.nos.length || pag <= 0) return 0;
    const ult = this.nos.at(-1), fim = ult.ini + ult.n.data.length;
    let a = 0, b = fim;
    while (a < b) { const m = (a + b) >> 1; this.paginaDoCar(m) >= pag ? b = m : a = m + 1; }
    return Math.min(a, fim - 1);
  }

  mostrar(pag, manter = false) {
    this.pag = Math.min(Math.max(0, pag), this.paginas - 1);
    this.fluxo.style.transform = `translate3d(${-this.pag * this.passo}px,0,0)`;
    if (!manter) this.car = this.primeiroCar(this.pag);
    this.numerar(this.pag); this.ao.mudou(this.estado());
    clearTimeout(this.apronta); this.apronta = setTimeout(() => this.prepararVizinho(), 520);
  }
  fracao() {
    const t = this.somas.at(-1), dentro = this.pag / this.paginas;
    if (this.cap === this.doc.pesos.length - 1 && this.pag === this.paginas - 1) return 1;
    return (this.somas[this.cap] + (this.somas[this.cap + 1] - this.somas[this.cap]) * dentro) / t;
  }
  tituloCap(cap = this.cap) { return this.doc.sumario.filter(s => s.cap <= cap).at(-1)?.titulo || ''; }
  estado() {
    const f = this.fracao();
    return { fracao: f, pos: { cap: this.cap, car: this.car }, rotulo: `${Math.floor(f * 100)}%`, detalhe: this.tituloCap(), restam: this.paginas - 1 - this.pag };
  }
  async ir(pos) {
    const cap = Math.min(Math.max(0, pos?.cap || 0), this.doc.pesos.length - 1);
    if ((cap !== this.cap || !this.fluxo.firstChild) && !await this.carregar(cap)) return;
    this.car = pos?.car || 0; this.mostrar(this.paginaDoCar(this.car), true);
  }
  async irCapitulo(cap, id) {
    if (!await this.carregar(cap)) return;
    const alvo = id && this.fluxo.querySelector(`[data-id="${CSS.escape(id)}"]`);
    let pag = 0;
    if (alvo) pag = Math.floor((alvo.getBoundingClientRect().left - this.fluxo.getBoundingClientRect().left + 1) / this.passo);
    this.mostrar(pag);
  }
  async irFracao(f) {
    const alvo = f * this.somas.at(-1);
    let c = 0; while (c < this.doc.pesos.length - 1 && this.somas[c + 1] <= alvo) c++;
    if ((c !== this.cap || !this.fluxo.firstChild) && !await this.carregar(c)) return;
    this.mostrar(Math.min(this.paginas - 1, Math.floor((alvo - this.somas[c]) / (this.somas[c + 1] - this.somas[c]) * this.paginas)));
  }
  async proxima() {
    const fim = this.pag >= this.paginas - 1; if (fim && this.cap >= this.doc.pesos.length - 1) return this.ao.fim();
    const velha = this.vira.antes(); if (fim && !await this.carregar(this.cap + 1)) return;
    this.mostrar(fim ? 0 : this.pag + 1); som('pagina'); this.vira.virar(velha, 1);
  }
  async anterior() {
    const ini = this.pag <= 0; if (ini && this.cap <= 0) return;
    const velha = this.vira.antes(); if (ini && !await this.carregar(this.cap - 1)) return;
    this.mostrar(ini ? this.paginas - 1 : this.pag - 1); som('pagina'); this.vira.virar(velha, -1);
  }
  // Página do PDF que está à vista (modo texto).
  pagPdf() { const l = this.local(this.car); return +(l?.no.parentElement.closest('[data-pag]')?.dataset.pag || 0); }
  async irPagPdf(p) {
    if (!await this.carregar(Math.floor(p / this.doc.porPagina))) return;
    const e = [...this.fluxo.querySelectorAll('[data-pag]')].find(x => +x.dataset.pag >= p);
    this.mostrar(e ? Math.floor((e.getBoundingClientRect().left - this.fluxo.getBoundingClientRect().left + 1) / this.passo) : 0);
  }
  trecho() { const l = this.local(this.car); if (!l) return ''; return (l.no.data.slice(l.i) + ' ' + (this.nos[l.k + 1]?.n.data || '')).trim().replace(/\s+/g, ' ').slice(0, 90); }

  async buscar(q, sinal) {
    const alvo = semAcento(q), res = [];
    for (let c = 0; c < this.doc.pesos.length && res.length < 60; c++) {
      const f = await this.doc.capitulo(c); if (sinal.aborted) return res;
      const t = nosDeTexto(f).map(x => x.n.data).join(''), s = semAcento(t);
      for (let i = s.indexOf(alvo); i >= 0 && res.length < 60; i = s.indexOf(alvo, i + alvo.length))
        res.push({ cap: c, car: i, antes: t.slice(Math.max(0, i - 40), i), achado: t.slice(i, i + q.length), depois: t.slice(i + q.length, i + q.length + 60) });
    }
    return res;
  }
  destruir() { this.morto = true; this.vez++; this.corte.abort(); this.ro.disconnect(); clearTimeout(this.apronta); this.vira.parar(); this.livro.remove(); }
}
