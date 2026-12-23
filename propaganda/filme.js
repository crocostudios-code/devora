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
window.quadro = async n => { await cenas[n](); grao(1); };
await Promise.all([400, 500, 600, 700].map(p => document.fonts.load(`${p} 40px Sora`))); window.pronto = true;
