// A propaganda no tempo. Croc: poses-alvo em degraus, e as molas dele fazem o caminho (peso, quique, pausa).
// Peças: trechos de queda, arco e "na mão". Tudo avança em passos fixos, então o resultado é sempre igual.
import { NEUTRO, EXPRESSOES } from '../etapa-3/vida.js';
import { lembranca } from './cenas.js';
const sm = t => (t = Math.min(1, Math.max(0, t)), t * t * (3 - 2 * t)), mix = (a, b, k) => a + (b - a) * k, mixV = (a, b, k) => a.map((q, i) => mix(q, b[i], k));
const K = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return mix(k[i - 1][1], k[i][1], sm((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k.at(-1)[1]; };
const pulso = (t, t0, d) => { const u = (t - t0) / d; return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; };
// ─── Croc: [tempo, expressão, controles]
const OLHA_CIMA = { cx: -.34, gy: .22, pE: -.45, pD: -.45, pup: .85 }, CUTUCA = { dX: -.02, dY: .66, dZ: 1.3, tx: .24, rx: .10, eX: .66, eY: 1.05, eZ: -.10, cx: -.10, cz: .15, gx: -.10, gy: -.12, pE: -.62, pD: -.58, pup: 1.25, pz: .10, jaw: .20, caup: .22 };
const POSES = [
  [0, 'curioso', { cx: .04, cz: .05, gx: 0, gy: -.10, eX: .62, eY: .86, eZ: .20 }],
  [.92, 'curioso', { tx: .16, cx: .08, cz: .16, gy: -.18, dX: .34, dY: .92, dZ: .10, eX: .66, eY: 1.0, eZ: -.05, sq: .97 }], // recua a mão
  [1.28, 'curioso', CUTUCA], // cutuca
  [1.56, 'assustado', { tx: -.24, cx: -.16, gy: -.14, sq: 1.05, rx: -.08 }], // acendeu!
  [2.10, 'curioso', { tx: .06, cx: .02, cz: .20, gy: -.16, pE: -.4, pD: -.36, pup: 1.2 }],
  [2.70, 'feliz', { tx: .18, cx: .06, cz: .10, gy: -.16, gx: 0, eX: .52, eY: .98, eZ: .58, dX: .52, dY: .98, dZ: .58 }],
  [3.62, 'curioso', { ...OLHA_CIMA, cz: 0, gx: 0, eX: .60, eY: .84, eZ: .22 }],
  [4.12, 'assustado', { cx: -.05, cy: .35, gx: .22, sq: 1.04 }], // direcional cai do lado
  [4.62, 'assustado', { ...OLHA_CIMA, eX: .70, eY: 1.45, eZ: .45, dX: .60, dY: 1.40, dZ: .45 }],
  [5.12, 'feliz', { eX: .98, eY: 1.25, eZ: .42, dX: .62, dY: 1.0, dZ: .4, cy: .25, tz: -.10, rz: -.08, sq: .95 }], // pegou o balão
  [5.50, 'assustado', { ...OLHA_CIMA, eX: .98, eY: 1.25, eZ: .42, dX: .50, dY: 1.10, dZ: .75, cy: -.1 }],
  [5.90, 'assustado', { eX: .98, eY: 1.25, eZ: .42, dX: .36, dY: .86, dZ: .62, rz: .12, sq: .94, pE: .1, pD: .1, jaw: .1 }], // pegou o gibi
  [6.25, 'assustado', { eX: .98, eY: 1.30, eZ: .42, dX: .36, dY: .88, dZ: .62, rz: -.18, lD: -.5, gx: -.2, cy: -.3, jaw: .2 }],
  [6.62, 'assustado', { eX: .98, eY: 1.25, eZ: .42, dX: .36, dY: .86, dZ: .62, rz: .20, lE: -.6, fE: .3, jaw: .3, sq: .95 }],
  [6.98, 'assustado', { eX: .98, eY: 1.35, eZ: .42, dX: .36, dY: .90, dZ: .62, rz: -.24, lD: -.7, fD: .3, jaw: .3 }],
  [7.32, 'assustado', { rz: .34, cz: -.26, cx: -.14, jaw: .32, lE: -.80, fE: .3, lD: .12, eX: .98, eY: 1.25, eZ: .42, dX: .36, dY: .86, dZ: .62, caup: .35, gx: -.18, gy: .16 }], // o quadro aprovado
  [7.72, 'assustado', { rx: -.42, tx: -.2, cx: -.1, jaw: .45, eX: 1.0, eY: 1.5, eZ: .2, dX: 1.0, dY: 1.5, dZ: .2 }], // já era
  [8.02, 'neutro', { sq: .82, pE: 1, pD: 1, jaw: .05, cx: .2, eX: .75, eY: .55, eZ: .1, dX: .75, dY: .55, dZ: .1 }], // tum
  [8.42, 'sono', { pE: .25, pD: .45, cz: .22, cx: .05, gy: .1, gx: .2 }], // tonto
  [8.72, 'neutro', { cz: -.06, gx: -.3, inf: .2 }],
  [8.95, 'feliz', { tx: .2, sq: .92, eX: .6, eY: .7, eZ: .4, dX: .6, dY: .7, dZ: .4 }], // toma impulso
  [9.20, 'feliz', { sq: 1.06, eX: .46, eY: 1.30, eZ: .62, dX: .46, dY: 1.30, dZ: .62 }], // de pé, com o balão
  [9.52, 'orgulhoso', { sq: .92, tx: .12, cx: -.1, eX: .46, eY: 1.05, eZ: .66, dX: .46, dY: 1.05, dZ: .66, pz: 0, pE: 0, pD: 0 }],
  [9.68, 'feliz', { sq: 1.08, tx: -.16, cx: -.26, eX: .62, eY: 1.70, eZ: .30, dX: .62, dY: 1.70, dZ: .30 }], // joga
  [10.18, 'curioso', { gy: -.16, cx: .1, cz: .1, lE: -.1 }],
  [10.46, 'curioso', { lE: .35, tx: -.05, sq: .97, gy: -.18, cx: .14 }],
  [10.60, 'feliz', { lE: -.75, fE: .2, tx: -.12, cx: .1, gy: -.12 }], // empurra com o pé
  [10.90, 'curioso', { tx: .30, cx: .1, gy: -.2, eX: .5, eY: .60, eZ: .8, dX: .3, dY: .6, dZ: .8, sq: .93 }], // abaixa
  [11.18, 'feliz', { sq: 1.03, tx: .05, eX: .62, eY: 1.25, eZ: .72, dX: .12, dY: 1.05, dZ: 1.1, cx: -.05 }],
  [11.48, 'feliz', { cx: -.10, cz: .16, cy: .12, pE: -.18, pD: -.18, pup: 1.2, inf: .35, jaw: .22, gx: .16, gy: .06, tx: .10, tz: -.06, eX: .80, eY: 1.42, eZ: .75, dX: .10, dY: 1.12, dZ: 1.2, lD: -.18, caup: .2 }], // na estante
  [11.86, 'orgulhoso', { eX: .80, eY: 1.46, eZ: .95, dX: .10, dY: 1.0, dZ: .7, tx: .16, cz: .2, pz: -.1, pE: .1, pD: .1 }], // tapinha, fica torto
  [12.12, 'curioso', { gy: -.16, cx: .1, lD: .3 }],
  [12.38, 'feliz', { lD: -.95, fD: .2, tx: -.16, rz: .06, eX: .8, eY: 1.1, eZ: .1, dX: .8, dY: 1.1, dZ: .1 }], // chuta o botão de ligação
  [12.68, 'curioso', { tx: .30, cx: .1, gy: -.2, sq: .93, dX: .5, dY: .6, dZ: .8, eX: .3, eY: .6, eZ: .8 }],
  [12.94, 'feliz', { tx: -.10, ry: -.35, dX: .95, dY: 1.05, dZ: -.1, eX: .5, eY: 1.1, eZ: .6, sq: .96 }],
  [13.14, 'feliz', { ry: .30, tx: .06, dX: .30, dY: 1.55, dZ: .85, eX: .8, eY: .9, eZ: 0, cx: -.24, sq: 1.05 }], // lança a insígnia
  [13.55, 'orgulhoso', { cx: -.16, pz: -.1, pE: .1, pD: .1, cy: .3 }],
  [13.76, 'curioso', { ...OLHA_CIMA, cy: .15, eX: .6, eY: 1.1, eZ: .5, dX: .6, dY: 1.1, dZ: .5 }], // lá vem a última
  [13.98, 'feliz', { cx: -.30, gy: .2, pE: -.4, pD: -.4, sq: .95, eX: .6, eY: 1.0, eZ: .66, dX: .6, dY: 1.0, dZ: .66 }],
  [14.10, 'feliz', { gy: .1, eX: .60, eY: 1.0, eZ: .66, dX: .60, dY: 1.0, dZ: .66, cx: -.12, sq: 1.02 }],
  [14.46, 'feliz', { sq: .92, eX: .66, eY: .78, eZ: .74, dX: .66, dY: .78, dZ: .74, pE: .1, pD: .1 }],
  [14.68, 'feliz', { inf: .60, jaw: .12, pE: -.02, pD: -.02, pz: -.04, pup: 1.25, cx: -.10, cz: .13, cy: .04, gy: -.16, tx: .02, eX: .66, eY: .74, eZ: .74, dX: .66, dY: .74, dZ: .74, mE: -.3, mD: -.3 }],
  [15.75, 'feliz', { inf: .7, jaw: .08, pE: .08, pD: .08, pz: -.04, pup: 1.25, cx: -.02, cz: -.08, cy: -.04, gy: -.20, tx: .05, eX: .62, eY: .76, eZ: .74, dX: .62, dY: .76, dZ: .74, mE: -.3, mD: -.3 }],
];
const X = [[0, -1.95], [1.02, -.56], [1.26, -.56], [1.42, -.50], [1.62, -.50], [1.90, -.82], [2.35, -.82], [2.85, -.62], [3.65, -.62], [4.05, -.55], [4.70, .02], [5.4, .08], [6.25, .05], [6.62, .16], [6.98, -.04], [7.32, .05], [7.72, .05], [8.02, .0], [9.0, 0], [9.75, -.15], [10.2, -.05], [10.45, .12], [11.0, -.05], [11.45, -.30], [11.95, -.30], [12.3, -.18], [12.85, -.20], [13.1, -.30], [13.7, -.36], [14.02, -.30], [14.3, 0]];
const Z = [[0, 0], [8.0, 0], [9.0, -.05], [10.2, 0], [10.9, -.15], [11.45, -.45], [12.0, -.45], [12.3, .1], [13.4, .1]];
const ANG = [[0, 66], [1.05, 58], [1.5, 58], [1.9, 44], [2.8, 52], [3.6, 42], [4.6, 0], [5.2, 6], [5.8, -14], [7.7, -14], [8.1, -6], [9.2, -14], [9.75, -30], [10.15, 40], [10.7, 48], [11.4, 47], [12.0, 47], [12.35, -48], [12.65, -46], [13.0, 0], [13.25, 14], [14.1, -8]];
const PULO = [[1.56, .30, .22], [4.13, .24, .10], [7.70, .34, .16], [9.05, .34, .30], [9.66, .26, .08], [14.02, .28, .14]], SENTA = [[7.74, 0], [8.0, 1], [9.0, 1], [9.16, 0], [14.04, 0], [14.30, 1]], AFUNDA = [[14.1, 0], [14.3, .055]];
// ─── peças. tipos: fica | cai (chega em t com quique) | arco (chega em t) | mao (segue a mão)
const g = 15, cai = (t1, p, r, e, o = {}) => ({ tipo: 'cai', t0: t1 - Math.sqrt(2 * (o.de || 4.6) / g), t1, p, r, e, q: .30, ...o }), arco = (t0, t1, p, r, e, h, o = {}) => ({ tipo: 'arco', t0, t1, p, r, e, h, q: 0, ...o }), mao = (t0, lados, d, r, e, o = {}) => ({ tipo: 'mao', t0, lados, d, r, e, ...o });
const PECAS = P => { const janela = P.em(238, 694, -1.7), mesa = P.em(212, 1030, -1.2), prat = P.em(792, 842, -.9), prat2 = P.em(792, 852, -1.2), parede = P.em(634, 682, -1.7); return {
  ladrilho: [{ tipo: 'fica', t0: -1, p: [.70, .41, .55], r: [-.06, -.38, -.03], e: .82 }, arco(4.14, 4.92, [-1.30, .39, .15], [-.1, .4, .12], .74, 2.7, { giro: 1, q: .16, xb: 1.0 }), arco(8.03, 8.62, [.62, .42, -1.35], [-.1, -.2, -.14], .80, 1.5, { giro: -1, q: .12 }), arco(13.66, 14.46, 'colo', [-.14, -.12, -.06], .86, 2.7, { giro: -1, zb: 9 }), mao(14.46, 'ED', [0, -.08, .02], [-.14, -.12, -.06], .86)],
  controle: [cai(4.12, [.93, .37, .75], [-.12, -.42, .42], .74, { roda: 1.6 }), arco(8.03, 8.42, [.93, .34, .75], [-.12, -.3, -.2], .70, .35, { q: .1 }), arco(10.64, 10.98, [.96, .37, .72], [-.12, -.3, .18], .70, .55, { q: .12, giro: 1 }), arco(14.1, 15.2, [.98, .34, .62], [-.12, -.4, .18], .64, 0)],
  balao: [cai(5.12, 'mao', [0, -.25, -.35], .82, { roda: .8, q: 0 }), mao(5.12, 'E', [.30, .12, .18], [0, -.25, -.35], .82), arco(7.78, 8.36, [.42, .45, 1.15], [-.1, -.2, -.5], .74, 1.6, { q: .14 }), mao(8.98, 'ED', [0, -.14, .16], [0, .1, .1], .74), arco(9.72, 10.14, janela, [0, .2, .09], .66, .55, { giro: -1, cola: 1 })],
  gibi: [cai(5.88, 'mao', [.05, -.2, .42], .74, { roda: -.9, q: 0 }), mao(5.88, 'D', [.14, .02, .22], [.05, -.2, .42], .74), arco(7.80, 8.50, [.86, .50, -.35], [-.2, -.3, .2], .74, 1.9, { giro: 1, q: .14 }), mao(11.02, 'ED', [.14, .12, .14], [0, -.2, .15], .76), arco(11.50, 11.68, prat, [0, -.28, -.04], .76, .10, { cola: 1 }), arco(11.92, 12.04, prat, [0, -.28, -.17], .76, 0, { cola: 1 }), arco(14.1, 15.2, prat2, [0, -.28, -.17], .70, 0)],
  ligar: [cai(6.62, [-1.24, 1.12, .20], [-.1, .4, -.3], .70, { roda: 1.2, q: 0 }), arco(6.62, 7.66, [-.92, .35, 1.25], [-.2, .2, -.2], .66, 1.35, { giro: 1, q: .22 }), arco(8.04, 8.44, [-.68, .33, 1.35], [-.25, .1, -.3], .62, .5, { q: .12 }), arco(12.42, 12.84, mesa, [-.05, .3, .12], .50, .9, { giro: -1, q: .10 })],
  insignia: [cai(6.98, 'cabeca', [-.35, .1, .15], .66, { roda: .7, q: 0 }), { tipo: 'cabeca', t0: 6.98, r: [-.35, .1, .15], e: .66 }, arco(7.76, 8.70, [-1.18, .36, .75], [-.2, .4, .3], .62, 2.1, { giro: 2, q: .14 }), mao(12.84, 'D', [.02, .02, .16], [0, .1, .2], .58), arco(13.18, 13.52, parede, [0, -.1, -.16], .48, .35, { giro: 1, cola: 1 })],
}; };
const LUZ = { ladrilho: [[1.44, 0], [1.52, .95], [1.62, .35], [1.74, .95], [2.4, .8], [3.2, .95], [4.2, .55], [9, .15], [13.5, .15], [13.7, .8], [14.6, 1]], balao: [[10.12, 0], [10.24, .9], [10.7, .5], [14.2, .5], [15.4, .35]], controle: [[10.96, 0], [11.08, .9], [11.5, .5], [14.2, .5], [15.4, .35]], gibi: [[11.66, 0], [11.78, .95], [12.4, .55], [14.2, .5], [15.4, .35]], ligar: [[12.82, 0], [12.94, .9], [13.4, .5], [14.2, .5], [15.4, .4]], insignia: [[13.50, 0], [13.62, .9], [14.1, .5], [15.4, .35]] };
// tinta: cada encaixe abre a sua mancha; a última completa o quarto
const TINTA = [[235, 800, [[10.12, 0], [10.9, 420], [13.5, 470], [14.4, 1500]]], [800, 1420, [[10.96, 0], [11.7, 330], [13.5, 380], [14.4, 1300]]], [900, 1010, [[11.66, 0], [12.5, 560], [13.5, 600], [14.4, 1500]]], [190, 1230, [[12.82, 0], [13.5, 480], [14.4, 1300]]], [600, 560, [[13.50, 0], [14.5, 1500]]]];
export const FIM = 17.2;
export class Filme {
  static async abre(P) { const f = new Filme(); f.P = P; f.lemb = await lembranca(P); P.limpa(); f.v = P.vida; f.v.reinicia('curioso'); f.pecas = PECAS(P); f.est = {}; for (const n in f.pecas) f.est[n] = { i: -1, p: [0, 9, 0], r: [0, 0, 0], e: .8 }; f.t = 0; f.fase = 0; f.xa = X[0][1]; f.za = 0; f.passoAndar = 0; f.v.alvo = () => f.alvo(); for (let i = 0; i < 240; i++) f.v.passo(1 / 240, false); return f; }
  alvo() { // pose do momento + caminhada + respiração + piscada
    const t = this.t; let k = POSES[0]; for (const q of POSES) if (q[0] <= t) k = q; const a = { ...NEUTRO, ...EXPRESSOES[k[1]], ...k[2] }, s = Math.sin(t * 1.6), w = Math.min(1, this.passoAndar), f = this.fase; this.v.resp = s;
    a.cx += Math.sin(t * 1.6 - .5) * .015; a.cau += Math.sin(t * 2.1) * .14 + (/feliz/.test(k[1]) ? Math.sin(t * (t > 14.5 ? 4 : 8)) * .26 : 0);
    if (w > .02) { a.lE += Math.sin(f) * .52 * w; a.lD -= Math.sin(f) * .52 * w; a.rz += Math.cos(f) * .055 * w; a.cz -= Math.cos(f) * .05 * w; a.cau += Math.cos(f) * .3 * w; a.eZ -= Math.sin(f) * .16 * w; a.dZ += Math.sin(f) * .16 * w; }
    for (const b of [.55, 2.55, 3.35, 9.4, 10.3, 12.2, 14.95, 16.25]) if (t > b && t < b + .12) a.pE = a.pD = 1; return a;
  }
  avanca(ate) { const dt = 1 / 240, { v } = this; while (this.t < ate - 1e-6) { this.t += dt; const t = this.t, x = K(t, X), z = K(t, Z), a = K(t, ANG) * Math.PI / 180, fr = (x - this.xa) * Math.sin(a) + (z - this.za) * Math.cos(a), vel = Math.hypot(x - this.xa, z - this.za) / dt; this.fase += (Math.abs(fr) > 1e-7 ? Math.sign(fr) : 1) * Math.hypot(x - this.xa, z - this.za) / 1.22 * 2 * Math.PI; const quer = K(t, SENTA) > .1 || (t > 6.2 && t < 9.2) ? 0 : Math.min(1, vel / .5); this.passoAndar += (quer - this.passoAndar) * dt * 14; this.xa = x; this.za = z; v.t = t; v.passo(dt, false); } }
  corpo() { const { P, v, t } = this, s = K(t, SENTA); v.aplica(); if (s > 0) P.senta(v.o, v.pos, s); P.apoia(K(t, X), K(t, Z), K(t, ANG), PULO.reduce((y, [t0, d, h]) => y + pulso(t, t0, d) * h, 0), K(t, AFUNDA)); }
  ancora(s) { const P = this.P; if (s === 'cabeca') { const c = P.vida.o.cabeca, q = new P.THREE.Vector3(0, 1.05, .12); c.updateWorldMatrix(true, false); q.applyMatrix4(c.matrixWorld); return [q.x, q.y, q.z]; } if (s === 'colo') return this.ancora({ lados: 'ED', d: [0, -.08, .02] }); const L = [...s.lados].map(P.mao), n = L.length; return [L.reduce((a, m) => a + m.x, 0) / n + s.d[0], L.reduce((a, m) => a + m.y, 0) / n + s.d[1], L.reduce((a, m) => a + m.z, 0) / n + s.d[2]]; }
  peca(n) {
    const t = this.t, S = this.pecas[n], E = this.est[n]; let i = -1; S.forEach((s, k) => { if (t >= s.t0) i = k; }); if (i < 0) return null; if (i !== E.i) { E.i = i; E.de = { p: E.p, r: E.r, e: E.e }; } const s = S[i], D = E.de, viz = S[i + 1], fim = q => typeof q === 'string' ? this.ancora(q === 'mao' ? viz : q) : q; let p, r, e = s.e;
    if (s.tipo === 'fica') { p = [...s.p]; r = [...s.r]; const u = t - 1.42; if (u > 0) { r[2] -= Math.exp(-5 * u) * Math.sin(17 * u) * .22; p[1] += Math.abs(Math.exp(-5 * u) * Math.sin(17 * u)) * .07; } }
    if (s.tipo === 'cai') { const b = fim(s.p), u = t - s.t1; p = [...b]; r = [...s.r]; if (u < 0) { p[1] += .5 * g * ((s.t1 - s.t0) ** 2 - (t - s.t0) ** 2); r[2] += u * -s.roda * 2; r[1] += u * s.roda; } else { let y = s.q, a = u; const v0 = Math.sqrt(2 * g * y); let v = v0; for (let k = 0; k < 4; k++) { const d = 2 * v / g; if (a < d) { p[1] += v * a - .5 * g * a * a; break; } a -= d; v *= .45; } r[2] += Math.exp(-4 * u) * Math.sin(14 * u) * .3; } }
    if (s.tipo === 'arco') { const b = fim(s.p), k = Math.min(1, (t - s.t0) / (s.t1 - s.t0)), q = s.h ? k : sm(k), u = t - s.t1; p = mixV(D.p, b, q); p[1] += 4 * k * (1 - k) * s.h; if (s.xb) p[0] += 4 * k * (1 - k) ** 2 * s.xb; if (s.zb) p[2] += k ** 3 * (1 - k) * s.zb; // desvios para não atravessar o Croc
      r = mixV(D.r, s.r, sm(k)); if (s.giro) r[2] += (1 - k) * -s.giro * Math.PI * 2 * (k > 0 ? 1 : 0) + (k > 0 ? s.giro * Math.PI * 2 * 0 : 0); e = mix(D.e, s.e, sm(k)); if (u > 0) { const m = Math.exp(-6 * u); r[2] += m * Math.sin(17 * u) * (s.cola ? .16 : .12); if (s.q) p[1] += Math.abs(Math.sin(9 * u)) * Math.exp(-5.5 * u) * s.q; if (s.cola) e *= 1 + m * Math.sin(20 * u) * .10; } }
    if (s.tipo === 'mao' || s.tipo === 'cabeca') { const b = this.ancora(s.tipo === 'mao' ? s : 'cabeca'), k = sm((t - s.t0) / .16); p = mixV(D.p, b, k); r = mixV(D.r, s.r, k); e = mix(D.e, s.e, k); const c = this.v.c; r[2] += (c.rz + c.cz * (s.tipo === 'cabeca')) * .7 * k; }
    // guarda sem as voltas inteiras do giro, para o próximo trecho não desenrolar
    E.p = p; E.r = r.map((q, j) => j === 2 ? q - Math.round(q / (2 * Math.PI)) * 2 * Math.PI : q); E.e = e; return { p, r, e };
  }
  desenha() { const { P, t } = this; P.limpa(); this.corpo(); for (const n in this.pecas) { const q = this.peca(n); if (!q || q.p[1] > 5.5) continue; const l = K(t, LUZ[n]), chao = q.p[1] < 2.6 && !(n !== 'controle' && n !== 'ladrilho' && l > 0); const o = P.poe(n, { ...q, luz: l, sombra: chao, halo: n === 'ladrilho' && t > 14 ? .35 : 1 }); if (n === 'ladrilho') { o.g.userData.u.temL.value = K(t, [[14.70, 0], [15.45, 1]]); o.g.userData.u.lemb.value = this.lemb; } }
    const noite = K(t, [[14.3, 0], [15.6, .8]]), q = K(t, [[14.2, 0], [15.2, 1]]); P.quadro({ tinta: TINTA.map(([x, y, k]) => [x, y, K(t, k)]), noite, z: K(t, [[13.8, 1], [16.9, 1.06]]), cy: 1000, forca: { ladrilho: 1.2 }, raio: { ladrilho: mix(330, 640, q) }, corLuz: { ladrilho: [mix(.62, 1, q), mix(.85, .80, q), mix(.55, .46, q)] } }); }
}
