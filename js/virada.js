// A página virando: folha de papel que acompanha o dedo, deslizar, esmaecer ou nada.
import { prefs } from './db.js';
export const viradas = [['folha', 'Folha'], ['deslizar', 'Deslizar'], ['esmaecer', 'Esmaecer'], ['nenhuma', 'Nenhuma']];
const calmo = matchMedia('(prefers-reduced-motion: reduce)');
const div = c => { const d = document.createElement('div'); d.className = c; if (c === 'virada') { d.setAttribute('aria-hidden', 'true'); d.inert = true; } return d; };

export class Virada {
  // foto(): cópia do que está na tela agora. vizinha(sentido): cópia da página ao lado, se já estiver pronta.
  // area(): retângulo do papel, para a dobra nascer na beirada certa.
  constructor(palco, { foto, vizinha, area }) { Object.assign(this, { palco, foto, vizinha, area }); }
  get tipo() { return calmo.matches ? 'nenhuma' : prefs.virada; }
  // Chame antes de trocar a página; depois de trocar, passe o resultado para virar().
  antes() { this.parar(); return this.tipo === 'nenhuma' || !this.palco.clientWidth ? null : this.foto(); }
  async virar(velha, sentido, espelho = false) {
    if (!velha) return; this.parar(); const W = this.palco.clientWidth, t = this.tipo, caixa = this.caixa = div('virada');
    if (t === 'folha') { this.montar(sentido, espelho, sentido > 0 ? null : velha, sentido > 0 ? velha : this.foto()); this.pinta(sentido > 0 ? 0 : 1); return this.andar(sentido > 0 ? 1 : 0, 460); }
    this.palco.append(caixa); const o = { duration: t === 'esmaecer' ? 280 : 260, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'both' };
    if (t === 'esmaecer') { caixa.append(velha); await caixa.animate([{ opacity: 1 }, { opacity: 0 }], o).finished.catch(() => {}); }
    else { const nova = this.foto(), d = (sentido > 0) !== espelho ? 1 : -1; caixa.append(velha, nova);
      velha.animate([{ transform: 'none' }, { transform: `translateX(${-d * W}px)` }], o); await nova.animate([{ transform: `translateX(${d * W}px)` }, { transform: 'none' }], o).finished.catch(() => {}); }
    if (this.caixa === caixa) this.parar();
  }
  montar(sentido, espelho, base, folha) {
    this.caixa?.remove(); const c = this.caixa = div('virada'); this.f = { sentido, espelho, folha, s1: div('sombra-dobra'), s2: div('sombra-ponta'), verso: div('verso'), r: this.area() };
    if (base) c.append(base); c.append(this.f.s1, folha, this.f.s2, this.f.verso); this.palco.append(c);
  }
  // t = 0: página deitada; t = 1: já virou. A dobra anda da direita para a esquerda, um pouco inclinada.
  pinta(t) {
    const { r, espelho, folha, s1, s2, verso } = this.f, W = r.width, H = this.palco.clientHeight, d = Math.sin(Math.PI * t) * 16; this.f.t = t;
    const X = x => (espelho ? r.left + W - x : r.left + x) + 'px', f = W * (1 - t), e = W - 2 * W * t, y0 = r.top + 'px', y1 = r.top + r.height + 'px';
    folha.style.clipPath = t <= 0 ? 'none' : `polygon(${X(-9)} 0,${X(f + d)} 0,${X(f - d)} ${H}px,${X(-9)} ${H}px)`;
    verso.style.clipPath = `polygon(${X(e + 2 * d)} ${y0},${X(f + d)} ${y0},${X(f - d)} ${y1},${X(e - 2 * d)} ${y1})`;
    verso.style.setProperty('--e', X(espelho ? f : e)); verso.style.setProperty('--f', X(espelho ? e : f)); verso.classList.toggle('esp', espelho);
    const forca = Math.sin(Math.PI * Math.min(1, t * 1.02)), g = espelho ? -1 : 1, k = Math.atan(2 * d / H) * g;
    for (const [s, x, a] of [[s1, f, 0], [s2, e, 1]]) { s.style.cssText = `left:${X(x)};top:${y0};height:${r.height}px;opacity:${Math.max(0, forca)};transform:scaleX(${(a ? -1 : 1) * g}) skewX(${-(a ? -2 : 1) * k}rad)`; }
  }
  andar(ate, ms) {
    const c = this.caixa, de = this.f.t, dur = Math.max(120, ms * Math.abs(ate - de)); let ini;
    return new Promise(fim => { const q = agora => { if (this.caixa !== c) return fim(false); ini ??= agora; const p = Math.min(1, (agora - ini) / dur), s = p < .5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
      this.pinta(de + (ate - de) * s); if (p < 1) requestAnimationFrame(q); else { if (!this.f.presa) this.parar(); fim(true); } }; requestAnimationFrame(q); });
  }
  // O dedo puxa a folha. Devolve false se não dá para acompanhar (aí a virada acontece ao soltar).
  puxar(dx, sentido, espelho = false) {
    if (this.tipo !== 'folha') return false; const W = this.area().width;
    if (!this.f || this.f.sentido !== sentido || !this.f.presa) { this.parar(); const v = this.vizinha(sentido); if (!v) return false; sentido > 0 ? this.montar(sentido, espelho, v, this.foto()) : this.montar(sentido, espelho, this.foto(), v); this.f.presa = true; }
    const t = Math.min(.98, Math.abs(dx) / W * .8 + .01); this.pinta(sentido > 0 ? t : 1 - t); return true;
  }
  get puxando() { return !!this.f?.presa; }
  // Termina de virar (ou desiste). Quem chamou troca a página e depois chama parar().
  soltar(vira) { const s = this.f.sentido; return this.andar((s > 0) === vira ? 1 : 0, 420); }
  parar() { this.caixa?.remove(); this.caixa = this.f = null; }
}
