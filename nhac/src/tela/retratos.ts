import * as THREE from 'three';
import { CONFIG, type CartaId, type CrocId } from '../config';
import { CRIAR_ALIADO } from './aliados';
import type { Boneco } from './boneco';
import { CRIAR_CROC } from './crocs';

interface Pose {
  /** De onde a câmera olha: x é o lado, y a altura. */
  de: [number, number];
  /** Momento do golpe, de 0 a 1. */
  golpe: number;
  /** Quanto já andou, para as pernas e a roda ficarem no meio do passo. */
  andado: number;
  /** Maior que 1 chega mais perto. */
  zoom: number;
  /** Quanto o corpo tomba, em radianos. */
  tomba: number;
}
const POSES: Record<CartaId, Pose> = {
  tatu: { de: [-1.5, 0.75], golpe: 0, andado: 0.4, zoom: 1.12, tomba: 0.1 },
  caranguarda: { de: [-0.7, 0.55], golpe: 0.5, andado: 0.2, zoom: 1.2, tomba: 0 },
  lontrombadinha: { de: [-1.3, 0.5], golpe: 0.5, andado: 0.25, zoom: 1.1, tomba: -0.1 },
  sanguessuga: { de: [-1.2, 0.4], golpe: 0.5, andado: 0, zoom: 1.1, tomba: 0.08 },
  peligancho: { de: [-1.6, 0.45], golpe: 0.5, andado: 0.2, zoom: 1.1, tomba: -0.08 },
  famiranha: { de: [-1.5, 0.3], golpe: 0.5, andado: 0, zoom: 1.1, tomba: 0.18 },
  patrulha: { de: [-1.2, 0.35], golpe: 0.5, andado: 0.2, zoom: 1.1, tomba: -0.06 },
  coachmingo: { de: [-1.4, 0.4], golpe: 0.5, andado: 0.2, zoom: 1.12, tomba: 0.08 },
};
const LADO_DA_POSE = 560;

/** Copia a foto sem as sobras transparentes em volta. */
function recortar(foto: HTMLCanvasElement): HTMLCanvasElement {
  const lado = foto.width;
  const inteira = document.createElement('canvas');
  inteira.width = inteira.height = lado;
  const p = inteira.getContext('2d', { willReadFrequently: true })!;
  p.drawImage(foto, 0, 0);
  const { data } = p.getImageData(0, 0, lado, lado);
  let [x0, y0, x1, y1] = [lado, lado, 0, 0];
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      if (data[(y * lado + x) * 4 + 3] < 8) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  const c = document.createElement('canvas');
  c.width = Math.max(1, x1 - x0 + 1);
  c.height = Math.max(1, y1 - y0 + 1);
  c.getContext('2d')!.drawImage(inteira, -x0, -y0);
  return c;
}

export interface Fotos {
  /** Foto simples de cada aliado e de cada Croc. */
  fotos: Record<string, string>;
  /** Aliados em pose de ação, para as cartas. */
  poses: Record<CartaId, HTMLCanvasElement>;
}

/** Fotografa os bonecos toda vez que o jogo abre: mudou o boneco, mudou a carta. */
export function fotografar(renderer: THREE.WebGLRenderer): Fotos {
  const camera = new THREE.PerspectiveCamera(21, 1, 0.1, 20);
  renderer.setPixelRatio(1);
  renderer.setSize(224, 224, false);
  const fotos: Record<string, string> = {};
  const foto = (id: string, boneco: Boneco) => {
    const cena = new THREE.Scene();
    cena.add(new THREE.HemisphereLight(0xffffff, 0x9a7a5a, 2.6));
    const luz = new THREE.DirectionalLight(0xffffff, 2);
    luz.position.set(-3, 5, -4);
    boneco.animar(0, 0);
    cena.add(luz, boneco.grupo);
    // Chega perto até o boneco encher a foto, sem cortar chapéu nem bico.
    boneco.grupo.updateWorldMatrix(true, true);
    const caixa = new THREE.Box3().setFromObject(boneco.grupo);
    // O rabo comprido pode sair da foto.
    caixa.max.z = Math.min(caixa.max.z, 0.7);
    const bola = caixa.getBoundingSphere(new THREE.Sphere());
    camera.position.set(-1.1, 1.5, -3).normalize().multiplyScalar(bola.radius * 4.1).add(bola.center);
    camera.lookAt(bola.center);
    renderer.render(cena, camera);
    fotos[id] = renderer.domElement.toDataURL();
  };
  for (const id of Object.keys(CONFIG.cartas) as CartaId[]) foto(id, CRIAR_ALIADO[id]());
  for (const id of Object.keys(CONFIG.crocs) as CrocId[]) foto(id, CRIAR_CROC[id]());
  renderer.setSize(LADO_DA_POSE, LADO_DA_POSE, false);
  const poses = {} as Record<CartaId, HTMLCanvasElement>;
  for (const id of Object.keys(POSES) as CartaId[]) {
    const { de, golpe, andado, zoom, tomba } = POSES[id];
    const boneco = CRIAR_ALIADO[id]();
    const cena = new THREE.Scene();
    // Luz de retrato: principal quente de um lado, recorte frio por trás.
    const principal = new THREE.DirectionalLight(0xfff0d8, 2.7);
    principal.position.set(-4, 5, -4);
    const recorte = new THREE.DirectionalLight(0x9fe8ff, 2.4);
    recorte.position.set(5, 3, 3);
    boneco.animar(0.4, andado, { golpe });
    boneco.grupo.rotation.z += tomba;
    cena.add(new THREE.HemisphereLight(0xffffff, 0x7a5a48, 1.9), principal, recorte, boneco.grupo);
    boneco.grupo.updateWorldMatrix(true, true);
    const caixa = new THREE.Box3().setFromObject(boneco.grupo);
    caixa.max.z = Math.min(caixa.max.z, 0.7);
    const bola = caixa.getBoundingSphere(new THREE.Sphere());
    camera.position.set(de[0], de[1], -3).normalize().multiplyScalar((bola.radius * 5.2) / zoom).add(bola.center);
    camera.lookAt(bola.center);
    renderer.render(cena, camera);
    poses[id] = recortar(renderer.domElement);
  }
  return { fotos, poses };
}
