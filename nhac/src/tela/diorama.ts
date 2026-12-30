import * as THREE from 'three';
import type { Tipo } from '../config';
import { fabrica } from './boneco';
import { argola, bloco, disco, esfera, espinho, miudo, rolo, tinta } from './formas';

/** O cenário em miniatura de cada tipo de carta. O personagem fica em (0,0,0), olhando para -z. */

/** Sem contorno, para o personagem, que tem, se soltar do fundo. */
const cenografia = (pecas: THREE.Object3D[]) => {
  const g = new THREE.Group();
  g.add(...pecas.map((p) => (p instanceof THREE.Mesh ? miudo(p) : p)));
  return fabrica(() => g, () => {})().grupo;
};
const varios = <T>(n: number, f: (i: number) => T | T[]) => Array.from({ length: n }, (_, i) => f(i)).flat() as T[];
/** Sorteio que dá sempre o mesmo. */
const acaso = (i: number) => {
  const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Parede do fundo, pintada: céu, brilho atrás do personagem e pinceladas largas. */
function fundo(cima: string, meio: string, baixo: string, pintarMais?: (p: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const p = c.getContext('2d')!;
  const g = p.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, cima);
  g.addColorStop(0.62, meio);
  g.addColorStop(1, baixo);
  p.fillStyle = g;
  p.fillRect(0, 0, 256, 256);
  pintarMais?.(p);
  for (let i = 0; i < 150; i++) {
    p.fillStyle = acaso(i) < 0.5 ? 'rgb(255 255 255/.035)' : 'rgb(0 0 0/.04)';
    p.beginPath();
    p.ellipse(acaso(i + 200) * 256, acaso(i + 400) * 256, 8 + acaso(i + 600) * 30, 2 + acaso(i + 800) * 6, acaso(i + 900) - 0.5, 0, 7);
    p.fill();
  }
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 9), new THREE.MeshBasicMaterial({ map: textura, fog: false }));
  m.position.set(0, 2.2, 5);
  m.rotation.y = Math.PI;
  return m;
}

function chao(cor: number) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(9, 32).rotateX(-Math.PI / 2), tinta(cor));
  m.receiveShadow = true;
  return m;
}


const CENAS: Record<Tipo, () => { pecas: THREE.Object3D[]; soltas: THREE.Object3D[]; luzes: THREE.Light[]; nevoa: number }> = {
  /** Margem do pântano: tronco caído, raízes, capim e cogumelo no fim da tarde. */
  Terra() {
    const tronco = tinta(0x74492b);
    const casca = tinta(0x5a3520);
    const musgo = tinta(0x7f9c3a);
    const pecas: THREE.Object3D[] = [];
    // Árvores de raiz para fora, dos dois lados.
    for (const [x, z, r] of [[-2.5, 1.9, 0.34], [2.6, 2.1, 0.38], [-1.35, 3, 0.24], [1.3, 3.2, 0.22]]) {
      pecas.push(rolo(tronco, [[x, 0.5, z, r * 1.25], [x + 0.08, 1.7, z, r], [x - 0.05, 3.6, z, r * 0.9]], { lados: 10 }));
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + x;
        pecas.push(rolo(casca, [[x, 0.85, z, r * 0.6], [x + Math.cos(a) * r * 1.7, 0.5, z + Math.sin(a) * r * 1.3, r * 0.34], [x + Math.cos(a) * r * 2.6, 0, z + Math.sin(a) * r * 1.8, r * 0.26]], { lados: 7 }));
      }
      pecas.push(esfera(musgo, r * 0.9, [x + 0.1, 1.05, z - r * 0.7], [1, 0.45, 0.5]));
    }
    // Tronco caído com cogumelos.
    pecas.push(rolo(tronco, [[-1.9, 0.32, 1.15, 0.3], [0, 0.34, 1.35, 0.33], [1.8, 0.3, 1.2, 0.28]], { lados: 12, ponta: 0.12 }), esfera(musgo, 0.3, [-0.7, 0.62, 1.2], [1.8, 0.35, 0.9]), esfera(musgo, 0.24, [1, 0.6, 1.15], [1.7, 0.35, 0.9]));
    for (const [x, y, z, r] of [[-1.35, 0.66, 1, 0.17], [-1.05, 0.62, 0.95, 0.11], [1.45, 0.62, 1, 0.14]]) pecas.push(disco(tinta(0xf4e2c0), r * 0.35, 0.2, [x, y, z]), esfera(tinta(0xd2452c), r, [x, y + 0.13, z], [1, 0.6, 1]));
    // Capim em tufos e pedras.
    for (let i = 0; i < 34; i++) {
      const l = i % 2 ? 1 : -1;
      const [x, z] = [l * (0.9 + acaso(i) * 2.3), 0.3 + acaso(i + 40) * 1.3];
      const alto = 0.35 + acaso(i + 80) * 0.6;
      pecas.push(rolo(tinta([0x6f9a35, 0x93b347, 0x4f7d33][i % 3]), [[x, 0, z, 0.05, 0.03], [x + l * 0.05, alto * 0.6, z, 0.04, 0.025], [x + l * (0.12 + acaso(i + 9) * 0.15), alto, z, 0.012]], { lados: 5 }));
    }
    for (let i = 0; i < 8; i++) pecas.push(esfera(tinta(i % 2 ? 0x9a9684 : 0x7d7a6c), 0.14 + acaso(i + 3) * 0.16, [(acaso(i + 50) - 0.5) * 4.6, 0.05, 0.3 + acaso(i + 60) * 0.8], [1.3, 0.7, 1]));
    const quente = new THREE.PointLight(0xffb552, 9, 7);
    quente.position.set(0.3, 2.4, 1.6);
    return {
      pecas,
      soltas: [chao(0xa9844c), fundo('#4b7a3c', '#c9b24e', '#f6d98a', (p) => {
        // Sol baixo e copas desfocadas.
        const sol = p.createRadialGradient(128, 150, 8, 128, 150, 110);
        sol.addColorStop(0, 'rgb(255 250 210/.95)');
        sol.addColorStop(1, 'rgb(255 230 140/0)');
        p.fillStyle = sol;
        p.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 26; i++) {
          p.fillStyle = `rgb(${40 + acaso(i) * 40} ${80 + acaso(i + 5) * 40} 40/.55)`;
          p.beginPath();
          p.arc(acaso(i + 70) * 256, acaso(i + 90) * 62, 14 + acaso(i + 11) * 22, 0, 7);
          p.fill();
        }
      })],
      luzes: [quente], nevoa: 0xc2a653,
    };
  },
  /** Céu aberto: nuvens fofas, sol e um arco-íris apagado. */
  Ar() {
    const branca = tinta(0xffffff, { emissive: 0x9fc8ee, emissiveIntensity: 0.28 });
    const pecas: THREE.Object3D[] = [];
    const nuvem = (x: number, y: number, z: number, t: number) => {
      for (const [dx, dy, r] of [[0, 0, 0.42], [-0.45, -0.06, 0.3], [0.46, -0.05, 0.32], [-0.2, 0.22, 0.3], [0.22, 0.24, 0.27]]) pecas.push(esfera(branca, r * t, [x + dx * t, y + dy * t, z]));
    };
    for (const [x, y, z, t] of [[-2.3, 0.45, 1.4, 1.35], [2.4, 0.3, 1.2, 1.4], [0, -0.15, 2, 1.7], [-1.9, 2.5, 2.4, 0.9], [2.2, 2.9, 2.7, 1], [-0.9, 0, 0.9, 0.9], [1.1, -0.1, 0.7, 0.85]]) nuvem(x, y, z, t);
    return {
      pecas,
      soltas: [fundo('#2f7fd6', '#7cc4f4', '#e8f6ff', (p) => {
        const sol = p.createRadialGradient(70, 50, 4, 70, 50, 80);
        sol.addColorStop(0, 'rgb(255 252 220/1)');
        sol.addColorStop(0.22, 'rgb(255 240 170/.9)');
        sol.addColorStop(1, 'rgb(255 236 150/0)');
        p.fillStyle = sol;
        p.fillRect(0, 0, 256, 256);
        p.lineWidth = 6;
        ['255 90 90', '255 190 80', '255 245 120', '120 220 140', '110 170 255'].forEach((cor, i) => {
          p.strokeStyle = `rgb(${cor}/.33)`;
          p.beginPath();
          p.arc(170, 240, 150 - i * 6, Math.PI, Math.PI * 2);
          p.stroke();
        });
      })],
      luzes: [], nevoa: 0xa8d8f8,
    };
  },
  /** Gruta encantada: cristais acesos, círculo de runas e raio no céu roxo. */
  Magia() {
    const pecas: THREE.Object3D[] = [];
    const rocha = tinta(0x3b2a58);
    for (let i = 0; i < 12; i++) {
      const l = i % 2 ? 1 : -1;
      pecas.push(esfera(rocha, 0.4 + acaso(i) * 0.4, [l * (1.5 + acaso(i + 8) * 1.8), 0.05, 0.6 + acaso(i + 20) * 2], [1.2, 0.8, 1]));
    }
    for (let i = 0; i < 16; i++) {
      const l = i % 2 ? 1 : -1;
      const cor = [0x7fe9ff, 0xff7fe0, 0xb48cff][i % 3];
      const alto = 0.5 + acaso(i + 4) * 1.1;
      const x = l * (1 + acaso(i + 30) * 2);
      pecas.push(espinho(tinta(cor, { emissive: cor, emissiveIntensity: 0.55 }), 0.14 + acaso(i) * 0.09, alto, [x, alto * 0.45, 0.6 + acaso(i + 50) * 1.6], [0, 0, -l * (0.1 + acaso(i + 70) * 0.35)], 1, 5));
    }
    const runa = tinta(0xd79bff, { emissive: 0xb45cff, emissiveIntensity: 1 });
    pecas.push(argola(runa, 1.15, 0.03, [0, 0.03, 0]), argola(runa, 0.85, 0.02, [0, 0.03, 0]));
    const roxo = new THREE.PointLight(0xc56bff, 16, 8);
    roxo.position.set(-1.4, 1.6, 0.4);
    const azul = new THREE.PointLight(0x5fdcff, 12, 8);
    azul.position.set(1.8, 1.4, 0.4);
    return {
      pecas,
      soltas: [chao(0x35214f), fundo('#170c33', '#5b2a9c', '#c069dd', (p) => {
        p.strokeStyle = 'rgb(240 215 255/.7)';
        p.lineJoin = 'round';
        for (const [x, l] of [[52, 4], [206, 3]]) {
          p.lineWidth = l;
          p.beginPath();
          p.moveTo(x, 0);
          for (let i = 1; i < 7; i++) p.lineTo(x + (acaso(x + i) - 0.5) * 46, i * 24);
          p.stroke();
        }
      })],
      luzes: [roxo, azul], nevoa: 0x4b2a80,
    };
  },
  Mar() {
    const pecas: THREE.Object3D[] = [];
    // Algas em moitas dos dois lados.
    for (let i = 0; i < 20; i++) {
      const l = i % 2 ? 1 : -1;
      const x = l * (1.1 + acaso(i) * 1.9);
      const z = 0.4 + acaso(i + 30) * 1.9;
      const alto = 1 + acaso(i + 60) * 1.7;
      pecas.push(rolo(tinta([0x2f7d46, 0x4b9a4c, 0x1f6650, 0x7a9a3a][i % 4]), varios(6, (k) => {
        const t = k / 5;
        return [[x + Math.sin(t * 4 + i) * 0.16 * (0.3 + t), t * alto, z, 0.1 * (1 - t * 0.75), 0.035] as [number, number, number, number, number]];
      }), { lados: 6 }));
    }
    for (let i = 0; i < 11; i++) {
      const l = i % 2 ? 1 : -1;
      pecas.push(esfera(tinta([0x5f6f68, 0x6f7a62, 0x4a5f62][i % 3]), 0.28 + acaso(i + 7) * 0.4, [l * (1 + acaso(i + 90) * 2.2), 0.08, 0.7 + acaso(i + 70) * 1.7], [1.25, 0.72, 1]));
    }
    // Costelas de um barco afundado.
    const casco = tinta(0x5f4630);
    for (let i = 0; i < 6; i++) {
      const x = -2.4 + i * 0.95;
      pecas.push(rolo(casco, [[x, 0, 3.1, 0.1], [x - 0.1, 1.1, 3.3, 0.1], [x + 0.05, 1.9 + acaso(i) * 0.7, 2.9, 0.06]], { lados: 7 }));
    }
    pecas.push(bloco(casco, [6.4, 0.16, 0.14], [0, 0.95, 3.15], 0.04, [0, 0, 0.05]));
    const bolhas = varios(15, (i) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.05 + acaso(i) * 0.1, 14, 10), new THREE.MeshStandardMaterial({ color: 0xd9fff2, transparent: true, opacity: 0.5, roughness: 0.05 }));
      b.position.set((acaso(i + 5) - 0.5) * 4.4, 0.7 + acaso(i + 15) * 2.4, 0.3 + acaso(i + 25));
      return b as THREE.Object3D;
    });
    const luz = new THREE.PointLight(0x8dffe0, 12, 8);
    luz.position.set(0.8, 3, 1);
    return {
      pecas,
      soltas: [chao(0x8a8a5e), ...bolhas, fundo('#8fdcc4', '#2f9088', '#125862', (p) => {
        for (const x of [40, 95, 150, 205]) {
          const g = p.createLinearGradient(0, 0, 0, 200);
          g.addColorStop(0, 'rgb(235 255 230/.4)');
          g.addColorStop(1, 'rgb(235 255 230/0)');
          p.fillStyle = g;
          p.beginPath();
          p.moveTo(x, 0);
          p.lineTo(x + 22, 0);
          p.lineTo(x + 2, 200);
          p.lineTo(x - 48, 200);
          p.fill();
        }
      })],
      luzes: [luz], nevoa: 0x2b8580,
    };
  },
};

export function criarDiorama(tipo: Tipo): THREE.Scene {
  const { pecas, soltas, luzes, nevoa } = CENAS[tipo]();
  const cena = new THREE.Scene();
  // Encolhido, para caber mais cenário em volta do personagem.
  const cenografico = cenografia(pecas);
  cenografico.scale.set(0.6, 0.62, 0.85);
  for (const luz of luzes) luz.position.multiply(cenografico.scale);
  cena.fog = new THREE.Fog(nevoa, 6.5, 14);
  const sol = new THREE.DirectionalLight(0xffeccd, 2.3);
  sol.position.set(3, 5, -4);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.radius = 3;
  sol.shadow.normalBias = 0.02;
  Object.assign(sol.shadow.camera, { left: -4, right: 4, top: 4, bottom: -3, near: 0.5, far: 14 });
  cena.add(new THREE.HemisphereLight(0xffffff, nevoa, 1.35), sol, ...luzes, ...soltas, cenografico);
  return cena;
}
