// A propaganda no tempo. Croc: poses-alvo em degraus, e as molas dele fazem o caminho (peso, quique, pausa).
// Peças: trechos de queda, arco e "na mão". Tudo avança em passos fixos, então o resultado é sempre igual.
import { NEUTRO, EXPRESSOES } from '../etapa-3/vida.js';
import { lembranca } from './cenas.js';
const sm = t => (t = Math.min(1, Math.max(0, t)), t * t * (3 - 2 * t)), mix = (a, b, k) => a + (b - a) * k, mixV = (a, b, k) => a.map((q, i) => mix(q, b[i], k));
const K = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return mix(k[i - 1][1], k[i][1], sm((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k.at(-1)[1]; };
const PASSO = .487; // um passo; a entrada tem 3 passos certinhos
const pulso = (t, t0, d) => { const u = (t - t0) / d; return u > 0 && u < 1 ? 4 * u * (1 - u) : 0; };
// ─── Croc: [tempo, expressão, controles]
const OLHA_CIMA = { cx: -.34, gy: .22, pE: -.45, pD: -.45, pup: .85 }, CUTUCA = { dX: -.02, dY: .66, dZ: 1.3, tx: .24, rx: .10, eX: .66, eY: 1.05, eZ: -.10, cx: -.10, cz: .15, gx: -.10, gy: -.12, pE: -.62, pD: -.58, pup: 1.25, pz: .10, jaw: .20, caup: .22 };
const SEG = { eX: .98, eY: 1.25, eZ: .42, dX: .36, dY: .86, dZ: .62 }; // balão na esquerda, gibi na direita
// d = quanto dura a passagem até a pose; olha = peça que ele acompanha com a cabeça e os olhos. Cada ação: prepara, age, segura.
const POSES = [
  [0, 'curioso', { cx: .04, cz: .05, gx: 0, gy: -.10, eX: .62, eY: .86, eZ: .20 }],
  [1.02, 'curioso', { d: .26, tx: .12, cx: .10, cz: .20, gx: 0, gy: -.18, dX: .34, dY: .96, dZ: .10, eX: .66, eY: 1.0, eZ: -.05, sq: .965 }], // para, olha, recua a mão
  [1.42, 'curioso', { ...CUTUCA, d: .10 }], // cutuca
  [1.66, 'assustado', { d: .06, tx: -.24, cx: -.16, gy: -.14, sq: 1.05, rx: -.08 }], // acendeu!
  [2.20, 'curioso', { d: .34, tx: .04, cx: .04, cz: .20, gx: 0, gy: -.16, pE: -.42, pD: -.38, pup: 1.25 }],
  [2.80, 'feliz', { d: .30, tx: .14, cx: .04, cz: .10, gy: -.14, gx: 0, eX: .52, eY: .98, eZ: .58, dX: .52, dY: .98, dZ: .58 }],
  [3.72, 'curioso', { ...OLHA_CIMA, d: .16, cz: 0, gx: 0, olha: 'controle', eX: .60, eY: .84, eZ: .22 }],
  [4.16, 'assustado', { d: .06, olha: 'ladrilho', sq: 1.04 }], // o controle cai do lado
  [4.42, 'assustado', { d: .14, olha: 'ladrilho', sq: .92, tx: .10, eX: .66, eY: 1.2, eZ: .5, dX: .66, dY: 1.2, dZ: .5 }], // passa por baixo do ladrilho
  [4.96, 'curioso', { d: .22, olha: 'ladrilho', sq: .98 }], // ufa
  [5.34, 'assustado', { ...OLHA_CIMA, d: .16, sq: .90, tx: .08, olha: 'balao', eX: .6, eY: .8, eZ: .4, dX: .6, dY: .8, dZ: .4 }], // agacha
  [5.52, 'feliz', { d: .10, sq: 1.06, olha: 'balao', eX: .98, eY: 1.42, eZ: .42, dX: .7, dY: 1.3, dZ: .4 }], // pula e pega
  [5.80, 'feliz', { d: .16, ...SEG, dX: .62, dY: .95, dZ: .3, cy: .28, gx: .2, cx: -.02, tz: -.10, rz: -.06, sq: .95 }], // peguei!
  [6.20, 'curioso', { d: .16, ...SEG, dX: .50, dY: 1.12, dZ: .75, olha: 'gibi', cx: -.2, pE: -.4, pD: -.4 }],
  [6.44, 'assustado', { d: .07, ...SEG, rz: .10, tz: .06, sq: .91, pE: .15, pD: .15, jaw: .1 }], // o gibi pesa
  [6.70, 'orgulhoso', { d: .22, ...SEG, tz: 0, pE: .05, pD: .05, pz: 0, cz: .08, cy: -.1, olha: 'ligar' }], // tudo sob controle...
  [7.12, 'assustado', { d: .06, ...SEG, sq: .93, cx: .08, gy: .2, pE: -.5, pD: -.5, jaw: .02 }], // plim, na cabeça
  [7.26, 'assustado', { d: .12, ...SEG, sq: 1.0, cx: 0, gx: 0, gy: .30, jaw: .02, pup: .7 }], // congela
  [7.62, 'assustado', { d: .26, ...SEG, eY: 1.32, rz: -.15, lD: -.35, cz: .10, gx: -.2, gy: .1, jaw: .15 }],
  [7.94, 'assustado', { d: .28, ...SEG, dY: .92, rz: .18, lE: -.42, fE: .2, cz: -.10, gx: .2, gy: .1, jaw: .24 }],
  [8.30, 'assustado', { d: .24, ...SEG, rz: .34, cz: -.26, cx: -.14, jaw: .32, lE: -.80, fE: .3, lD: .12, caup: .35, gx: -.18, gy: .16 }], // o quadro aprovado: segura
  [8.70, 'assustado', { d: .07, rx: -.42, tx: -.2, cx: -.1, jaw: .45, eX: 1.0, eY: 1.5, eZ: .2, dX: 1.0, dY: 1.5, dZ: .2 }], // já era
  [9.02, 'neutro', { d: .04, sq: .82, pE: 1, pD: 1, jaw: .05, cx: .2, eX: .75, eY: .55, eZ: .1, dX: .75, dY: .55, dZ: .1 }], // tum
  [9.34, 'sono', { d: .20, pE: .25, pD: .45, cz: .22, cx: .05, gy: .1, gx: .2 }], // tonto
  [9.66, 'curioso', { d: .14, cz: 0, cy: 0, cx: .05, gx: 0, inf: .2, olha: 'balao' }], // opa, tive uma ideia
  [9.98, 'feliz', { d: .14, tx: .2, sq: .91, eX: .6, eY: .7, eZ: .4, dX: .6, dY: .7, dZ: .4 }], // toma impulso
  [10.16, 'feliz', { d: .10, sq: 1.05, eX: .46, eY: 1.25, eZ: .62, dX: .46, dY: 1.25, dZ: .62, cx: .05, gy: -.1 }], // de pé, com o balão
  [10.56, 'feliz', { d: .24, sq: .90, tx: .16, cx: -.20, gy: .1, eX: .46, eY: .95, eZ: .66, dX: .46, dY: .95, dZ: .66 }], // mira na janela
  [10.82, 'feliz', { d: .06, sq: 1.08, tx: -.14, cx: -.24, eX: .62, eY: 1.70, eZ: .30, dX: .62, dY: 1.70, dZ: .30 }], // joga
  [11.16, 'feliz', { d: .24, olha: 'balao', tx: -.06, eX: .56, eY: 1.12, eZ: .6, dX: .56, dY: 1.12, dZ: .6, pup: 1.25 }], // uau, pintou
  [11.72, 'curioso', { d: .24, gx: 0, gy: -.16, cx: .10, cz: .1 }],
  [12.00, 'curioso', { d: .16, lE: .40, tx: .06, sq: .97, gx: 0, gy: -.18, cx: .14 }], // pé para trás
  [12.18, 'feliz', { d: .06, lE: -.75, fE: .2, tx: -.12, cx: .1, gy: -.12 }], // empurra com o pé
  [12.42, 'feliz', { d: .22, olha: 'controle', tx: .04, cx: .05 }],
  [12.86, 'curioso', { d: .18, tx: .30, cx: .1, gx: 0, gy: -.2, eX: .5, eY: .60, eZ: .8, dX: .3, dY: .6, dZ: .8, sq: .92 }], // abaixa
  [13.14, 'feliz', { d: .16, sq: 1.03, tx: .03, eX: .62, eY: 1.25, eZ: .72, dX: .12, dY: 1.05, dZ: 1.1, cx: -.05 }], // levanta o gibi
  [13.50, 'feliz', { d: .18, cx: -.10, cz: .16, cy: .12, pE: -.18, pD: -.18, pup: 1.2, inf: .35, jaw: .22, gx: .16, gy: .06, tx: .10, tz: -.06, eX: .80, eY: 1.42, eZ: .75, dX: .10, dY: 1.12, dZ: 1.2, lD: -.18, caup: .2 }], // na estante
  [13.92, 'orgulhoso', { d: .08, eX: .80, eY: 1.46, eZ: .95, dX: .10, dY: 1.0, dZ: .7, tx: .16, cz: .2, pz: -.1, pE: .1, pD: .1 }], // tapinha, fica torto
  [14.04, 'orgulhoso', { d: .24, tx: -.08, cx: -.10, cz: .14, pz: -.08, pE: .06, pD: .06 }], // perfeito
  [14.42, 'curioso', { d: .20, gx: 0, gy: -.16, cx: .1, lD: .36, tx: .05 }],
  [14.66, 'feliz', { d: .06, lD: -.95, fD: .2, tx: -.16, rz: .06, eX: .8, eY: 1.1, eZ: .1, dX: .8, dY: 1.1, dZ: .1 }], // chuta o botão de ligação
  [14.86, 'feliz', { d: .18, olha: 'ligar', tx: -.02 }],
  [15.20, 'curioso', { d: .18, tx: .28, cx: .1, gy: -.2, gx: -.2, sq: .92, dX: .62, dY: .6, dZ: .7, eX: .5, eY: .7, eZ: .5 }], // pega a insígnia
  [15.46, 'feliz', { d: .18, tx: -.08, ry: -.32, dX: .95, dY: 1.05, dZ: -.1, eX: .5, eY: 1.1, eZ: .6, sq: .94, cx: -.15, gy: .1 }], // arma
  [15.72, 'feliz', { d: .06, ry: .28, tx: .06, dX: .30, dY: 1.55, dZ: .85, eX: .8, eY: .9, eZ: 0, cx: -.24, sq: 1.05 }], // lança
  [16.02, 'orgulhoso', { d: .22, olha: 'insignia', pz: -.05, pE: .02, pD: .02 }],
  [16.42, 'curioso', { d: .14, olha: 'ladrilho', cx: -.1, eX: .6, eY: 1.1, eZ: .5, dX: .6, dY: 1.1, dZ: .5 }], // lá vem a última
  [16.76, 'feliz', { d: .14, gy: .1, eX: .60, eY: 1.0, eZ: .66, dX: .60, dY: 1.0, dZ: .66, cx: -.14, sq: 1.02 }],
  [17.12, 'feliz', { d: .08, sq: .92, eX: .66, eY: .78, eZ: .74, dX: .66, dY: .78, dZ: .74, pE: .1, pD: .1 }],
  [17.38, 'feliz', { d: .34, inf: .60, jaw: .12, pE: -.02, pD: -.02, pz: -.04, pup: 1.25, cx: -.10, cz: .13, cy: .04, gy: -.16, tx: .02, eX: .66, eY: .74, eZ: .74, dX: .66, dY: .74, dZ: .74, mE: -.3, mD: -.3 }],
  [18.20, 'feliz', { d: .5, inf: .7, jaw: .08, pE: .06, pD: .06, pz: -.04, pup: 1.25, cx: -.02, cz: -.08, cy: -.04, gy: -.20, tx: .05, eX: .62, eY: .76, eZ: .74, dX: .62, dY: .76, dZ: .74, mE: -.3, mD: -.3 }],
];
// Ele só muda de lugar andando (entrada) ou no ar (pulos): [início, duração, altura, x, z]
const PULO = [[1.66, .30, .22, -.80, 0], [4.17, .22, .10, -.80, 0], [4.50, .34, .20, .02, 0], [5.54, .30, .30, .04, 0], [8.70, .34, .18, .0, 0], [10.06, .32, .28, .0, -.02], [10.82, .24, .07, 0, -.02], [11.78, .24, .08, .12, 0], [12.84, .28, .10, -.30, -.42], [14.24, .28, .10, -.18, .08], [15.72, .30, .12, -.36, .10], [16.84, .32, .16, 0, .10]];
const ANDA = 1.06, X0 = -1.98, X1 = -.52, lugar = (t, j) => { let v = j ? 0 : t < ANDA ? X0 + (X1 - X0) * (1 - (1 - t / ANDA) ** 1.45) : X1; for (const [t0, d, , x, z] of PULO) if (t > t0) v = mix(v, j ? z : x, Math.min(1, (t - t0) / d)); return v; };
const ANG = [[0, 72], [.75, 70], [1.1, 58], [1.66, 58], [1.96, 44], [2.8, 50], [3.7, 48], [3.95, 40], [4.5, 36], [4.84, 0], [5.54, 0], [5.84, 6], [6.24, 4], [6.5, -14], [8.7, -14], [9.04, -6], [10.06, -6], [10.38, -20], [10.6, -32], [11.62, -28], [12.02, 48], [12.84, 48], [13.12, 47], [14.18, 47], [14.52, -48], [15.0, -46], [15.3, -30], [15.72, -4], [16.02, 12], [16.4, 10], [16.84, 4], [17.16, -8]];
const SENTA = [[8.74, 0], [9.02, 1], [10.02, 1], [10.18, 0], [16.88, 0], [17.16, 1]], AFUNDA = [[17.0, 0], [17.18, .055]];
// ─── peças. tipos: fica | cai (chega em t com quique) | arco (chega em t) | mao (segue a mão)
const g = 15, cai = (t1, p, r, e, o = {}) => ({ tipo: 'cai', t0: t1 - Math.sqrt(2 * (o.de || 4.6) / g), t1, p, r, e, q: .30, ...o }), arco = (t0, t1, p, r, e, h, o = {}) => ({ tipo: 'arco', t0, t1, p, r, e, h, q: 0, ...o }), mao = (t0, lados, d, r, e, o = {}) => ({ tipo: 'mao', t0, lados, d, r, e, ...o });
const PECAS = P => { const janela = P.em(238, 694, -1.7), mesa = P.em(212, 1030, -1.2), prat = P.em(792, 842, -.9), prat2 = P.em(792, 852, -1.2), parede = P.em(634, 682, -1.7); return {
  ladrilho: [{ tipo: 'fica', t0: -1, p: [.70, .41, .55], r: [-.06, -.38, -.03], e: .82 }, arco(4.16, 5.00, [-1.30, .39, .15], [-.1, .4, .12], .74, 2.7, { giro: 1, q: .16, xb: 1.0 }), arco(9.13, 9.70, [.62, .42, -1.35], [-.1, -.2, -.14], .80, 1.5, { giro: -1, q: .12 }), arco(16.34, 17.18, 'colo', [-.14, -.12, -.06], .86, 2.7, { giro: -1, zb: 9 }), mao(17.18, 'ED', [0, -.08, .02], [-.14, -.12, -.06], .86)],
  controle: [cai(4.14, [.93, .37, .75], [-.12, -.42, .42], .74, { roda: 1.6 }), arco(9.13, 9.50, [.93, .34, .75], [-.12, -.3, -.2], .70, .35, { q: .1 }), arco(12.22, 12.60, [.96, .37, .72], [-.12, -.3, .18], .70, .55, { q: .12, giro: 1 }), arco(17.1, 18.2, [.98, .34, .62], [-.12, -.4, .18], .64, 0)],
  balao: [cai(5.70, 'mao', [0, -.25, -.35], .82, { roda: .8, q: 0 }), mao(5.70, 'E', [.30, .12, .18], [0, -.25, -.35], .82), arco(8.78, 9.36, [.42, .45, 1.15], [-.1, -.2, -.5], .74, 1.6, { q: .14 }), mao(9.98, 'ED', [0, -.14, .16], [0, .1, .1], .74), arco(10.86, 11.32, janela, [0, .2, .09], .66, .55, { giro: -1, cola: 1 })],
  gibi: [cai(6.42, 'mao', [.05, -.2, .42], .74, { roda: -.9, q: 0 }), mao(6.42, 'D', [.14, .02, .22], [.05, -.2, .42], .74), arco(8.80, 9.50, [.86, .50, -.35], [-.2, -.3, .2], .74, 1.9, { giro: 1, q: .14 }), mao(12.98, 'ED', [.14, .12, .14], [0, -.2, .15], .76), arco(13.52, 13.72, prat, [0, -.28, -.04], .76, .10, { cola: 1 }), arco(13.98, 14.10, prat, [0, -.28, -.17], .76, 0, { cola: 1 }), arco(17.1, 18.2, prat2, [0, -.28, -.17], .70, 0)],
  ligar: [cai(6.86, [-1.24, 1.12, .20], [-.1, .4, -.3], .70, { roda: 1.2, q: 0 }), arco(6.86, 7.84, [-.92, .35, 1.25], [-.2, .2, -.2], .66, 1.25, { giro: 1, q: .22 }), arco(9.14, 9.54, [-.68, .33, 1.35], [-.25, .1, -.3], .62, .5, { q: .12 }), arco(14.70, 15.14, mesa, [-.05, .3, .12], .50, .9, { giro: -1, q: .10 })],
  insignia: [cai(7.10, 'cabeca', [-.35, .1, .15], .66, { roda: .7, q: 0 }), { tipo: 'cabeca', t0: 7.10, r: [-.35, .1, .15], e: .66 }, arco(8.76, 9.70, [-1.18, .36, .75], [-.2, .4, .3], .62, 2.1, { giro: 2, q: .14 }), mao(15.32, 'D', [.02, .02, .16], [0, .1, .2], .58), arco(15.76, 16.12, parede, [0, -.1, -.16], .48, .35, { giro: 1, cola: 1 })],
}; };
const LUZ = { ladrilho: [[1.52, 0], [1.60, .95], [1.70, .35], [1.82, .95], [2.4, .8], [3.2, .95], [4.2, .55], [10, .15], [16.2, .15], [16.4, .8], [17.3, 1]], balao: [[11.30, 0], [11.42, .9], [11.9, .5], [17.2, .5], [18.4, .35]], controle: [[12.58, 0], [12.70, .9], [13.1, .5], [17.2, .5], [18.4, .35]], gibi: [[13.70, 0], [13.82, .95], [14.4, .55], [17.2, .5], [18.4, .35]], ligar: [[15.12, 0], [15.24, .9], [15.7, .5], [17.2, .5], [18.4, .4]], insignia: [[16.10, 0], [16.22, .9], [16.7, .5], [18.4, .35]] };
// tinta: cada encaixe abre a sua mancha; a última completa o quarto
const TINTA = [[235, 800, [[11.30, 0], [12.2, 420], [16.1, 470], [17.1, 1500]]], [800, 1420, [[12.58, 0], [13.4, 330], [16.1, 380], [17.1, 1300]]], [900, 1010, [[13.70, 0], [14.7, 560], [16.1, 600], [17.1, 1500]]], [190, 1230, [[15.12, 0], [15.9, 480], [17.1, 1300]]], [600, 560, [[16.10, 0], [17.2, 1500]]]];
export const FIM = 19.5;
const lugarAng = t => K(t, ANG) * Math.PI / 180;
export class Filme {
  static async abre(P) { const f = new Filme(); f.P = P; f.lemb = await lembranca(P); P.limpa(); f.v = P.vida; f.v.reinicia('curioso'); f.pecas = PECAS(P); f.est = {}; for (const n in f.pecas) f.est[n] = { i: -1, p: [0, 9, 0], r: [0, 0, 0], e: .8 }; f.t = 0; f.vira = 0; f.fv = 0; f.aa = lugarAng(0); f.bal = null; f.perna = P.perna; f.v.alvo = () => f.alvo(); for (let i = 0; i < 240; i++) f.v.passo(1 / 240, false); return f; }
  alvo() { // pose do momento + caminhada + respiração + piscada
    const t = this.t; let i = 0; POSES.forEach((q, j) => { if (q[0] <= t) i = j; }); const k = POSES[i], cheia = q => { const o = { ...NEUTRO, ...EXPRESSOES[q[1]], ...q[2] }; if (q[2].olha) { const v = this.mira(q[2].olha), p = q[2]; o.cy = v[0] * .55 + (p.cy || 0); o.gx = v[0] * .45; o.cx = -v[1] * .42 + (p.cx || 0) * .3; o.gy = v[1] * .40; } delete o.d; delete o.olha; return o; };
    const a = cheia(k), s = Math.sin(t * 1.6); if (i) { const d = k[2].d || .14, e = sm((t - k[0]) / d); if (e < 1) { const b = cheia(POSES[i - 1]); for (const n in NEUTRO) a[n] = mix(b[n], a[n], e); } } this.v.resp = s;
    a.cx += Math.sin(t * 1.6 - .5) * .015; a.cau += Math.sin(t * 2.1) * .14 + (/feliz/.test(k[1]) ? Math.sin(t * (t > 17.4 ? 4 : 7)) * .22 : 0);
    for (const b of [.55, 2.72, 3.45, 5.02, 10.48, 11.68, 12.80, 14.36, 15.12, 18.35]) if (t > b && t < b + .12) a.pE = a.pD = 1; return a;
  }
  mira(n) { const h = this.P.vida.o.cabeca, q = new this.P.THREE.Vector3(0, .5, .3); q.applyMatrix4(h.matrixWorld); const p = this.est[n].p, dx = p[0] - q.x, dy = Math.min(3, p[1]) - q.y, dz = Math.max(.35, p[2] - q.z + .6), c = (v, m) => Math.max(-m, Math.min(m, v)); return [c(Math.atan2(dx, dz) - lugarAng(this.t), 1.0), Math.max(-.32, c(Math.atan2(dy, Math.hypot(dx, dz)), .9))]; }
  avanca(ate) { // pernas da caminhada saem da distância andada: o pé de apoio fica parado no chão
    const dt = 1 / 240, { v } = this, L = this.perna; while (this.t < ate - 1e-6) { this.t += dt; const t = this.t, x = lugar(t, 0), an = lugarAng(t); v.t = t; v.passo(dt, false); const c = v.c;
      if (t < ANDA + .25) { const falta = (X1 - x) / PASSO, w = 1 - sm((t - ANDA + .06) / .2), f = falta % 1, par = Math.floor(falta) % 2 === 0, S = PASSO / 2 / L, ap = Math.asin(S * (1 - 2 * f)) , bal = Math.asin(S) * Math.cos(Math.PI * (1 - f)) * -1, giraP = [ap, -bal * 1.05]; // f vai de 1 a 0 em cada passo
        const lev = Math.sin(Math.PI * f); c[par ? 'lE' : 'lD'] = mix(c[par ? 'lE' : 'lD'], giraP[0], w); c[par ? 'lD' : 'lE'] = mix(c[par ? 'lD' : 'lE'], giraP[1], w); const m = par ? -1 : 1; this.bal = [m * lev * .085 * w, falta]; this.falta = falta; } else this.bal = null;
      const da = (an - this.aa) / dt; this.aa = an; const noAr = PULO.some(([t0, d]) => t > t0 && t < t0 + d), quer = t < ANDA || noAr || K(t, SENTA) > .1 ? 0 : Math.min(1, Math.abs(da) / 2.2); this.vira += (quer - this.vira) * dt * 16; this.fv += Math.abs(da) * dt * 6.5; } }
  corpo() { const { P, v, t } = this, s = K(t, SENTA); const c = v.c, g = [c.rz, c.cz, c.lE, c.lD]; if (this.bal) { c.rz += this.bal[0]; c.cz -= this.bal[0] * .8; } if (this.vira > .01) { const q = Math.sin(this.fv) * this.vira; c.rz += q * .05; c.lE += Math.max(0, -q) * -.22; c.lD += Math.max(0, q) * -.22; } v.aplica(); [c.rz, c.cz, c.lE, c.lD] = g; if (s > 0) P.senta(v.o, v.pos, s); P.apoia(lugar(t, 0), lugar(t, 1), K(t, ANG), PULO.reduce((y, [t0, d, h]) => y + pulso(t, t0, d) * h, 0), K(t, AFUNDA)); }
  ancora(s) { const P = this.P; if (s === 'cabeca') { const c = P.vida.o.cabeca, q = new P.THREE.Vector3(0, 1.05, .12); c.updateWorldMatrix(true, false); q.applyMatrix4(c.matrixWorld); return [q.x, q.y, q.z]; } if (s === 'colo') return this.ancora({ lados: 'ED', d: [0, -.08, .02] }); const L = [...s.lados].map(P.mao), n = L.length; return [L.reduce((a, m) => a + m.x, 0) / n + s.d[0], L.reduce((a, m) => a + m.y, 0) / n + s.d[1], L.reduce((a, m) => a + m.z, 0) / n + s.d[2]]; }
  peca(n) {
    const t = this.t, S = this.pecas[n], E = this.est[n]; let i = -1; S.forEach((s, k) => { if (t >= s.t0) i = k; }); if (i < 0) return null; if (i !== E.i) { E.i = i; E.de = { p: E.p, r: E.r, e: E.e }; } const s = S[i], D = E.de, viz = S[i + 1], fim = q => typeof q === 'string' ? this.ancora(q === 'mao' ? viz : q) : q; let p, r, e = s.e;
    if (s.tipo === 'fica') { p = [...s.p]; r = [...s.r]; const u = t - 1.52; if (u > 0) { r[2] -= Math.exp(-5 * u) * Math.sin(17 * u) * .22; p[1] += Math.abs(Math.exp(-5 * u) * Math.sin(17 * u)) * .07; } }
    if (s.tipo === 'cai') { const b = fim(s.p), u = t - s.t1; p = [...b]; r = [...s.r]; if (u < 0) { p[1] += .5 * g * ((s.t1 - s.t0) ** 2 - (t - s.t0) ** 2); r[2] += u * -s.roda * 2; r[1] += u * s.roda; } else { let y = s.q, a = u; const v0 = Math.sqrt(2 * g * y); let v = v0; for (let k = 0; k < 4; k++) { const d = 2 * v / g; if (a < d) { p[1] += v * a - .5 * g * a * a; break; } a -= d; v *= .45; } r[2] += Math.exp(-4 * u) * Math.sin(14 * u) * .3; } }
    if (s.tipo === 'arco') { const b = fim(s.p), k = Math.min(1, (t - s.t0) / (s.t1 - s.t0)), q = s.h ? k : sm(k), u = t - s.t1; p = mixV(D.p, b, q); p[1] += 4 * k * (1 - k) * s.h; if (s.xb) p[0] += 4 * k * (1 - k) ** 2 * s.xb; if (s.zb) p[2] += k ** 3 * (1 - k) * s.zb; // desvios para não atravessar o Croc
      r = mixV(D.r, s.r, sm(k)); if (s.giro) r[2] += (1 - k) * -s.giro * Math.PI * 2 * (k > 0 ? 1 : 0) + (k > 0 ? s.giro * Math.PI * 2 * 0 : 0); e = mix(D.e, s.e, sm(k)); if (u > 0) { const m = Math.exp(-6 * u); r[2] += m * Math.sin(17 * u) * (s.cola ? .16 : .12); if (s.q) p[1] += Math.abs(Math.sin(9 * u)) * Math.exp(-5.5 * u) * s.q; if (s.cola) e *= 1 + m * Math.sin(20 * u) * .10; } }
    if (s.tipo === 'mao' || s.tipo === 'cabeca') { const b = this.ancora(s.tipo === 'mao' ? s : 'cabeca'), k = sm((t - s.t0) / .16); p = mixV(D.p, b, k); r = mixV(D.r, s.r, k); e = mix(D.e, s.e, k); const c = this.v.c; r[2] += (c.rz + c.cz * (s.tipo === 'cabeca')) * .7 * k; }
    // guarda sem as voltas inteiras do giro, para o próximo trecho não desenrolar
    E.p = p; E.r = r.map((q, j) => j === 2 ? q - Math.round(q / (2 * Math.PI)) * 2 * Math.PI : q); E.e = e; return { p, r, e };
  }
  desenha() { const { P, t } = this; P.limpa(); this.corpo(); for (const n in this.pecas) { const q = this.peca(n); if (!q || q.p[1] > 5.5) continue; const l = K(t, LUZ[n]), chao = q.p[1] < 2.6 && !(n !== 'controle' && n !== 'ladrilho' && l > 0); const o = P.poe(n, { ...q, luz: l, sombra: chao, halo: n === 'ladrilho' && t > 17 ? .35 : 1 }); if (n === 'ladrilho') { o.g.userData.u.temL.value = K(t, [[17.34, 0], [17.80, 1]]); o.g.userData.u.lemb.value = this.lemb; } }
    const noite = K(t, [[17.1, 0], [18.2, .8]]), q = K(t, [[17.0, 0], [18.0, 1]]); P.quadro({ tinta: TINTA.map(([x, y, k]) => [x, y, K(t, k)]), noite, z: K(t, [[16.6, 1], [19.4, 1.06]]), cy: 1000, forca: { ladrilho: 1.2 }, raio: { ladrilho: mix(330, 640, q) }, corLuz: { ladrilho: [mix(.62, 1, q), mix(.85, .80, q), mix(.55, .46, q)] } }); }
}
