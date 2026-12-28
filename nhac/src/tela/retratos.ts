import * as THREE from 'three';
import { CONFIG, type CartaId, type CrocId } from '../config';
import { CRIAR_ALIADO, type Boneco } from './aliados';
import { CRIAR_CROC } from './crocs';

/** Fotografa cada aliado, para a carta, e cada Croc, para a tela de escolha. */
export function fotografar(renderer: THREE.WebGLRenderer): Record<string, string> {
  const camera = new THREE.PerspectiveCamera(21, 1, 0.1, 20);
  camera.position.set(-1.3, 2.3, -3);
  camera.lookAt(0, 0.56, 0);
  renderer.setPixelRatio(1);
  renderer.setSize(192, 192, false);
  const fotos: Record<string, string> = {};
  const foto = (id: string, boneco: Boneco) => {
    const cena = new THREE.Scene();
    cena.add(new THREE.HemisphereLight(0xffffff, 0x9a7a5a, 2.6));
    const luz = new THREE.DirectionalLight(0xffffff, 2);
    luz.position.set(-3, 5, -4);
    boneco.animar(0, 0);
    cena.add(luz, boneco.grupo);
    renderer.render(cena, camera);
    fotos[id] = renderer.domElement.toDataURL();
  };
  for (const id of Object.keys(CONFIG.cartas) as CartaId[]) foto(id, CRIAR_ALIADO[id]());
  camera.position.multiplyScalar(2.05);
  camera.lookAt(0, 1, 0);
  for (const id of Object.keys(CONFIG.crocs) as CrocId[]) foto(id, CRIAR_CROC[id]());
  return fotos;
}
