// VIDA do Croc: controles simples (cabeça, boca, pálpebras, mãos...) movidos por molas.
// A mola dá o peso e o leve quique; as mesmas funções gravam as animações do .glb.
import * as THREE from 'three';
export const OSSOS_FONE = 15;
export const NEUTRO = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sq: 1, tx: 0, ty: 0, tz: 0, cx: 0, cy: 0, cz: 0, jaw: 0, pE: 0, pD: 0, inf: 0, pz: 0, gx: 0, gy: 0, pup: 1, eX: .60, eY: .83, eZ: .22, dX: .60, dY: .83, dZ: .22, mE: 0, mD: 0, lE: 0, lD: 0, fE: 0, fD: 0, cau: 0, caup: 0, segE: 0, segD: 0, fone: 0 };
export const EXPRESSOES = {
  neutro: {},
  feliz: { jaw: .34, inf: .62, pE: -.10, pD: -.10, pup: 1.12, cx: -.10, cz: .07, tx: -.05, eX: .76, eY: 1.04, eZ: .28, dX: .76, dY: 1.04, dZ: .28, caup: .12 },
  curioso: { cz: -.24, cx: .06, cy: .16, tx: .10, gx: .20, gy: .12, pE: -.36, pD: -.12, pup: 1.18, eX: .42, eY: 1.02, eZ: .46, cau: .12, z: .02 },
  assustado: { pE: -.50, pD: -.50, pup: .60, jaw: .20, cx: -.08, tx: -.14, y: -.02, sq: .97, eX: .36, eY: 1.16, eZ: .53, dX: .36, dY: 1.16, dZ: .53, caup: .38, pz: -.16 },
  orgulhoso: { cx: -.20, tx: -.13, pE: .30, pD: .30, inf: .52, pz: -.34, pup: 1.05, eX: .56, eY: .84, eZ: .04, dX: .56, dY: .84, dZ: .04, sq: 1.025, caup: .16, gy: -.05 },
  sono: { pz: -.66, pE: .72, pD: .66, cx: .20, cz: .13, tx: .08, pup: .95, eX: .55, eY: .77, eZ: .18, dX: .55, dY: .77, dZ: .18, sq: .98, gy: -.22, jaw: .05, caup: -.05 },
};
export const CLIPES = { respirar: 4, acenar: 3.2, tropecar: 6.2, colocar_fone: 4.4 };
const sm = t => t * t * (3 - 2 * t), K = (t, ...k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * sm((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k.at(-1)[1]; };
const N = NEUTRO, F = EXPRESSOES.feliz;
const GESTOS = {
  acenar(t) { const a = K(t, [0, 0], [.18, -.25], [.5, 1], [2.5, 1], [2.85, 0]), on = Math.sin((t - .5) * 13) * (t > .5 && t < 2.45 ? 1 : 0), k = Math.max(0, a), m = (a, b) => a + (b - a) * k; return { eX: m(N.eX, .80 + on * .07), eY: m(N.eY + Math.min(0, a) * .2, 1.62), eZ: m(N.eZ, .22), mE: on * .42 * k, cz: -.12 * k, cy: .05 * k, tz: .07 * k + on * .012, jaw: .30 * k, inf: .55 * k, pE: -.1 * k, pD: -.1 * k, pup: 1 + .12 * k, sq: 1 + Math.min(0, a) * .10, cau: on * .10 }; },
  tropecar(t) { // passo distraído, tropeço, barriga no chão, cabecinha tonta, levanta e disfarça
    const ch = K(t, [.62, 0], [1.02, 1], [3.15, 1], [3.62, 0]), br = K(t, [.55, 0], [.75, 1], [1.0, .6], [1.25, 0]), tonto = K(t, [1.5, 0], [1.8, 1], [2.7, 1], [2.95, 0]), emp = K(t, [2.75, 0], [3.12, 1], [3.5, 0]), ver = K(t, [4.1, 0], [4.45, 1], [5.6, 1], [6.0, 0]), on = Math.sin(t * 7) * tonto;
    const o = { rx: 1.38 * ch - .06 * K(t, [3.6, 0], [3.8, 1], [4.1, 0]), z: K(t, [.1, 0], [.5, .12], [1.0, .46], [3.15, .46], [3.7, .16], [5.4, .16], [6.0, 0]), y: K(t, [.62, 0], [.80, .10], [1.02, -.075], [3.12, -.075], [3.40, .16], [3.62, 0]), lE: K(t, [.05, 0], [.32, -.55], [.6, .10], [1.0, .10], [1.25, .25], [3.2, .2], [3.6, 0]), lD: K(t, [.35, 0], [.62, .45], [1.05, -.25], [1.4, .15], [3.2, .2], [3.6, 0]), fE: 0, cx: -1.12 * ch + .5 * br + .10 * tonto + .12 * ver, cz: on * .22 - .10 * ver, cy: on * .10 + .22 * ver, tx: -.14 * ch - .22 * emp, sq: K(t, [.98, 1], [1.10, .90], [1.3, 1.0], [3.05, 1], [3.25, .95], [3.42, 1.05], [3.66, 1.02], [3.76, .90], [3.98, 1]), jaw: Math.max(.36 * br, .10 * tonto, .10 * ver), pup: 1 - .35 * br, inf: .45 * ver, caup: K(t, [.62, 0], [.85, .30], [1.15, -.50], [1.45, -.36], [3.0, -.42], [3.5, .06], [3.9, 0]), cau: on * .2 };
    const sus = K(t, [.5, 0], [.68, 1], [1.0, 1], [1.2, 0]), aperta = K(t, [.95, 0], [1.05, 1], [1.45, 1], [1.7, 0]); o.pE = -.45 * sus + 1.0 * aperta + .12 * tonto - .1 * ver; o.pz = -.45 * Math.max(tonto, emp, sus); o.pD = -.45 * sus + 1.0 * aperta + .22 * tonto - .1 * ver; o.gx = on * .3 + .25 * ver;
    const voa = K(t, [.55, 0], [.75, 1], [1.0, .4], [1.15, 0]), chao = K(t, [.95, 0], [1.12, 1], [3.1, 1], [3.45, 0]), nuca = K(t, [4.15, 0], [4.5, 1], [5.5, 1], [5.9, 0]); const m = (a, b, c) => a + voa * b + chao * c, bat = Math.sin(t * 24) * voa * .10;
    o.eX = m(.60, .16, .14); o.eY = m(.83, .50 + bat, .46 - .10 * emp); o.eZ = m(.22, .10, .06 + .16 * emp); o.dX = o.eX; o.dY = m(.83, .50 - bat, .46 - .10 * emp); o.dZ = o.eZ; o.eX += nuca * .02; o.eY += nuca * .70; o.eZ += nuca * -.12; o.mE = nuca * (.25 + Math.sin(t * 16) * .14); return o; },
  colocar_fone(t) { const s = K(t, [.55, 0], [1.25, .95], [1.45, 1.05], [2.1, 2]), pega = K(t, [.05, 0], [.5, 1], [2.25, 1], [2.65, 0]), curte = K(t, [2.5, 0], [2.85, 1], [4.0, 1], [4.4, .0]), bt = Math.sin(t * 9.5) * curte; return { fone: s, segE: pega, segD: pega, cx: K(t, [.3, 0], [.6, .16], [1.2, .10], [1.9, -.10], [2.2, .06], [2.4, 0]) + bt * .09, cz: bt * .05, y: Math.abs(bt) * -.018, sq: 1 - Math.abs(bt) * .02 - .05 * K(t, [2.02, 0], [2.14, 1], [2.3, 0]), pE: K(t, [1.9, 0], [2.1, .6], [2.3, 0]) + curte * .95, pD: K(t, [1.9, 0], [2.1, .6], [2.3, 0]) + curte * .95, inf: curte * .5, jaw: curte * .20, tx: -.06 * pega, cau: bt * .22, tz: bt * .03 }; },
};
GESTOS.tirar_fone = t => { const o = GESTOS.colocar_fone(Math.max(0, 2.4 - t)); return { fone: o.fone, segE: K(t, [0, 0], [.35, 1], [1.95, 1], [2.3, 0]), segD: K(t, [0, 0], [.35, 1], [1.95, 1], [2.3, 0]), cx: .05 }; }; CLIPES.tirar_fone = 2.8;
// rigidez e amortecimento por controle: pálpebra é rápida, cabeça e cauda chegam atrasadas
const MOLA = k => /^(pE|pD|inf|pup)$/.test(k) ? [1100, 58] : /^(gx|gy)$/.test(k) ? [500, 40] : k === 'fone' ? [420, 34] : /^seg/.test(k) ? [300, 34] : /^(cx|cy|cz)$/.test(k) ? [150, 16] : k === 'jaw' ? [320, 25] : /^cau/.test(k) ? [70, 9] : /^(e|d)[XYZ]$/.test(k) ? [240, 23] : /^(rx|y|z|lE|lD)$/.test(k) ? [420, 34] : k === 'sq' ? [380, 20] : [200, 20];
const M = Object.fromEntries(Object.keys(NEUTRO).map(k => [k, MOLA(k)])), v3 = (a) => new THREE.Vector3(...a), Q = () => new THREE.Quaternion(), EU = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
export class Vida {
  constructor(raiz) {
    this.raiz = raiz; this.g = raiz.userData.rig; this.o = {}; raiz.traverse(o => { this.o[o.name] = o; }); const R = this.g.ossos; this.r = Object.fromEntries(Object.entries(R).map(([k, p]) => [k, v3(p)])); this.pos = {}; for (const k in R) this.pos[k] = this.o[k].position.clone(); this.foneNaCabeca = false; this.reinicia('neutro');
  }
  reinicia(e) { this.t = 0; this.exp = e; this.gesto = null; this.foneNaCabeca = false; this.c = { ...NEUTRO, ...EXPRESSOES[e] }; this.vel = Object.fromEntries(Object.keys(NEUTRO).map(k => [k, 0])); this.tail = Array.from({ length: 6 }, () => [0, 0, 0, 0]); for (let i = 0; i < 480; i++) { this.passo(1 / 120, false); this.t = 0; } this.aplica(); }
  expressao(e) { this.exp = e; } toca(n) { this.gesto = { n, t: 0 }; }
  alvo() {
    const t = this.t, a = { ...NEUTRO, ...EXPRESSOES[this.exp] }, w = 2 * Math.PI / 4, s = Math.sin(t * w), l = this.exp === 'sono' ? 2 : this.exp === 'assustado' ? .5 : 1; this.resp = s * (this.exp === 'assustado' ? 1.2 : l);
    a.cx += Math.sin(t * w - .5) * .018 * l; a.cau += Math.sin(t * w + .6) * .10; a.eY += s * .008; a.dY += s * .008;
    if (this.exp === 'feliz') { a.cau += Math.sin(t * w * 5) * .30; a.y += Math.abs(Math.sin(t * w * 2.5)) * .022; a.cz += Math.sin(t * w * 2) * .05; } if (this.exp === 'assustado') { a.x += Math.sin(t * w * 34) * .004; a.jaw += Math.sin(t * w * 26) * .02; } if (this.exp === 'sono') { a.cx += .10 * (1 - Math.cos(t * w)) * .5; a.rz += s * .02; } if (this.exp === 'curioso') a.gx += s * .05;
    const b = t % 4, pis = q => q > 0 && q < .13; if (this.exp !== 'sono' && (pis(b - 2.2) || (this.exp !== 'assustado' && pis(b - 2.48)))) { a.pE = a.pD = 1; }
    if (this.foneNaCabeca) a.fone = 2;
    if (this.gesto) { const G = this.gesto; const o = GESTOS[G.n](G.t); for (const k in o) if (!(G.n === 'acenar' && /^d[XYZ]$/.test(k))) a[k] = o[k]; if (!('fone' in o)) a.fone = this.foneNaCabeca ? 2 : 0; if (pis(b - 2.2) && a.pE < .3) a.pE = a.pD = 1; }
    return a;
  }
  passo(dt, ap = true) {
    if (!this.calmo || this.gesto) this.t += dt; if (this.gesto) { this.gesto.t += dt; if (this.gesto.n === 'colocar_fone' && this.gesto.t > 2.4) this.foneNaCabeca = true; if (this.gesto.n === 'tirar_fone' && this.gesto.t > 2.0) this.foneNaCabeca = false; if (this.gesto.t > CLIPES[this.gesto.n]) this.gesto = null; }
    const a = this.alvo(), c = this.c, v = this.vel; for (const k in a) { v[k] += ((a[k] - c[k]) * M[k][0] - v[k] * M[k][1]) * dt; c[k] += v[k] * dt; }
    let y = c.cau - c.rz * .5, p = c.caup; for (const s of this.tail) { s[1] += ((y - s[0]) * 90 - s[1] * 11) * dt; s[0] += s[1] * dt; s[3] += ((p - s[2]) * 90 - s[3] * 12) * dt; s[2] += s[3] * dt; y = s[0] * 1.04; p = s[2]; }
    if (ap) this.aplica();
  }
  aplica() {
    const { o, c, pos, r, g } = this, S = c.sq, inv = 1 / Math.sqrt(S);
    o.base.scale.set(inv, S, inv); o.base.position.set(c.x, 0, c.z); o.quadril.position.copy(pos.quadril).setY(pos.quadril.y + c.y); o.quadril.quaternion.copy(EU(c.rx, c.ry, c.rz));
    const R = this.resp || 0; o.barriga.scale.set(1 + R * .022, 1 + R * .012, 1 + R * .035); o.tronco.quaternion.copy(EU(c.tx, c.ty, c.tz)); o.tronco.position.copy(pos.tronco).setY(pos.tronco.y + R * .006); o.cabeca.quaternion.copy(EU(c.cx, c.cy, c.cz));
    o.mandibula.quaternion.copy(EU(-.050 + Math.max(-.01, c.jaw) * 1.15, 0, 0));
    for (const L of ['E', 'D']) {
      const s = L === 'E' ? 1 : -1, p = c['p' + L], pal = o['palpebra_' + L], ab = g.palp + .02, ang = p < 0 ? -ab + p * .9 : -ab + p * (ab + .62); pal.quaternion.copy(EU(ang, 0, s * (.06 + c.pz * (1 - Math.max(0, p) * .55)))); const li = Math.max(0, c.inf) + Math.max(0, p - .5) * .5; o['palpebra_baixo_' + L].quaternion.copy(EU(1.02 - Math.min(1, li) * .74, 0, 0));
      o['globo_' + L].quaternion.copy(EU(.02 - c.gy, s * g.giro + c.gx, 0)); const k = c.pup, pu = o['pupila_' + L]; pu.scale.set(k, k, 1); pu.position.z = g.r * (k < 1 ? .155 * (1 - k) : 0);
      const cx = L === 'E' ? 'lE' : 'lD', co = o['coxa_' + L]; co.quaternion.copy(EU(c[cx] - c.rx * .0, 0, 0)); co.position.copy(pos['coxa_' + L]).setY(pos['coxa_' + L].y - c.y * (1 - Math.min(1, Math.abs(c.rx) * 2)) * .9); o['pe_' + L].quaternion.copy(EU(c['f' + L] - c[cx] * .45, 0, 0));
    }
    this.tail.forEach((s, i) => o['cauda_' + (i + 1)].quaternion.copy(EU(s[2] * [.9, .5, .35, .3, .3, .3][i], s[0] * [.5, .6, .7, .8, .9, .9][i], 0)));
    this.fone(c.fone); this.braco('E', c); this.braco('D', c);
  }
  fone(s) {
    s = Math.min(2, Math.max(0, s)); const { o, g, r } = this, i = s < 1 ? 0 : 1, t = s - i, A = g.arco[i], B = g.arco[i + 1], arc = i ? 4 * t * (1 - t) : 0;
    A.forEach((a, k) => { const b = B[k], j = o['arco_' + k]; j.position.fromArray(a.p).lerp(v3(b.p), t); j.position.y += arc * .06; j.position.z -= arc * .16; j.position.x *= 1 + arc * .10; j.quaternion.fromArray(a.q).slerp(Q().fromArray(b.q), t); });
    for (const L of ['E', 'D']) { const m = L === 'E' ? 1 : -1, a = g.concha[i], b = g.concha[i + 1], c = o['concha_' + L], n = v3(a.n).lerp(v3(b.n), t).normalize(); c.position.fromArray(a.p).lerp(v3(b.p), t); c.position.x = (c.position.x + arc * .08) * m; n.x *= m; c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); }
    // no pescoço segue o tronco; na cabeça segue a cabeça
    const k = sm(Math.min(1, Math.max(0, s - .4) / 1.2)), qh = o.cabeca.quaternion, H = r.cabeca, q = Q().slerp(qh, k), f = o.fone; f.quaternion.copy(q); f.position.copy(H).sub(r.tronco).sub(H.clone().applyQuaternion(q));
  }
  braco(L, c) { // cinemática inversa de dois ossos, no espaço do tronco
    const { o, g, r } = this, m = L === 'E' ? 1 : -1, b = g.bra, X = L === 'E' ? 'e' : 'd', f = a => new THREE.Vector3(a[0] * m, a[1], a[2]), S0 = f(b.o), C0 = f(b.c), M0 = f(b.m), l1 = C0.distanceTo(S0), l2 = M0.distanceTo(C0), T = new THREE.Vector3(c[X + 'X'] * m, c[X + 'Y'], c[X + 'Z']); const seg = c['seg' + L]; let mira = null;
    if (seg > .001) { const co = o['concha_' + L], fo = o.fone, P = co.position.clone().applyQuaternion(fo.quaternion).add(fo.position).add(r.tronco), n = new THREE.Vector3(0, 0, 1).applyQuaternion(co.quaternion).applyQuaternion(fo.quaternion); mira = P.clone().addScaledVector(n, .07); T.lerp(P.addScaledVector(n, .13).add(new THREE.Vector3(m * .05, -.13, .03)), seg); }
    const D = T.clone().sub(S0); let d = Math.min(D.length(), (l1 + l2) * .985); D.normalize(); const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), po = new THREE.Vector3(m * 1, -.35, -.45); po.addScaledVector(D, -po.dot(D)).normalize(); const C = S0.clone().addScaledVector(D, a).addScaledVector(po, h), W = S0.clone().addScaledVector(D, d);
    const q1 = Q().setFromUnitVectors(C0.clone().sub(S0).normalize(), C.clone().sub(S0).normalize()), q2 = Q().setFromUnitVectors(M0.clone().sub(C0).normalize(), W.clone().sub(C).normalize()); o['ombro_' + L].quaternion.copy(q1); o['cotovelo_' + L].quaternion.copy(q1.clone().invert().multiply(q2));
    const q3 = EU(0, 0, c['m' + L] * m * -1); if (mira) { const dir = mira.sub(W).normalize(), alvo = Q().setFromUnitVectors(M0.clone().sub(C0).normalize(), dir); q3.slerp(q2.clone().invert().multiply(alvo), seg); } o['mao_' + L].quaternion.copy(q3);
  }
}
