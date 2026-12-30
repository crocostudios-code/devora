import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Corpo, Jeito } from './movimento';

/** O que está acontecendo com o boneco agora. */
export interface Momento {
  /** De 1 a 0 logo depois de bater. */
  golpe?: number;
  /** De 1 a 0 enquanto mastiga. */
  mastigada?: number;
  /** De 0, na briga, a 1, de folga. */
  folga?: number;
  /** Só para quem tem um Jeito: tudo que a base de movimento sabe do corpo dele. */
  corpo?: Corpo;
  /** Já em bola, para quem rola. */
  enrolado?: boolean;
}

/** Um boneco desenhado, Croc ou aliado. Olha para -z. */
export interface Boneco {
  grupo: THREE.Group;
  /** Quem tem usa a base de movimento nova. Os outros ainda se mexem do jeito antigo. */
  jeito?: Jeito;
  /** andado é a distância percorrida, para as pernas e a bola girarem no ritmo certo. */
  animar(tempo: number, andado: number, agora?: Momento): void;
  /** A pose da carta, com a cara do personagem. Quem não tem sai na foto como na arena. */
  posar?(): void;
}

/** As partes que se mexem, pelo nome que receberam no desenho. */
export type Partes = Record<string, THREE.Group>;
export type Mover = (p: Partes, tempo: number, andado: number, agora: Momento) => void;

const CONTORNO = 0x1c1420;

/** Pinta cada ponto: mais claro em cima, mais frio e escuro embaixo, com manchas leves de aquarela. */
function pintar(geo: THREE.BufferGeometry, cor: THREE.Color): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const cores = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const luz = nor.getY(i) * 0.5 + 0.5;
    const mancha = Math.sin(x * 5.1 + z * 3.3) * Math.sin(y * 4.3 - z * 2.9 + 1.3) * 0.07;
    const chao = Math.min(1, 0.72 + y * 0.35);
    const claro = (0.62 + luz * 0.46 + mancha) * chao;
    cores[i * 3] = cor.r * claro;
    cores[i * 3 + 1] = cor.g * claro;
    // Na sombra sobra um pouco mais de azul.
    cores[i * 3 + 2] = cor.b * claro + (1 - luz) * 0.018;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
  return geo;
}

/** Acende a borda do boneco, para ele se soltar do chão. */
function pintura(extra: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, ...extra });
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float borda = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
      outgoingLight += (diffuseColor.rgb * 0.8 + 0.06) * borda;
      #include <opaque_fragment>`,
    );
  };
  return m;
}

function linhaDeFora(grossura: number): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color: CONTORNO, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normal * ${grossura.toFixed(4)};`);
  };
  m.customProgramCacheKey = () => `contorno${grossura}`;
  return m;
}

/** Junta as peças de cada parte que se mexe em uma só: menos desenhos para o celular. */
function fundir(grupo: THREE.Object3D, contorno: THREE.Material, sombraLeve = false) {
  const filhos = [...grupo.children];
  const pilhas = new Map<string, { geos: THREE.BufferGeometry[]; fora: THREE.BufferGeometry[]; mat: THREE.MeshStandardMaterial }>();
  for (const f of filhos) {
    if (!(f instanceof THREE.Mesh)) {
      fundir(f, contorno, sombraLeve);
      continue;
    }
    const mat = f.material as THREE.MeshStandardMaterial;
    f.updateMatrix();
    const geo = (f.geometry as THREE.BufferGeometry).clone().applyMatrix4(f.matrix);
    for (const nome of Object.keys(geo.attributes)) if (nome !== 'position' && nome !== 'normal') geo.deleteAttribute(nome);
    if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
    const brilha = mat.emissiveIntensity > 0 && mat.emissive.getHex() !== 0;
    const chave = `${brilha ? mat.emissive.getHex() : ''}/${mat.metalness}/${mat.roughness}`;
    const pilha = pilhas.get(chave) ?? { geos: [], fora: [], mat };
    pilha.geos.push(pintar(geo, mat.color));
    // Dente, garra e risco ficariam só contorno.
    if (!f.userData.miudo) pilha.fora.push(geo);
    pilhas.set(chave, pilha);
    grupo.remove(f);
  }
  for (const { geos, fora, mat } of pilhas.values()) {
    const geo = mergeGeometries(geos);
    geo.userData.fixa = true;
    const m = new THREE.Mesh(geo, pintura({
      roughness: mat.roughness, metalness: mat.metalness, emissive: mat.emissive, emissiveIntensity: mat.emissive.getHex() ? mat.emissiveIntensity : 0,
    }));
    m.receiveShadow = true;
    // Sombra leve: quem faz sombra é o contorno, que não tem os detalhes pequenos.
    m.castShadow = !sombraLeve;
    grupo.add(m);
    if (!fora.length) continue;
    const geoDeFora = fora.length === geos.length ? geo : mergeGeometries(fora);
    geoDeFora.userData.fixa = true;
    const linha = new THREE.Mesh(geoDeFora, contorno);
    linha.userData.contorno = true;
    linha.castShadow = sombraLeve;
    grupo.add(linha);
  }
}

/**
 * Transforma um desenho em fábrica. O desenho é feito uma vez só, e cada boneco novo é uma cópia
 * leve dele. Os grupos com nome chegam em mover. O que se chama rabo ganha geometria própria, para ondular.
 */
export function fabrica(desenhar: () => THREE.Group, mover: Mover, grossura = 0.03): () => Boneco {
  return fabricaViva(desenhar, () => mover, grossura);
}

/** Igual, mas cada boneco ganha o seu próprio mover, que pode guardar o que estava fazendo. */
export function fabricaViva(desenhar: () => THREE.Group, criarMover: () => Mover, grossura = 0.03, jeito?: Jeito, posar?: (p: Partes) => void): () => Boneco {
  let molde: THREE.Group | null = null;
  return () => {
    const mover = criarMover();
    if (!molde) {
      molde = desenhar();
      fundir(molde, linhaDeFora(grossura), !!jeito);
    }
    const grupo = molde.clone(true);
    const partes: Partes = {};
    const copias = new Map<THREE.Material, THREE.Material>();
    grupo.traverse((o) => {
      if (o.name) partes[o.name] = o as THREE.Group;
      if (!(o instanceof THREE.Mesh) || o.userData.contorno) return;
      const antigo = o.material as THREE.MeshStandardMaterial;
      let novo = copias.get(antigo);
      if (!novo) {
        novo = antigo.clone();
        // clone não leva junto o brilho da borda.
        novo.onBeforeCompile = antigo.onBeforeCompile;
        copias.set(antigo, novo);
      }
      o.material = novo;
    });
    const rabo = partes.rabo && prepararRabo(partes.rabo);
    return {
      grupo,
      jeito,
      posar: posar && (() => posar(partes)),
      animar(tempo, andado, agora = {}) {
        mover(partes, tempo, andado, agora);
        rabo?.(tempo);
      },
    };
  };
}

/** Ondula os pontos do rabo, mais forte na ponta. userData: forca e ritmo. */
function prepararRabo(rabo: THREE.Group) {
  const { forca, ritmo } = rabo.userData as { forca: number; ritmo: number };
  const feitas = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  rabo.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const antiga = o.geometry as THREE.BufferGeometry;
    let nova = feitas.get(antiga);
    if (!nova) {
      nova = antiga.clone();
      nova.userData = {};
      feitas.set(antiga, nova);
    }
    o.geometry = nova;
  });
  const lista = [...feitas].map(([base, nova]) => ({ base: base.attributes.position.array, onde: nova.attributes.position as THREE.BufferAttribute }));
  return (tempo: number) => {
    for (const { base, onde } of lista) {
      for (let i = 0; i < onde.count; i++) {
        const z = Math.max(0, base[i * 3 + 2]);
        onde.setX(i, base[i * 3] + Math.sin(tempo * ritmo - z * 2.4) * forca * z * z * 0.45);
      }
      onde.needsUpdate = true;
    }
  };
}

/** Grupo com nome, para poder se mexer depois. */
export function parte(nome: string, pos: [number, number, number] = [0, 0, 0], ...pecas: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.name = nome;
  g.position.set(...pos);
  if (pecas.length) g.add(...pecas);
  return g;
}

const daqui = new THREE.Vector3();
const dali = new THREE.Vector3();
/** Vira e estica uma perna para a ponta dela chegar em alvo, contando de onde a perna sai. x, y e z são a ponta no desenho. */
export function alcancar(perna: THREE.Group, alvo: THREE.Vector3, x: number, y: number, z: number) {
  daqui.set(x, y, z);
  dali.copy(alvo);
  const estica = dali.length() / daqui.length();
  perna.quaternion.setFromUnitVectors(daqui.normalize(), dali.normalize());
  perna.scale.setScalar(estica);
}
