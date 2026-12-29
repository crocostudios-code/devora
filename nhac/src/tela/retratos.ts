import * as THREE from 'three';
import { CONFIG, type CartaId, type CrocId } from '../config';
import { CRIAR_ALIADO } from './aliados';
import type { Boneco } from './boneco';
import { CRIAR_CROC } from './crocs';

/** Fotografa cada aliado, para a carta, e cada Croc, para a tela de escolha. */
export function fotografar(renderer: THREE.WebGLRenderer): Record<string, string> {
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
  return fotos;
}
