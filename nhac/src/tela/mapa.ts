import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CONFIG } from '../config';
import { criarAgua } from './agua';
import { criarAreia, porPontes } from './caminhos';
import { criarIlha, materialPintado, type Pecas, type Receita } from './ilha';
import { criarMargem } from './margem';
import { sorteador } from './ruido';

const PEQUENA = { solo: { x: 3.4, z: 3, nitidez: 170 }, terra: [0.88, 0.88, 1, 1] as Receita['terra'] };

const RECEITAS: Receita[] = [
  {
    id: 'jogador', semente: 41, bandeira: 'azul',
    solo: { x: 7.2, z: 4.2, nitidez: 200 }, terra: [2.05, 1.75, 1.42, 1.75],
    chapas: [
      { x: -2.2, frente: true, l: 0.6, p: 0.42, aba: 0.52, grade: 4 },
      { x: -1.52, frente: true, l: 0.66, p: 0.24, y: 0.12, recuo: 0.2 },
      { x: -0.66, frente: true, l: 0.34, p: 0.34, aba: 0.44, miolo: false },
      { x: 0.92, frente: true, l: 0.36, p: 0.34, aba: 0.44, miolo: false },
      { x: 2.3, frente: true, l: 0.94, p: 0.52, aba: 0.36, grade: 6, y: 0.13 },
      { x: 3.12, frente: true, l: 0.38, p: 0.38, aba: 0.42, miolo: false },
      { x: -3.14, frente: true, l: 0.38, p: 0.38, aba: 0.42, miolo: false },
      { x: 3, frente: false, l: 0.42, p: 0.34, aba: 0.4, miolo: false },
      { x: -1.36, frente: false, l: 0.62, p: 0.24, recuo: 0.16 },
      { x: 1.42, frente: false, l: 0.68, p: 0.24, recuo: 0.16 },
    ],
    tufos: [[-2.05, -0.38, 1.1], [2.35, -0.4, 1.1], [-1.35, -1.15, 1.2], [1.35, -1.08, 1.2], [-1.25, 1.15, 1.5], [-0.95, 1.3, 1.2], [1.2, 1.15, 1.7], [0.55, 1.42, 1.2], [2.1, 0.75, 1.1], [-2.8, 0.55, 1.3], [2.75, 0.5, 1.2], [-2.55, -0.35, 1.2]],
  },
  {
    id: 'rival', semente: 97, bandeira: 'vermelha',
    solo: { x: 7.2, z: 4.2, nitidez: 160 }, terra: [1.75, 2.05, 1.75, 1.42],
    chapas: [
      { x: -1.95, frente: true, l: 0.62, p: 0.42, aba: 0.46, grade: 4 },
      { x: 1.5, frente: true, l: 0.34, p: 0.34, aba: 0.44, miolo: false },
      { x: 2.05, frente: true, l: 0.7, p: 0.3, y: 0.12, recuo: 0.2 },
      { x: 2.95, frente: true, l: 0.42, p: 0.36, aba: 0.4, miolo: false },
      { x: -3.05, frente: true, l: 0.38, p: 0.38, aba: 0.42, miolo: false },
      { x: 3, frente: false, l: 0.4, p: 0.34, aba: 0.4, miolo: false },
      { x: -0.9, frente: false, l: 0.68, p: 0.24, recuo: 0.16 },
      { x: 0.95, frente: false, l: 0.72, p: 0.24, recuo: 0.16 },
    ],
    tufos: [[-2.05, -0.38, 1.1], [2.35, -0.4, 1.1], [-0.9, -1.2, 1.2], [1.2, -1.1, 1.2], [1.3, 1.15, 1.5], [-1.5, 1.05, 1.3], [2.7, 0.4, 1.2], [-2.7, 0.45, 1.3]],
  },
  {
    id: 'norte', semente: 13, ...PEQUENA,
    chapas: [
      { x: -0.92, frente: true, l: 0.62, p: 0.42, aba: 0.44, grade: 5 },
      { x: 1.12, frente: true, l: 0.34, p: 0.34, aba: 0.4, miolo: false },
      { x: -1.42, frente: false, l: 0.3, p: 0.3, miolo: false },
    ],
    tufos: [[-1, -0.35, 1.1], [0.95, 0.25, 1.1], [0.7, -0.75, 1], [-0.85, 0.65, 1.1]],
  },
  {
    id: 'centro', semente: 29, ...PEQUENA, solo: { x: 3.8, z: 2.8, nitidez: 170 }, terra: [1.05, 1.05, 0.95, 0.95],
    chapas: [
      { x: 1.36, frente: true, l: 0.42, p: 0.36, aba: 0.42, miolo: false },
      { x: -1.45, frente: false, l: 0.42, p: 0.3, miolo: false },
      { x: -0.95, frente: true, l: 0.5, p: 0.24, y: 0.12, recuo: 0.18 },
    ],
    tufos: [[-1.15, 0.3, 1.1], [1.15, -0.3, 1.1], [0.75, -0.75, 1], [-0.6, 0.8, 1]],
  },
  {
    id: 'sul', semente: 53, ...PEQUENA,
    chapas: [
      { x: 1.3, frente: false, l: 0.44, p: 0.34, aba: 0.3, miolo: false },
      { x: -1.12, frente: true, l: 0.4, p: 0.36, aba: 0.42, miolo: false },
    ],
    tufos: [[-0.95, -0.4, 1.2], [1, 0.45, 1.3], [0.85, -0.7, 1], [-0.95, 0.3, 1.1]],
  },
];

/** O mapa inteiro em 3D. */
export function criarMapa() {
  const grupo = new THREE.Group();
  const sorte = sorteador(23);
  const pecas: Pecas = { pedras: [], metais: [], madeiras: [] };

  const fundo = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x0f4f4a }));
  fundo.position.y = -1.15;
  grupo.add(fundo);

  const ilhas = RECEITAS.map((r) => criarIlha(r, pecas));
  for (const i of ilhas) grupo.add(i.grupo);
  const areias = CONFIG.arena.caminhos.filter((c) => c.lateral).map((c) => criarAreia(pecas, c.pontos, sorte));
  for (const a of areias) grupo.add(a.malha);
  for (const c of CONFIG.arena.caminhos) if (!c.lateral) porPontes(pecas, c.pontos, sorte);
  const margem = criarMargem(pecas);
  grupo.add(margem.grupo);

  // Tudo que é do mesmo material vira uma peça só.
  const juntar = (lista: THREE.BufferGeometry[], material: THREE.Material, onde: THREE.Group) => {
    const m = new THREE.Mesh(mergeGeometries(lista), material);
    m.castShadow = m.receiveShadow = true;
    onde.add(m);
    for (const g of lista) g.dispose();
  };
  juntar(pecas.pedras, materialPintado('pedra'), grupo);
  juntar(pecas.metais, materialPintado('metal'), grupo);
  juntar(pecas.madeiras, materialPintado('madeira'), grupo);
  juntar(margem.petalas, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), margem.boiando);
  const agua = criarAgua(sorte);
  grupo.add(agua.malha);

  return {
    grupo,
    /** altura vem da lógica da maré. alerta pisca a areia que vai sumir. */
    animar(tempo: number, altura: number, alerta: boolean) {
      agua.animar(tempo, altura);
      margem.animar(tempo, altura);
      for (const i of ilhas) i.animar(tempo);
      for (const a of areias) a.tinta.emissiveIntensity = alerta ? 0.25 + Math.sin(tempo * 4) * 0.2 : 0;
    },
  };
}
