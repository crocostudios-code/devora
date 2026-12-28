import * as THREE from 'three';
import { CONFIG, type CartaId } from '../config';
import { CRIAR_ALIADO } from './aliados';

/** Fotografa cada aliado para usar na carta. */
export function fotografarAliados(renderer: THREE.WebGLRenderer): Record<string, string> {
  const camera = new THREE.PerspectiveCamera(21, 1, 0.1, 20);
  camera.position.set(-1.3, 2.3, -3);
  camera.lookAt(0, 0.56, 0);
  renderer.setPixelRatio(1);
  renderer.setSize(192, 192, false);
  const fotos: Record<string, string> = {};
  for (const id of Object.keys(CONFIG.cartas) as CartaId[]) {
    const cena = new THREE.Scene();
    cena.add(new THREE.HemisphereLight(0xffffff, 0x9a7a5a, 2.6));
    const luz = new THREE.DirectionalLight(0xffffff, 2);
    luz.position.set(-3, 5, -4);
    const boneco = CRIAR_ALIADO[id]();
    boneco.animar(0, 0);
    cena.add(luz, boneco.grupo);
    renderer.render(cena, camera);
    fotos[id] = renderer.domElement.toDataURL();
  }
  return fotos;
}
