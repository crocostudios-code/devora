// O estúdio: um celular genérico em 3D com as telas gravadas do app, luz, fundo e texto. quadro(nome) desenha uma cena.
import * as T from 'three';
const W = 1920, H = 1080, FUNDO = '#0E1213', TINTA = '#F3EBDD', LEVE = '#A9B4B2', LIMA = '#B6F23C', TURQ = '#2EC4B6', q = document.getElementById('q').getContext('2d');
const R = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); R.setSize(W, H); R.toneMapping = T.ACESFilmicToneMapping;
const cam = new T.PerspectiveCamera(24, W / H, .1, 200), cena = new T.Scene();
// Luz de estúdio: um quarto escuro com três faixas claras, só para o metal ter o que refletir.
{ const s = new T.Scene(), faixa = (c, f, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(f), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new T.Color('#05080a'); faixa('#ffffff', 9, -8, 7, 5, 3, 12); faixa(TURQ, 9, 9, 1, 2, 2, 14); faixa(LIMA, 5, -9, -6, -1, 2, 10); faixa('#ffffff', 5, 2, 10, -3, 14, 2); cena.environment = new T.PMREMGenerator(R).fromScene(s, .02).texture; }
const carrega = u => new Promise((ok, no) => new T.TextureLoader().load(u, t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; ok(t); }, null, () => no(new Error(u))));
const imagem = async u => { const i = new Image(); i.src = u; await i.decode(); return i; };
function placa(w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; }
function plano(w, h, r, mat) { const g = new T.ShapeGeometry(placa(w, h, r), 32), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); return new T.Mesh(g, mat); }
const tela = t => new T.MeshBasicMaterial({ map: t, toneMapped: false });
// w e h em centenas de pixels do app
function aparelho(w, h, tex, raio = .5) {
  const g = new T.Group(), b = .15, e = .34, corpo = new T.ExtrudeGeometry(placa(w + 2 * b, h + 2 * b, raio + b), { depth: e, bevelEnabled: true, bevelThickness: .07, bevelSize: .06, bevelSegments: 8, curveSegments: 32 }); corpo.translate(0, 0, -e - .07);
  g.add(new T.Mesh(corpo, new T.MeshStandardMaterial({ color: '#5b6568', metalness: 1, roughness: .27, envMapIntensity: 1.1 })));
  const vidro = plano(w + 2 * b, h + 2 * b, raio + b, new T.MeshBasicMaterial({ color: '#020303' })); vidro.position.z = .004; const s = plano(w, h, raio, tela(tex)); s.position.z = .012; g.add(vidro, s); g.tela = s; return g;
}
const fundo = (x = .5, y = .5, f = 1) => { q.globalCompositeOperation = 'source-over'; q.fillStyle = FUNDO; q.fillRect(0, 0, W, H); for (const [c, dx, r, a] of [[TURQ, .16, 1000, .17], [LIMA, -.2, 820, .075]]) { const g = q.createRadialGradient((x + dx) * W, y * H, 0, (x + dx) * W, y * H, r); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, c + Math.round(255 * a * f * (1 - i / 8) ** 2).toString(16).padStart(2, '0')); q.fillStyle = g; q.fillRect(0, 0, W, H); } };
const escreve = (t, x, y, s, { peso = 700, cor = TINTA, lado = 'left', esp = -.035 } = {}) => { q.font = `${peso} ${s}px Sora`; q.letterSpacing = esp * s + 'px'; q.textAlign = lado; q.textBaseline = 'alphabetic'; q.fillStyle = cor; q.fillText(t, x + (lado === 'center' ? esp * s / 2 : 0), y); return q.measureText(t).width; };
const filma = (objs, { z = 30, x = 0, y = 0 } = {}) => { const g = new T.Group(); g.add(...objs); cena.add(g); cam.position.set(x, y, z); cam.lookAt(x, y, 0); R.setClearColor(0, 0); R.render(cena, cam); q.drawImage(R.domElement, 0, 0); cena.remove(g); };
const por = (o, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); return o; };
// Grão fininho: evita que o degradê do fundo apareça em faixas na TV.
function grao(sem) { const d = q.getImageData(0, 0, W, H), p = d.data; let r = sem * 7919 + 1; for (let i = 0; i < p.length; i += 4) { r = (r * 1103515245 + 12345) & 0x7fffffff; const n = ((r >> 16) % 5 - 2) * .6; p[i] += n; p[i + 1] += n; p[i + 2] += n; } q.putImageData(d, 0, 0); }
const O = n => `/o/${n}.png`;
const temas = async (a, b, c) => { const [x, y, z] = await Promise.all([a, b, c].map(n => imagem(O(n)))), k = document.createElement('canvas'); k.width = x.width; k.height = x.height; const g = k.getContext('2d'), w = k.width, h = k.height, inc = h * .16; g.drawImage(x, 0, 0);
  for (const [im, p] of [[y, .365], [z, .665]]) { g.save(); g.beginPath(); g.moveTo(w * p + inc, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w * p - inc, h); g.clip(); g.drawImage(im, 0, 0); g.restore(); } const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return t; };
async function cartao(capa, tipo) { const k = document.createElement('canvas'); k.width = 800; k.height = 1400; const g = k.getContext('2d'), i = await imagem(capa); g.fillStyle = '#1B2324'; g.fillRect(0, 0, 800, 1400); const s = Math.max(720 / i.width, 1080 / i.height); g.save(); g.beginPath(); g.roundRect(40, 40, 720, 1080, 44); g.clip(); g.drawImage(i, 400 - i.width * s / 2, 580 - i.height * s / 2, i.width * s, i.height * s); g.restore(); g.fillStyle = TINTA; g.font = '700 170px Sora'; g.textAlign = 'center'; g.letterSpacing = '-4px'; g.fillText(tipo, 400, 1320); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16; return plano(2, 3.5, .2, tela(t)); }
const cenas = {
  async livros() { fundo(.68, .5); filma([por(aparelho(4.12, 8.92, await carrega(O('capas'))), 3.7, .1, 0, -.1, -.3, .045, 2.15)]); escreve('Livros.', 130, 520, 168); escreve('E HQs.', 130, 710, 168); },
  async quadros() { fundo(.5, .42, 1.2); filma([por(aparelho(8.92, 4.12, await carrega(O('quadro4')), .3), 0, 1.05, 0, -.13, -.16, .012, 1.76)]); escreve('Quadro a quadro.', W / 2, 1000, 138, { lado: 'center' }); },
  async jeito() { fundo(.5, .4, 1.1); filma([por(aparelho(16, 9, await temas('livro_claro_38', 'livro_papel_38', 'livro_noite_38'), .34), 0, 1.0, 0, -.12, .13, -.008, .93)]); escreve('Do seu jeito.', W / 2, 1000, 138, { lado: 'center' }); },
  async escute() { fundo(.68, .5); filma([por(aparelho(4.12, 8.92, await carrega(O('voz2'))), 3.3, .1, 0, -.1, -.34, .045, 2.0)]); escreve('Ou só', 130, 520, 168); escreve('escute.', 130, 710, 168); },
  async traga() { fundo(.6, .5); const [a, b, c] = await Promise.all([cartao('/w/cap/hobbit.jpg', 'EPUB'), cartao('/app/catalogo/dom-casmurro.jpg', 'PDF'), cartao('/w/croc/00.jpg', 'CBZ')]);
    filma([por(aparelho(4.12, 8.92, await carrega(O('traga'))), 6.3, 0, 0, -.06, -.34, .035, 1.27), por(a, -7.9, 2.65, -1, -.08, .3, .1, 1.42), por(b, -3.95, 2.95, .2, -.05, .2, -.04, 1.36), por(c, .15, 2.25, 1.4, -.05, .05, -.12, 1.34)]); escreve('Traga os seus.', 130, 965, 150); },
  async final() {
    fundo(.3, .45, 1.1); q.drawImage(await imagem('/app/icones/devora.svg'), 130, 150, 230, 230); escreve('Devora.', 126, 590, 190); escreve('Devore histórias.', 132, 700, 76, { peso: 500, cor: LEVE, esp: -.02 });
    q.drawImage(await imagem('/app/icones/croco-studios.svg'), 130, 868, 74, 74); escreve('Crocô Studios', 224, 919, 40, { peso: 600, esp: -.01 });
    const L = 640, x = W - 130 - L, y = 150; q.fillStyle = TINTA; q.beginPath(); q.roundRect(x, y, L, L, 56); q.fill(); q.imageSmoothingEnabled = false; q.drawImage(await imagem('/w/qr.png'), x + 60, y + 60, L - 120, L - 120); q.imageSmoothingEnabled = true; escreve('Aponte a câmera', x + L / 2, y + L + 112, 66, { lado: 'center', esp: -.02 }); },
};

/* ---------- O filme ---------- */
// Tempo em segundos, 120 batidas por minuto: todo corte cai numa batida. A abertura do estúdio vem antes e não conta aqui.
const lim = v => Math.max(0, Math.min(1, v)), sai = v => 1 - (1 - lim(v)) ** 4, vai = v => (v = lim(v)) < .5 ? 4 * v ** 3 : 1 - (2 - 2 * v) ** 3 / 2, mix = (a, b, v) => a + (b - a) * v;
const bits = new Map(), pega = u => { if (!bits.has(u)) bits.set(u, fetch(u).then(r => { if (!r.ok) throw new Error(u); return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: 'flipY' }))); return bits.get(u); };
const solta = u => { if (bits.has(u)) { bits.get(u).then(b => b.close()); bits.delete(u); } };
const guardado = {}, uma = (k, f) => guardado[k] ||= f();
const novaTex = () => { const t = new T.Texture(); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; return t; };
// Um aparelho cuja tela é uma gravação: o quadro i da pasta.
async function filmado(pasta, i, w, h, raio) { const a = uma(pasta, () => { const x = aparelho(w, h, novaTex(), raio); return { x, t: x.tela.material.map }; }), u = `/v/${pasta}/${String(Math.max(0, Math.round(i))).padStart(4, '0')}.jpg`; const b = await pega(u); a.t.image = b; a.t.needsUpdate = true; a.usado && a.usado !== u && solta(a.usado); a.usado = u; return a.x; }
// Um aparelho cuja tela é pintada aqui, a partir de telas paradas do app.
function pintado(nome, W2, H2, w, h, raio) { return uma(nome, () => { const k = document.createElement('canvas'); k.width = W2; k.height = H2; const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return { x: aparelho(w, h, t, raio), t, g: k.getContext('2d'), W: W2, H: H2 }; }); }
const img = u => uma(u, () => imagem(u));
// Cada palavra sobe um pouco e aparece.
function fala(t, texto, x, y, s, o = {}) {
  const ps = texto.split(' '), esp = (o.esp ?? -.035) * s; q.font = `${o.peso || 700} ${s}px Sora`; q.letterSpacing = esp + 'px'; const L = ps.map(p => q.measureText(p + ' ').width), tot = q.measureText(texto).width; let cx = o.lado === 'center' ? x - tot / 2 - esp / 2 : x;
  ps.forEach((p, i) => { const v = sai((t - i * (o.passo ?? .09)) / .6); if (v > 0) { q.globalAlpha = v * (o.some ?? 1); escreve(p, cx, y + (1 - v) * s * .35, s, { ...o, lado: 'left' }); } cx += L[i]; }); q.globalAlpha = 1;
}
// Câmera: anda devagar de A para B e chega com um impulso. [x, y, z, rx, ry, rz, escala]
const anda = (o, t, dur, A, B, chega = [0, 0, 0, 0, 0, 0, 0], quanto = .8) => { const u = t / dur, e = 1 - sai(t / quanto); return por(o, ...A.map((a, i) => mix(a, B[i], u) + chega[i] * e)); };

/* A logo em peças, com a boca abrindo. Em repouso (abre = 0) é o próprio arquivo devora.svg. */
const PECAS = ['M118 72H138V128H84V106A34 34 0 0 1 118 72Z', 'M84 140H138V372H84Z', 'M84 384H138V440H118A34 34 0 0 1 84 406Z', 'M276 132L326 146A26 26 0 0 1 276 132Z'].map(d => new Path2D(d)), FITA = new Path2D('M196 440H240V500L218 480L196 500Z');
const CIMA = new Path2D('M252 239.8L296 227.9L281 259ZM312 223.6L356 211.7L343 252ZM368 208.5L408 197.7L398 244Z'), BAIXO = new Path2D('M284 280.8L324 291.6L311 261ZM346 297.6L390 309.5L378 267Z');
function logo(x, y, L, { abre = 0, monta = 9 } = {}) {
  if (!abre && monta >= 1.4) return void q.drawImage(guardado.logoPronta, x, y, L, L);
  q.save(); q.translate(x, y); q.scale(L / 516, L / 516); q.translate(4, -22); const g = q.createLinearGradient(96, 72, 400, 440); g.addColorStop(0, LIMA); g.addColorStop(1, TURQ);
  const peca = (n, dx, dy, f) => { const v = sai((monta - n * .09) / .55); if (v <= 0) return; q.save(); q.globalAlpha = lim(v * 1.4); q.translate(dx * (1 - v), dy * (1 - v)); f(); q.restore(); };
  peca(0, -60, -120, () => { q.fillStyle = g; q.fill(PECAS[0]); }); peca(1, -140, 0, () => { q.fillStyle = g; q.fill(PECAS[1]); }); peca(2, -60, 120, () => { q.fillStyle = g; q.fill(PECAS[2]); });
  const a0 = Math.atan2(256 - 193.2, 428.5 - 196), a = a0 + abre;
  // ponto da borda (elipse 192x184 com centro em 248,256) na direção do lábio
  let lo = 0, hi = 400; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, X = 196 + Math.cos(a) * m - 248, Y = Math.sin(a) * m; (X / 192) ** 2 + (Y / 184) ** 2 < 1 ? lo = m : hi = m; } const px = 196 + Math.cos(a) * lo, py = Math.sin(a) * lo;
  for (const [n, s, dentes] of [[3, -1, CIMA], [4, 1, BAIXO]]) peca(n, 160, s * 90, () => {
    q.beginPath(); q.moveTo(152, 256 + s * 184); q.lineTo(248, 256 + s * 184); q.ellipse(248, 256, 192, 184, 0, s * Math.PI / 2, s * Math.atan2(py / 184, (px - 248) / 192), s > 0); q.lineTo(196, 256); q.lineTo(152, 256); q.closePath(); q.fillStyle = g;
    if (s < 0) { const furo = new Path2D('M276 132L326 146A26 26 0 0 1 276 132Z'); q.fill(); q.save(); q.fillStyle = FUNDO; q.fill(furo); q.restore(); } else { q.fill(); if (monta > 1.2) q.fillRect(152, 253, 43, 6); }
    q.translate(196, 256); q.rotate(s * abre); q.translate(-196, -256); q.fillStyle = TINTA; q.fill(dentes); });
  peca(6, 0, -70, () => { q.fillStyle = TINTA; q.fill(FITA); }); q.restore();
}
// Boca: abre, espera e fecha de uma vez, com um repique pequeno.
const mordida = (t, em) => { const d = t - em; if (d < 0) return .36 * vai((d + .55) / .4); if (d < .07) return mix(.36, -.09, d / .07); return d < .5 ? -.09 * Math.cos((d - .07) * 26) * Math.exp(-(d - .07) * 11) * (d < .4 ? 1 : 0) : 0; };
const treme = (t, em) => { const d = t - em; return d < 0 || d > .35 ? [0, 0] : [Math.sin(d * 95) * 13 * Math.exp(-d * 13), Math.cos(d * 80) * 9 * Math.exp(-d * 13)]; };
// Migalhas de papel que voam na mordida.
function migalhas(t, em, cx, cy, k) { const d = t - em; if (d < 0 || d > 1.1) return; for (let i = 0; i < 16; i++) { const r = n => { const v = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return v - Math.floor(v); }, a = -.9 + 1.8 * r(1), v = (420 + 700 * r(2)) * k; q.save(); q.globalAlpha = 1 - (d / 1.1) ** 2; q.translate(cx + Math.cos(a) * v * d, cy + Math.sin(a) * v * d + 900 * k * d * d); q.rotate(r(3) * 6 + d * 9 * (r(4) - .5)); q.fillStyle = [TINTA, LIMA, TURQ][i % 3]; const l = (7 + 13 * r(5)) * k; q.fillRect(-l / 2, -l / 3, l, l * .66); q.restore(); } }

const CEL = [4.12, 8.92, .5], DEITADO = [8.92, 4.12, .3];
const FILME = [
  [0, 3, t => { fundo(.42, .5, .55 * lim(t / 1.5)); const some = 1 - vai((t - 2.7) / .3); fala(t - .55, 'Toda história', W / 2, 515, 150, { lado: 'center', passo: .16, some }); fala(t - 1.05, 'começa com fome.', W / 2, 690, 150, { lado: 'center', passo: .16, some }); }],
  [3, 6, t => { fundo(.45, .5, 1.1); const L = 560 * mix(.96, 1.04, t / 3), [a, b] = treme(t, 2), x = W / 2 - L / 2 + a, y = H / 2 - L / 2 + b; logo(x, y, L, { monta: t - .05, abre: t < 1.3 ? 0.0001 : mordida(t, 2) }); migalhas(t, 2, x + L * .7, y + L * .46, 1); }],
  [6, 10, async t => { fundo(.68, .5); filma([anda(await filmado('inicio', t * 60, ...CEL), t, 4, [3.6, .35, 0, -.06, -.42, .05, 2.0], [3.8, -.1, 0, -.1, -.24, .035, 2.2], [3, -5, -4, 0, -.4, 0, 0])]); fala(t - .5, 'Livros.', 130, 520, 168); fala(t - 1.75, 'E HQs.', 130, 710, 168); }],
  // A página vira: a câmera quase encosta no papel.
  [10, 12, async t => { fundo(.5, .45, 1.2); filma([anda(await filmado('virada', t * 60, ...CEL), t, 2, [.2, .1, 0, -.22, .30, -.05, 2.35], [-.2, .1, 0, -.12, .12, -.02, 2.6], [0, -2, -5, 0, .25, 0, 0])]); }],
  [12, 16, async t => { fundo(.5, .42, 1.2); const s = t > 3.02 ? .05 * Math.exp(-(t - 3.02) * 7) : 0; filma([anda(await filmado('quadros', t * 60, ...DEITADO), t, 4, [0, 1.0, 0, -.15, -.22, .016, 1.68 + s], [0, 1.08, 0, -.1, -.08, .008, 1.8 + s], [0, 0, 3, 0, 0, 0, .1], .6)]); fala(t - .5, 'Quadro a quadro.', W / 2, 1000, 138, { lado: 'center' }); }],
  [16, 21, async t => {
    fundo(.5, .4, 1.1); const a = pintado('jeito', 2400, 1350, 16, 9, .34), g = a.g, usa = async n => img(O(n)), w = a.W, h = a.H, inc = h * .16; const passos = [[0, 20], [.75, 24], [1.25, 30], [1.75, 38]], i = passos.findLastIndex(p => t >= p[0]);
    g.drawImage(await usa('livro_claro_' + passos[i][1]), 0, 0, w, h);
    for (const [em, n] of [[2.5, 'livro_papel_38'], [3.5, 'livro_noite_38']]) { const v = vai((t - em + .1) / .75); if (v <= 0) continue; const p = mix(1 + .1, -.1, v) * w; g.save(); g.beginPath(); g.moveTo(p + inc, 0); g.lineTo(w * 2, 0); g.lineTo(w * 2, h); g.lineTo(p - inc, h); g.clip(); g.drawImage(await usa(n), 0, 0, w, h); g.restore(); } a.t.needsUpdate = true;
    const pulo = i > 0 ? .012 * Math.exp(-(t - passos[i][0]) * 9) : 0; filma([anda(a.x, t, 5, [0, 1.05, 0, -.17, .24, -.02, .9 + pulo], [0, .98, 0, -.09, .02, 0, .965 + pulo], [0, -4, -4, -.2, 0, 0, 0])]); fala(t - .5, 'Do seu jeito.', W / 2, 1000, 138, { lado: 'center' }); }],
  [21, 25, async t => { fundo(.68, .5); const a = pintado('voz', 1236, 2676, ...CEL), i = t < .5 ? 0 : Math.max(1, Math.min(3, Math.floor(t))), g = a.g, desde = i === 1 ? .5 : i; g.globalAlpha = 1; g.drawImage(await img(O('voz' + Math.max(0, i - 1))), 0, 0, a.W, a.H); g.globalAlpha = i ? lim((t - desde) / .12) : 1; g.drawImage(await img(O('voz' + i)), 0, 0, a.W, a.H); g.globalAlpha = 1; a.t.needsUpdate = true;
    filma([anda(a.x, t, 4, [3.1, .9, 0, -.12, -.42, .055, 2.0], [3.45, .1, 0, -.09, -.26, .035, 2.12], [4, 0, -4, 0, -.3, 0, 0])]); fala(t - .5, 'Ou só', 130, 520, 168); fala(t - .8, 'escute.', 130, 710, 168); }],
  [25, 26.5, async t => { fundo(.3, .5, 1.1); filma([anda(await filmado('clima', t * 60, ...CEL), t, 1.5, [-5.5, -2.5, 0, -.1, .34, -.04, 2.25], [-5.3, -2.3, 0, -.08, .22, -.02, 2.35], [-3, 0, -2, 0, .2, 0, 0], .5)]); fala(t - .12, 'Chuva ou', 1010, 520, 144); fala(t - .3, 'lareira.', 1010, 685, 144); }],
  [26.5, 28, async t => { fundo(.68, .5, 1.1); filma([anda(await filmado('luz', t * 60, ...CEL), t, 1.5, [4.9, -1.5, 0, -.1, -.36, .045, 2.0], [4.75, -1.4, 0, -.08, -.24, .03, 2.1], [3, 0, -2, 0, -.2, 0, 0], .5)]); fala(t - .12, 'Luz quente', 130, 520, 144); fala(t - .3, 'à noite.', 130, 685, 144); }],
  [28, 29, async t => { fundo(.3, .5, 1.1); filma([anda(await filmado('estantes', t * 60, ...CEL), t, 1, [-4.6, .5, 0, -.1, .34, -.04, 1.75], [-4.4, .5, 0, -.08, .24, -.02, 1.82], [-3, 0, -2, 0, .2, 0, 0], .5)]); fala(t - .08, 'Suas', 1010, 520, 144); fala(t - .2, 'estantes.', 1010, 685, 144); }],
  [29, 32, async t => { fundo(.68, .5, 1.1); const v = vai((t - 1.15) / .8) * .9 + vai((t - 2.0) / .55) * 4.4; filma([anda(await filmado('amizade', t * 60, ...CEL), t, 3, [4.2, -3.2 + v, 0, -.1, -.34, .045, 2.0], [4.0, -3.2 + v, 0, -.08, -.2, .03, 2.1], [3, 0, -2, 0, -.2, 0, 0], .5)]); fala(t - .3, 'Chame', 130, 520, 168); fala(t - .5, 'a família.', 130, 710, 168); }],
  [32, 36, async t => { fundo(.3, .5, 1.1); filma([anda(await filmado('familia', t * 60, ...CEL), t, 4, [-5.1, -4.3, 0, -.1, .26, -.035, 2.75], [-5.0, -4.2, 0, -.07, .12, -.015, 2.85], [-3, 0, -2, 0, .2, 0, 0], .5)]); fala(t - .5, 'E leiam', 1130, 520, 160); fala(t - .8, 'juntos.', 1130, 705, 160); }],
  [36, 40, async t => {
    fundo(.6, .5); const a = pintado('traga', 1236, 2676, ...CEL), g = a.g, chega = [2.4, 2.9, 3.4], i = chega.filter(c => t >= c).length; g.globalAlpha = 1; g.drawImage(await img('/v/traga' + Math.max(0, i - 1) + '.png'), 0, 0, a.W, a.H); if (i) { g.globalAlpha = lim((t - chega[i - 1]) / .12); g.drawImage(await img('/v/traga' + i + '.png'), 0, 0, a.W, a.H); g.globalAlpha = 1; } a.t.needsUpdate = true;
    const pulo = i ? .035 * Math.exp(-(t - chega[i - 1]) * 9) : 0, cs = await uma('cartoes', () => Promise.all([cartao('/w/cap/hobbit.jpg', 'EPUB'), cartao('/app/catalogo/dom-casmurro.jpg', 'PDF'), cartao('/w/croc/00.jpg', 'CBZ')]));
    const casa = [[-7.9, 2.65, -1, -.08, .3, .1, 1.42], [-3.95, 2.95, .2, -.05, .2, -.04, 1.36], [.15, 2.25, 1.4, -.05, .05, -.12, 1.34]], alvo = [5.0, 2.4, 2.2, -.06, -.34, .035, .55], vistos = [];
    cs.forEach((c, n) => { const e = 1 - sai((t - n * .16) / .8), v = vai((t - chega[n] + .5) / .5) , bo = Math.sin(t * 1.6 + n * 2) * .1; if (v >= 1) return; const p = casa[n].map((k, j) => mix(k + (j === 1 ? bo : 0), alvo[j], v)); por(c, p[0] - e * 6, p[1] - e * 9 + Math.sin(v * Math.PI) * 1.6, p[2] + Math.sin(v * Math.PI) * 2, p[3], p[4], p[5] + e * .6, p[6]); vistos.push(c); });
    filma([anda(a.x, t, 4, [6.3, 0, 0, -.08, -.4, .045, 1.24 + pulo], [6.2, 0, 0, -.05, -.26, .025, 1.32 + pulo], [4, 0, -3, 0, -.3, 0, 0]), ...vistos]); fala(t - .5, 'Traga os seus.', 130, 965, 150); }],
  [40, 40.5, () => { q.fillStyle = FUNDO; q.fillRect(0, 0, W, H); }],
  [40.5, 63.5, async t => {
    const v = vai((t - 4) / .9), m = (a, b) => mix(a, b, v), luz = lim(t / .4); fundo(m(.45, .3), m(.5, .45), 1.1 * luz); const [a, b] = treme(t, .5), L = m(380, 230), dv = 190; q.globalAlpha = lim(t / .15); logo(m(W / 2 - 190, 130) + a, m(150, 150) + b, L, { abre: t < .5 ? .36 : mordida(t, .5) }); q.globalAlpha = 1; migalhas(t, .5, W / 2 + 80, 330, .8);
    const larg = (s, n, p, e) => { q.font = `${p} ${n}px Sora`; q.letterSpacing = e * n + 'px'; return q.measureText(s).width; };
    fala(t - .9, 'Devora.', m(W / 2 - larg('Devora.', dv, 700, -.035) / 2, 126), m(745, 590), dv); fala(t - 1.9, 'Devore histórias.', m(W / 2 - larg('Devore histórias.', 76, 500, -.02) / 2, 132), m(865, 700), 76, { peso: 500, cor: LEVE, esp: -.02, passo: .12 });
    const c = lim((t - 4.7) / .6); if (c) { q.globalAlpha = c; q.drawImage(await img('/app/icones/croco-studios.svg'), 130, 868, 74, 74); escreve('Crocô Studios', 224, 919, 40, { peso: 600, esp: -.01 }); q.globalAlpha = 1; }
    const e = sai((t - 4.25) / .9); if (e > 0) { const Q = 640, x = W - 130 - Q + (1 - e) * 900, y = 150; q.fillStyle = TINTA; q.beginPath(); q.roundRect(x, y, Q, Q, 56); q.fill(); q.imageSmoothingEnabled = false; q.drawImage(await img('/w/qr.png'), Math.round(x + 60), y + 60, Q - 120, Q - 120); q.imageSmoothingEnabled = true; fala(t - 4.9, 'Aponte a câmera', x + Q / 2, y + Q + 112, 66, { lado: 'center', esp: -.02 }); } }],
];
window.DURA = FILME.at(-1)[1];
window.desenha = async f => { const t = f / 60 + 1e-6, [ini, , faz] = FILME.find(c => t < c[1]) || FILME.at(-1); q.globalAlpha = 1; await faz(t - ini); grao(f % 997 + 1); };
window.manda = async f => { await desenha(f); const b = await new Promise(ok => q.canvas.toBlob(ok, 'image/jpeg', .985)); await fetch('/quadro/' + String(f).padStart(5, '0') + '.jpg', { method: 'POST', body: b }); };
guardado.logoPronta = await imagem('/app/icones/devora.svg');
window.quadro = async n => { await cenas[n](); grao(1); };
await Promise.all([400, 500, 600, 700].map(p => document.fonts.load(`${p} 40px Sora`))); window.pronto = true;
