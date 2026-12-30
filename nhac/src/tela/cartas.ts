import { CONFIG, type CartaId, type Turma } from '../config';

/** Desenha as cartas uma vez só, no começo. Textos e números ficam por cima, na página. */

const TINTA = '#1d1510';
export const CORES: Record<Turma, { clara: string; media: string; escura: string; funda: string }> = {
  Feira: { clara: '#ffd978', media: '#f49a25', escura: '#a8480f', funda: '#5c2408' },
  Baile: { clara: '#ffa9dc', media: '#d9469f', escura: '#7a1f78', funda: '#33104a' },
  Oficina: { clara: '#d3e6ec', media: '#7ba3b5', escura: '#3d5d70', funda: '#1b2f3d' },
  'Fundo do Rio': { clara: '#8ff0d8', media: '#23a596', escura: '#0f5b68', funda: '#062f3f' },
};

type Pincel = CanvasRenderingContext2D;
type Camada = 'fundo' | 'meio';

function tela(w: number, h: number): [HTMLCanvasElement, Pincel] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}

function bloco(p: Pincel, x: number, y: number, w: number, h: number, raio: number) {
  p.beginPath();
  p.roundRect(x, y, w, h, raio);
}

function bola(p: Pincel, x: number, y: number, raio: number, cor: string | CanvasGradient) {
  p.fillStyle = cor;
  p.beginPath();
  p.arc(x, y, raio, 0, Math.PI * 2);
  p.fill();
}

/** Pinta e contorna o caminho atual. */
function tintar(p: Pincel, cor: string | CanvasGradient, traco = 4) {
  p.fillStyle = cor;
  p.fill();
  if (!traco) return;
  p.strokeStyle = TINTA;
  p.lineWidth = traco;
  p.stroke();
}

function rampa(p: Pincel, y: number, ate: number, ...cores: string[]) {
  const r = p.createLinearGradient(0, y, 0, ate);
  cores.forEach((c, i) => r.addColorStop(i / (cores.length - 1), c));
  return r;
}

function engrenagem(p: Pincel, x: number, y: number, raio: number, dentes: number, cor: string) {
  p.beginPath();
  for (let i = 0; i < dentes * 4; i++) {
    const a = ((i + 0.5) / (dentes * 4)) * Math.PI * 2;
    const r = i % 4 < 2 ? raio : raio * 0.8;
    p.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  p.closePath();
  p.moveTo(x + raio * 0.36, y);
  p.arc(x, y, raio * 0.36, 0, Math.PI * 2, true);
  tintar(p, cor, 0);
}

/** Os cenários de cada turma. As medidas são partes da altura (u), para servir em qualquer tamanho. */
const CENARIO: Record<Turma, (p: Pincel, w: number, h: number, u: number, camada: Camada) => void> = {
  Feira(p, w, h, u, camada) {
    if (camada === 'fundo') return;
    // Toldo listrado e caixotes de fruta.
    const listra = u * 17;
    for (let i = 0; i * listra < w; i++) {
      p.beginPath();
      p.moveTo(i * listra, -9);
      p.lineTo((i + 1) * listra, -9);
      p.lineTo((i + 1) * listra, u * 15);
      p.arc((i + 0.5) * listra, u * 15, listra / 2, 0, Math.PI);
      p.closePath();
      tintar(p, i % 2 ? '#fff0cf' : '#d8432b', u * 1.6);
    }
    for (const [x, fruta] of [[0, '#e23f2e'], [w - u * 40, '#7cc33a']] as const) {
      for (let i = 0; i < 4; i++) {
        p.beginPath();
        p.arc(x + u * (6 + i * 9.500), h - u * 27, u * 6.5, 0, Math.PI * 2);
        tintar(p, fruta, u * 1.5);
        bola(p, x + u * (4 + i * 9.500), h - u * 29.500, u * 1.6, 'rgb(255 255 255/.6)');
      }
      for (let i = 0; i < 2; i++) {
        bloco(p, x - 2, h - u * (24 - i * 12), u * 40, u * 12, u * 2);
        tintar(p, i ? '#9a5b28' : '#b87435', u * 1.6);
      }
    }
  },
  Baile(p, w, h, u, camada) {
    if (camada === 'fundo') {
      // Canhões de luz.
      [['#5ff0ff', 0.12, 0.75], ['#fff27a', 0.5, 0.35], ['#ff6fd0', 0.88, 0.2]].forEach(([cor, de, ate]) => {
        const luz = p.createLinearGradient(0, 0, 0, h);
        luz.addColorStop(0, cor as string);
        luz.addColorStop(1, 'rgb(255 255 255/0)');
        p.globalAlpha = 0.5;
        p.fillStyle = luz;
        p.beginPath();
        p.moveTo(w * (de as number) - u * 3, 0);
        p.lineTo(w * (de as number) + u * 3, 0);
        p.lineTo(w * (ate as number) + u * 24, h);
        p.lineTo(w * (ate as number) - u * 24, h);
        p.fill();
        p.globalAlpha = 1;
      });
      return;
    }
    // Paredão de som dos dois lados e um varal de luzes.
    for (const x of [-u * 8, w - u * 28]) {
      for (let i = 0; i < 2; i++) {
        const y = h - u * (42 * (i + 1));
        bloco(p, x, y, u * 36, u * 41, u * 4);
        tintar(p, '#2a1638', u * 1.8);
        for (const [dy, r] of [[12, 6.5], [28, 10]]) {
          bola(p, x + u * 18, y + u * dy, u * r, i ? '#4be8ff' : '#ff5fc4');
          bola(p, x + u * 18, y + u * dy, u * r * 0.74, '#140a1f');
          bola(p, x + u * 18, y + u * dy, u * r * 0.3, '#6a4a86');
        }
      }
    }
    p.strokeStyle = TINTA;
    p.lineWidth = u * 1.4;
    p.beginPath();
    p.moveTo(0, u * 4);
    p.quadraticCurveTo(w / 2, u * 20, w, u * 4);
    p.stroke();
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      bola(p, w * t, u * (4 + 32 * t * (1 - t) + 3), u * 2.8, ['#fff27a', '#5ff0ff', '#ff8ad8'][i % 3]);
    }
  },
  Oficina(p, w, h, u, camada) {
    if (camada === 'fundo') {
      engrenagem(p, w * 0.12, h * 0.3, u * 34, 11, 'rgb(27 47 61/.5)');
      engrenagem(p, w * 0.88, h * 0.62, u * 40, 13, 'rgb(27 47 61/.42)');
      engrenagem(p, w * 0.8, h * 0.08, u * 21, 9, 'rgb(27 47 61/.5)');
      return;
    }
    // Pneus empilhados, um cano enferrujado e uma corrente com gancho.
    for (let i = 0; i < 3; i++) {
      bloco(p, -u * 10, h - u * 15 * (i + 1), u * 38, u * 14.500, u * 7);
      tintar(p, '#2c3338', u * 1.6);
      p.fillStyle = '#4b565d';
      for (let k = 0; k < 4; k++) p.fillRect(u * (-4 + k * 7.500), h - u * (15 * (i + 1) - 4), u * 3.4, u * 6.500);
    }
    bloco(p, w - u * 17, -9, u * 13, h + 20, u * 3);
    tintar(p, '#b5602c', u * 1.6);
    p.fillStyle = 'rgb(255 210 150/.5)';
    p.fillRect(w - u * 14.500, 0, u * 2.6, h);
    for (const y of [0.22, 0.74]) {
      bloco(p, w - u * 20, h * y, u * 19, u * 10, u * 3);
      tintar(p, '#d07a3a', u * 1.6);
    }
    p.lineWidth = u * 2.4;
    p.strokeStyle = TINTA;
    for (let i = 0; i < 4; i++) {
      p.beginPath();
      p.ellipse(u * 24, u * (2 + i * 7), u * 2.6, u * 4.400, 0, 0, Math.PI * 2);
      p.stroke();
    }
    p.lineWidth = u * 4;
    p.beginPath();
    p.arc(u * 24, u * 34, u * 6, -Math.PI / 2, Math.PI * 0.9);
    p.stroke();
  },
  'Fundo do Rio'(p, w, h, u, camada) {
    if (camada === 'fundo') {
      p.fillStyle = 'rgb(220 255 240/.2)';
      for (const [x, largo] of [[0.06, 12], [0.34, 20], [0.72, 14]]) {
        p.beginPath();
        p.moveTo(w * x, 0);
        p.lineTo(w * x + u * largo, 0);
        p.lineTo(w * x + u * (largo * 2 - 10), h);
        p.lineTo(w * x - u * 34, h);
        p.fill();
      }
      return;
    }
    // Algas, pedras e bolhas.
    for (const [x, alto, cor] of [[4, 66, '#1b7a4c'], [15, 46, '#2fa45c'], [-14, 58, '#1b7a4c'], [-4, 78, '#2fa45c']] as const) {
      const base = x < 0 ? w + u * x : u * x;
      p.beginPath();
      p.moveTo(base - u * 5, h + 4);
      for (let i = 0; i <= 12; i++) p.lineTo(base - u * 5 * (1 - i / 13) + Math.sin(i * 0.8) * u * 4, h - (u * alto * i) / 12);
      for (let i = 12; i >= 0; i--) p.lineTo(base + u * 5 * (1 - i / 13) + Math.sin(i * 0.8) * u * 4, h - (u * alto * i) / 12);
      tintar(p, cor, u * 1.5);
    }
    for (const [x, r] of [[0.02, 15], [0.98, 18]]) {
      p.beginPath();
      p.ellipse(w * x, h + u * 3, u * r * 1.5, u * r, 0, 0, Math.PI * 2);
      tintar(p, '#4d6b62', u * 1.6);
    }
    p.lineWidth = u * 1.5;
    for (const [x, y, r] of [[0.14, 0.2, 5], [0.24, 0.1, 3], [0.84, 0.16, 6], [0.9, 0.34, 3.5], [0.08, 0.38, 3]]) {
      p.strokeStyle = 'rgb(225 255 247/.9)';
      p.beginPath();
      p.arc(w * x, h * y, u * r, 0, Math.PI * 2);
      p.stroke();
      bola(p, w * x - u * r * 0.35, h * y - u * r * 0.35, u * r * 0.24, '#e8fff8');
    }
  },
};

/** Pinta uma camada do cenário no espaço (0,0,w,h). */
function cenario(p: Pincel, w: number, h: number, turma: Turma, camada: Camada) {
  const cor = CORES[turma];
  const u = h / 100;
  if (camada === 'fundo') {
    p.fillStyle = rampa(p, 0, h, cor.escura, cor.media, cor.clara);
    p.fillRect(0, 0, w, h);
    // Raios saindo de trás do personagem.
    p.fillStyle = 'rgb(255 255 255/.13)';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.12;
      p.beginPath();
      p.moveTo(w / 2, h * 0.56);
      p.lineTo(w / 2 + Math.cos(a) * w * 1.4, h * 0.56 + Math.sin(a) * w * 1.4);
      p.lineTo(w / 2 + Math.cos(a + 0.26) * w * 1.4, h * 0.56 + Math.sin(a + 0.26) * w * 1.4);
      p.fill();
    }
  }
  CENARIO[turma](p, w, h, u, camada);
  if (camada === 'fundo') {
    const brilho = p.createRadialGradient(w / 2, h * 0.56, 0, w / 2, h * 0.56, h * 0.62);
    brilho.addColorStop(0, 'rgb(255 255 255/.55)');
    brilho.addColorStop(1, 'rgb(255 255 255/0)');
    p.fillStyle = brilho;
    p.fillRect(0, 0, w, h);
  }
}

/** Manchas de ferrugem, sempre no mesmo lugar. */
function ferrugem(p: Pincel, w: number, h: number) {
  let n = 7;
  const sorte = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++) {
    const naLateral = i % 2;
    const x = naLateral ? (sorte() < 0.5 ? sorte() * 20 : w - sorte() * 20) : sorte() * w;
    const y = naLateral ? sorte() * h : sorte() < 0.5 ? sorte() * 20 : h - sorte() * 54;
    bola(p, x, y, 1 + sorte() ** 3 * 9, `rgb(${120 + sorte() * 40} ${50 + sorte() * 20} 18/${0.12 + sorte() * 0.22})`);
  }
}

function rebite(p: Pincel, x: number, y: number) {
  bola(p, x, y, 6.5, TINTA);
  bola(p, x, y, 4.6, '#c9b48c');
  bola(p, x - 1.3, y - 1.5, 1.7, '#fff8e2');
}

const ESTRELA = [[0, -1], [0.28, -0.34], [1, -0.26], [0.45, 0.22], [0.64, 0.98], [0, 0.56], [-0.64, 0.98], [-0.45, 0.22], [-1, -0.26], [-0.28, -0.34]];
function icone(p: Pincel, tipo: 'dano' | 'vida', x: number, y: number, r: number) {
  p.lineJoin = 'round';
  p.beginPath();
  if (tipo === 'dano') ESTRELA.forEach(([a, b]) => p.lineTo(x + a * r, y + b * r));
  else {
    p.moveTo(x, y + r * 0.95);
    p.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.7, y - r * 1.4, x, y - r * 0.42);
    p.bezierCurveTo(x + r * 0.7, y - r * 1.4, x + r * 1.7, y - r * 0.2, x, y + r * 0.95);
  }
  p.closePath();
  p.strokeStyle = TINTA;
  p.lineWidth = r * 0.5;
  p.stroke();
  p.fillStyle = tipo === 'dano' ? '#ff6a3d' : '#7be04a';
  p.fill();
  bola(p, x - r * 0.35, y - r * 0.32, r * 0.17, 'rgb(255 255 255/.85)');
}

/** A moeda do jogo: uma crocma, já mordida. */
function moeda(): string {
  const [c, p] = tela(120, 120);
  // Os dentes ficam no canto de baixo, longe do número.
  const contorno = (raio: number) => {
    p.beginPath();
    p.arc(60, 60, raio, 0, Math.PI * 2);
  };
  contorno(57);
  p.fillStyle = TINTA;
  p.fill();
  contorno(49);
  p.fillStyle = rampa(p, 10, 110, '#ffe778', '#f0a21a');
  p.fill();
  contorno(40);
  p.strokeStyle = '#b86a08';
  p.lineWidth = 4;
  p.stroke();
  contorno(38);
  p.fillStyle = rampa(p, 20, 100, '#ffc933', '#ffe26a');
  p.fill();
  p.strokeStyle = 'rgb(255 255 255/.85)';
  p.lineWidth = 6;
  p.lineCap = 'round';
  p.beginPath();
  p.arc(60, 60, 44.5, Math.PI * 1.08, Math.PI * 1.42);
  p.stroke();
  // A mordida: três dentadas, com a borda escura acompanhando.
  const dentadas = [[103, 78, 13], [94, 95, 13.500], [77, 105, 13]];
  p.globalCompositeOperation = 'source-atop';
  for (const [x, y, r] of dentadas) bola(p, x, y, r + 7, TINTA);
  p.globalCompositeOperation = 'destination-out';
  for (const [x, y, r] of dentadas) bola(p, x, y, r, '#000');
  bola(p, 104, 104, 22, '#000');
  return c.toDataURL();
}

/** Tamanho da carta da mão, sem a folga de cima, por onde o personagem sai da moldura. */
const W = 252;
const H = 366;
const FOLGA = 36;

function cartaDaMao(turma: Turma, foto: HTMLCanvasElement): { viva: string; cinza: string } {
  const [c, p] = tela(W, H + FOLGA);
  const cor = CORES[turma];
  p.translate(0, FOLGA);
  // Moldura de metal pintado.
  bloco(p, 0, 0, W, H, 32);
  p.fillStyle = TINTA;
  p.fill();
  p.save();
  bloco(p, 7, 7, W - 14, H - 14, 26);
  p.clip();
  p.fillStyle = rampa(p, 0, H, cor.clara, cor.media, cor.escura);
  p.fillRect(0, 0, W, H);
  ferrugem(p, W, H);
  p.restore();
  bloco(p, 10, 10, W - 20, H - 20, 23);
  p.strokeStyle = 'rgb(255 255 255/.5)';
  p.lineWidth = 3;
  p.stroke();
  // Janela.
  const [jx, jy, jw, jh] = [21, 21, W - 42, 212];
  p.save();
  bloco(p, jx, jy, jw, jh, 15);
  p.clip();
  p.translate(jx, jy);
  cenario(p, jw, jh, turma, 'fundo');
  cenario(p, jw, jh, turma, 'meio');
  p.restore();
  bloco(p, jx, jy, jw, jh, 15);
  p.strokeStyle = TINTA;
  p.lineWidth = 6;
  p.stroke();
  for (const [x, y] of [[W - 17, 17], [17, H - 17], [W - 17, H - 17]]) rebite(p, x, y);
  // Personagem, saindo por cima da moldura.
  p.save();
  p.beginPath();
  p.rect(0, -FOLGA, W, FOLGA + jy + jh);
  p.clip();
  // Os altos encostam no topo da folga; os largos vão de ponta a ponta da carta.
  const escala = Math.min((W + 4) / foto.width, 286 / foto.height);
  const [fw, fh] = [foto.width * escala, foto.height * escala];
  // Pouco mais de um décimo fica escondido atrás da tábua do nome.
  const fy = Math.max(-FOLGA + 5, jy + jh - fh * 0.88);
  p.shadowColor = 'rgb(255 250 225/.95)';
  p.shadowBlur = 14;
  p.drawImage(foto, (W - fw) / 2, fy, fw, fh);
  p.shadowColor = 'rgb(20 10 5/.6)';
  p.shadowOffsetY = 5;
  p.shadowBlur = 5;
  p.drawImage(foto, (W - fw) / 2, fy, fw, fh);
  p.restore();
  // Tábua do nome.
  bloco(p, 5, 226, W - 10, 78, 12);
  tintar(p, rampa(p, 226, 304, '#fff3d4', '#ecd09a'), 6);
  p.strokeStyle = 'rgb(150 95 40/.28)';
  p.lineWidth = 2.5;
  for (const y of [243, 262, 285]) {
    p.beginPath();
    p.moveTo(14, y);
    p.bezierCurveTo(80, y - 6, 160, y + 7, W - 14, y - 2);
    p.stroke();
  }
  icone(p, 'dano', 34, 329, 14);
  icone(p, 'vida', 134, 329, 14);

  const viva = c.toDataURL();
  const pontos = p.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < pontos.data.length; i += 4) {
    const [r, g, b] = [pontos.data[i], pontos.data[i + 1], pontos.data[i + 2]];
    const luz = (r * 0.3 + g * 0.59 + b * 0.11) * 0.62 + 20;
    pontos.data[i] = luz * 0.96;
    pontos.data[i + 1] = luz;
    pontos.data[i + 2] = luz * 1.03;
  }
  p.putImageData(pontos, 0, 0);
  return { viva, cinza: c.toDataURL() };
}

export interface ArteDaCarta {
  /** Carta inteira da mão, e a mesma sem cor, para quando faltam crocmas. */
  viva: string;
  cinza: string;
  /** Camadas da carta grande. */
  fundo: string;
  meio: string;
  boneco: string;
}

export function pintarCartas(poses: Record<CartaId, HTMLCanvasElement>): { cartas: Record<CartaId, ArteDaCarta>; moeda: string } {
  const camadas = {} as Record<Turma, { fundo: string; meio: string }>;
  const camada = (turma: Turma, qual: Camada) => {
    const [c, p] = tela(720, 440);
    cenario(p, c.width, c.height, turma, qual);
    return c.toDataURL(qual === 'fundo' ? 'image/jpeg' : 'image/png', 0.9);
  };
  const cartas = {} as Record<CartaId, ArteDaCarta>;
  for (const id of Object.keys(CONFIG.cartas) as CartaId[]) {
    const turma = CONFIG.cartas[id].turma as Turma;
    camadas[turma] ??= { fundo: camada(turma, 'fundo'), meio: camada(turma, 'meio') };
    cartas[id] = { ...cartaDaMao(turma, poses[id]), ...camadas[turma], boneco: poses[id].toDataURL() };
  }
  return { cartas, moeda: moeda() };
}
