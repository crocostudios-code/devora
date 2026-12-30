import * as THREE from 'three';
import type { Turma } from '../config';
import { fabrica } from './boneco';
import { argola, bloco, caixa, capsula, disco, esfera, miudo, rolo, tinta } from './formas';

/** O cenário em miniatura de cada turma, para as cartas. O personagem fica em (0,0,0), olhando para -z. */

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

function pneu(x: number, y: number, z: number, raio = 0.42) {
  return [
    argola(tinta(0x2b3035), raio, raio * 0.36, [x, y, z]),
    argola(tinta(0x4a5359), raio * 1.18, raio * 0.17, [x, y, z]),
  ];
}

const CENAS: Record<Turma, () => { pecas: THREE.Object3D[]; soltas: THREE.Object3D[]; luzes: THREE.Light[]; nevoa: number }> = {
  Feira() {
    const madeira = tinta(0x9a6234);
    const escura = tinta(0x6d4022);
    const pecas: THREE.Object3D[] = [];
    // Toldo de tiras, com a barra arredondada.
    for (let i = -7; i <= 7; i++) {
      const pano = tinta(i % 2 ? 0xf3e4c4 : 0xc23a2a);
      pecas.push(bloco(pano, [0.43, 0.07, 1.5], [i * 0.42, 2.62, 1.35], 0.03, [-0.42, 0, 0]), capsula(pano, 0.2, 0.16, [i * 0.42, 2.27, 0.69]));
    }
    for (const x of [-2.6, 2.6]) pecas.push(disco(escura, 0.09, 3, [x, 1.4, 1]));
    pecas.push(bloco(escura, [6.4, 0.12, 0.8], [0, 0.92, 1.75], 0.03), ...varios(9, (i) => bloco(madeira, [0.66, 0.88, 0.1], [(i - 4) * 0.7, 0.44, 1.42], 0.03)));
    // Caixotes de fruta em cima da banca.
    const frutas = [0xc8321f, 0x7da62d, 0xe8a31e, 0x7b3f7a, 0xd9672a];
    for (let c = 0; c < 5; c++) {
      const x = (c - 2) * 1.16;
      pecas.push(caixa(madeira, [1, 0.24, 0.07], [x, 1.12, 1.38]), caixa(madeira, [0.07, 0.24, 0.62], [x - 0.5, 1.12, 1.7]), caixa(madeira, [0.07, 0.24, 0.62], [x + 0.5, 1.12, 1.7]));
      for (let i = 0; i < 9; i++) {
        pecas.push(esfera(tinta(frutas[c]), 0.155, [x - 0.33 + (i % 3) * 0.32 + acaso(i + c * 9) * 0.05, 1.24 + Math.floor(i / 3) * 0.1, 1.5 + Math.floor(i / 3) * 0.17]));
      }
    }
    // Saco de farinha, melancia e barril ao lado.
    pecas.push(esfera(tinta(0xd8c39a), 0.4, [-1.75, 0.32, 0.6], [1, 1, 0.9]), esfera(tinta(0x3f7a35), 0.33, [1.55, 0.3, 0.45], [1.25, 1, 1]), esfera(tinta(0x55923f), 0.27, [2.05, 0.25, 0.1], [1.2, 1, 1]));
    const lampadas = varios(3, (i) => esfera(tinta(0xffd98a, { emissive: 0xffb84a, emissiveIntensity: 1.2 }), 0.12, [(i - 1) * 1.7, 1.98, 0.95]));
    const quente = new THREE.PointLight(0xffa040, 9, 7);
    quente.position.set(0, 2, 0.9);
    return {
      pecas: [...pecas, ...lampadas],
      soltas: [chao(0xb98a55), fundo('#6d3a4f', '#e58a4a', '#f3c27a')],
      luzes: [quente], nevoa: 0xe0935a,
    };
  },
  Baile() {
    const caixaDeSom = tinta(0x2c2036);
    const pecas: THREE.Object3D[] = [];
    const cone = (cor: number, raio: number, x: number, y: number, z: number) => {
      const anel = argola(tinta(cor, { emissive: cor, emissiveIntensity: 0.75 }), raio, raio * 0.1, [x, y, z]);
      const boca = esfera(tinta(0x16101c), raio * 0.92, [x, y, z + 0.06], [1, 1, 0.3]);
      const meio = esfera(tinta(0x6b5a78), raio * 0.36, [x, y, z - raio * 0.2], [1, 1, 0.6]);
      anel.rotation.x = 0;
      return [boca, anel, meio];
    };
    for (const l of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const [x, y, z] = [l * (1.75 + (i % 2) * 0.08), 0.62 + i * 1.22, 1.35];
        pecas.push(bloco(caixaDeSom, [1.42, 1.18, 0.9], [x, y, z], 0.06), ...cone(i % 2 ? 0x35c9dd : 0xf0489f, 0.4, x - 0.22, y - 0.08, z - 0.46), ...cone(i % 2 ? 0xf0489f : 0x35c9dd, 0.17, x + 0.42, y + 0.3, z - 0.46));
      }
      pecas.push(bloco(caixaDeSom, [1.3, 1.5, 0.8], [l * 3.2, 0.75, 1.9], 0.06), ...cone(0xf5c33b, 0.42, l * 3.2, 0.8, 1.48));
    }
    // Varal de lâmpadas.
    for (let i = 0; i < 13; i++) {
      const x = (i - 6) * 0.5;
      const cor = [0xffcf5a, 0x54dbe8, 0xff6fb8][i % 3];
      pecas.push(esfera(tinta(cor, { emissive: cor, emissiveIntensity: 1 }), 0.09, [x, 2.55 + x * x * 0.05, 0.75]));
    }
    // Pista de ladrilhos acesos.
    for (let x = -4; x <= 4; x++) {
      for (let z = -1; z <= 2; z++) pecas.push(bloco(tinta((x + z) % 2 ? 0x4b2a63 : 0x7a3576), [0.74, 0.06, 0.74], [x * 0.78, -0.02, z * 0.78], 0.02));
    }
    const rosa = new THREE.PointLight(0xff4fa8, 16, 8);
    rosa.position.set(-2, 2.4, 0.2);
    const azul = new THREE.PointLight(0x3fd6ff, 14, 8);
    azul.position.set(2.2, 1.8, 0.2);
    return {
      pecas, soltas: [chao(0x2a1a3c), fundo('#241038', '#7a2a72', '#c2487f', (p) => {
        // Fachos de luz na fumaça.
        for (const [de, ate, cor] of [[40, 130, '90 220 240'], [128, 90, '255 210 120'], [215, 140, '255 110 190']]) {
          const g = p.createLinearGradient(0, 0, 0, 220);
          g.addColorStop(0, `rgb(${cor}/.5)`);
          g.addColorStop(1, `rgb(${cor}/0)`);
          p.fillStyle = g;
          p.beginPath();
          p.moveTo((de as number) - 4, 0);
          p.lineTo((de as number) + 4, 0);
          p.lineTo((ate as number) + 38, 220);
          p.lineTo((ate as number) - 38, 220);
          p.fill();
        }
      })],
      luzes: [rosa, azul], nevoa: 0x5a2560,
    };
  },
  Oficina() {
    const ferro = tinta(0x55666f, { roughness: 0.6 });
    const cobre = tinta(0xa9562a, { roughness: 0.65 });
    const pecas: THREE.Object3D[] = [
      ...varios(3, (i) => pneu(-1.7 + acaso(i) * 0.08, 0.16 + i * 0.29, 0.9)),
      ...varios(2, (i) => pneu(-2.6, 0.16 + i * 0.29, 1.3)),
      // Canos de cobre com emenda.
      disco(cobre, 0.17, 5, [2.05, 2, 1.5]), disco(cobre, 0.12, 5, [2.5, 2, 1.6]),
      ...[0.7, 2.1].map((y) => disco(tinta(0xc77742), 0.25, 0.16, [2.05, y, 1.5])),
      // Tambor de óleo.
      disco(tinta(0xb8892f), 0.42, 1.05, [1.35, 0.52, 1.2]), argola(tinta(0x8a621c), 0.42, 0.035, [1.35, 0.35, 1.2]), argola(tinta(0x8a621c), 0.42, 0.035, [1.35, 0.72, 1.2]),
      // Bancada com caixa de ferramentas.
      bloco(tinta(0x70492b), [2.6, 0.12, 0.7], [-0.3, 0.95, 2.2], 0.03), ...[-1.4, 0.8].map((x) => bloco(tinta(0x573620), [0.14, 0.9, 0.5], [x, 0.46, 2.2], 0.02)),
      bloco(tinta(0xb43a26), [0.75, 0.34, 0.36], [-0.75, 1.18, 2.1], 0.04), bloco(ferro, [0.4, 0.05, 0.08], [-0.75, 1.42, 2.1], 0.02),
    ];
    // Engrenagens na parede.
    for (const [x, y, r] of [[-1.35, 2.35, 0.72], [-0.2, 2.82, 0.5], [1.15, 2.2, 0.6]]) {
      const roda = disco(ferro, r * 0.8, 0.16, [x, y, 2.9]);
      roda.rotation.x = Math.PI / 2;
      const miolo = disco(tinta(0x2f3c44), r * 0.3, 0.2, [x, y, 2.88]);
      miolo.rotation.x = Math.PI / 2;
      pecas.push(roda, miolo, ...varios(10, (i) => {
        const a = (i / 10) * Math.PI * 2;
        return bloco(ferro, [r * 0.3, r * 0.34, 0.16], [x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, 2.9], 0.02, [0, 0, a + Math.PI / 2]);
      }));
    }
    // Corrente com gancho.
    for (let i = 0; i < 7; i++) {
      const elo = argola(ferro, 0.085, 0.026, [1, 3.3 - i * 0.15, 0.9]);
      elo.rotation.set(0, i % 2 ? Math.PI / 2 : 0, 0);
      elo.scale.y = 1.35;
      pecas.push(elo);
    }
    pecas.push(rolo(ferro, [[1, 2.3, 0.9, 0.05], [1, 2.12, 0.9, 0.06], [0.86, 1.97, 0.9, 0.06], [0.73, 2.06, 0.9, 0.05], [0.72, 2.17, 0.9, 0.02]]));
    const lampada = new THREE.PointLight(0xffb45c, 14, 8);
    lampada.position.set(-0.6, 2.9, 0.8);
    return {
      pecas,
      soltas: [chao(0x6d6a64), fundo('#26363f', '#54707d', '#8fa3a3', (p) => {
        // Chapas da parede.
        p.strokeStyle = 'rgb(20 30 36/.35)';
        p.lineWidth = 2;
        for (let i = 0; i < 9; i++) p.strokeRect(i * 32 - 8, -4, 32, 270);
        p.fillStyle = 'rgb(150 80 40/.22)';
        for (let i = 0; i < 9; i++) p.fillRect(i * 32 - 4 + acaso(i) * 14, acaso(i + 9) * 150, 5, 40 + acaso(i + 20) * 60);
      })],
      luzes: [lampada], nevoa: 0x5b7078,
    };
  },
  'Fundo do Rio'() {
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

export function criarDiorama(turma: Turma): THREE.Scene {
  const { pecas, soltas, luzes, nevoa } = CENAS[turma]();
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
